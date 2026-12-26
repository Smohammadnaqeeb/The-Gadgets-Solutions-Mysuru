"use server";

import { after } from "next/server";
import { bookingSchema, BOOKING_ERROR_MESSAGES, type BookingInput, type BookingResult } from "@/lib/validations/booking";
import { normalizePhone } from "@/lib/validations/phone";
import { rateLimit } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/auth/session";
import { getBusinessSettings } from "@/lib/business/settings";
import { notifyBookingCreated } from "@/lib/notifications";

const FIELD_MAP: Record<string, string> = {
  full_name: "fullName",
  phone: "phone",
  model_id: "modelId",
  service_id: "serviceId",
  repair_option_id: "repairOptionId",
  preferred_date: "preferredDate",
  preferred_slot: "preferredSlot",
  service_method: "serviceMethod",
  pickup_address: "pickupAddress",
};

export async function createBooking(input: BookingInput): Promise<BookingResult> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
    // Honeypot filled → pretend success-less generic error without detail.
    if (fieldErrors.company) return { ok: false, code: "INVALID_INPUT", message: BOOKING_ERROR_MESSAGES.INVALID_INPUT };
    return { ok: false, code: "INVALID_INPUT", message: BOOKING_ERROR_MESSAGES.INVALID_INPUT, fieldErrors };
  }
  const v = parsed.data;

  // 5 bookings per 10 minutes per client, and 3 per hour per phone number.
  const phone = normalizePhone(v.phone)!;
  const [ipOk, phoneOk] = await Promise.all([
    rateLimit("booking-ip", 5, 600),
    rateLimit("booking-phone", 3, 3600, phone),
  ]);
  if (!ipOk || !phoneOk) return { ok: false, code: "RATE_LIMITED", message: BOOKING_ERROR_MESSAGES.RATE_LIMITED };

  const user = await getSessionUser();
  const admin = createAdminClient();

  const { data, error } = await admin.rpc("create_booking", {
    p: {
      idempotency_key: v.idempotencyKey,
      full_name: v.fullName,
      phone,
      email: v.email ?? null,
      brand_id: v.brandId ?? null,
      model_id: v.modelId ?? null,
      device_label: v.modelId ? null : (v.deviceLabel ?? null),
      service_id: v.serviceId ?? null,
      repair_option_id: v.repairOptionId ?? null,
      issue_description: v.issueDescription,
      preferred_date: v.preferredDate,
      preferred_slot: v.preferredSlot,
      service_method: v.serviceMethod,
      pickup_address: v.serviceMethod === "pickup" ? (v.pickupAddress ?? null) : null,
      notes: v.notes || null,
      whatsapp_consent: v.whatsappConsent,
    },
    p_profile_id: user?.id ?? undefined,
  });

  if (error || !data) {
    console.error("[booking] create_booking failed:", error?.message);
    return { ok: false, code: "UNAVAILABLE", message: BOOKING_ERROR_MESSAGES.UNAVAILABLE };
  }

  const res = data as { ok: boolean; code?: string; field?: string; booking_id?: string; reference?: string; idempotent_replay?: boolean };
  if (!res.ok || !res.reference || !res.booking_id) {
    const code = res.code ?? "UNAVAILABLE";
    const fieldErrors = res.field ? { [FIELD_MAP[res.field] ?? res.field]: BOOKING_ERROR_MESSAGES[code] ?? "Please check this field" } : undefined;
    return { ok: false, code, message: BOOKING_ERROR_MESSAGES[code] ?? BOOKING_ERROR_MESSAGES.UNAVAILABLE, fieldErrors };
  }

  // Notify after the response is sent (never on an idempotent replay).
  if (!res.idempotent_replay) {
    const bookingId = res.booking_id;
    const reference = res.reference;
    after(async () => {
      const [settings, details] = await Promise.all([
        getBusinessSettings(),
        admin
          .from("bookings")
          .select("device_label, preferred_date, preferred_slot, phone_models(name, phone_brands(name)), repair_services(name)")
          .eq("id", bookingId)
          .maybeSingle(),
      ]);
      const d = details.data;
      const model = d?.phone_models as { name: string; phone_brands: { name: string } | null } | null;
      const slot = settings.timeSlots.find((s) => s.id === d?.preferred_slot)?.label ?? d?.preferred_slot ?? "";
      await notifyBookingCreated({
        bookingId,
        reference,
        name: v.fullName,
        phone,
        email: v.email,
        device: model ? `${model.phone_brands?.name ?? ""} ${model.name}`.trim() : (d?.device_label ?? "Phone"),
        service: (d?.repair_services as { name: string } | null)?.name ?? "Inspection",
        date: d?.preferred_date ?? v.preferredDate,
        slot,
        whatsappConsent: v.whatsappConsent,
        businessName: settings.profile.name,
      });
    });
  }

  return { ok: true, reference: res.reference };
}
