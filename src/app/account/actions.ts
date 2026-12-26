"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/security/rate-limit";
import { isValidIndianMobile, normalizePhone } from "@/lib/validations/phone";

export type ActionState = { ok: boolean; message?: string; fieldErrors?: Record<string, string> } | null;

export async function respondToQuotation(quotationId: string, approve: boolean): Promise<ActionState> {
  await requireUser();
  if (!z.uuid().safeParse(quotationId).success) return { ok: false, message: "Invalid quotation." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_quotation", { p_quotation_id: quotationId, p_approve: approve });
  if (error) return { ok: false, message: error.message.includes("expired") ? "This quotation has expired. Contact the shop for a new one." : "Couldn't record your response. Please try again." };
  revalidatePath("/account");
  return { ok: true, message: approve ? "Quotation approved. The shop will start the repair." : "Quotation declined. The shop will contact you." };
}

export async function linkGuestBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const reference = String(fd.get("reference") ?? "").trim().toUpperCase();
  const phone = String(fd.get("phone") ?? "");
  if (!/^[A-Z0-9-]{6,32}$/.test(reference)) return { ok: false, fieldErrors: { reference: "Enter your booking reference" } };
  if (!isValidIndianMobile(phone)) return { ok: false, fieldErrors: { phone: "Enter the mobile number used for the booking" } };
  if (!(await rateLimit("link-booking", 5, 3600, user.id))) return { ok: false, message: "Too many attempts. Try again later." };

  const { data, error } = await createAdminClient().rpc("link_guest_booking", {
    p_profile_id: user.id,
    p_reference: reference,
    p_phone: normalizePhone(phone)!,
  });
  const res = data as { ok: boolean; code?: string } | null;
  if (error || !res?.ok) {
    return { ok: false, message: "No guest booking matches that reference and mobile number, or it's already linked to an account." };
  }
  revalidatePath("/account");
  return { ok: true, message: "Booking linked to your account." };
}

export async function updateProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = z
    .object({
      fullName: z.string().trim().min(2, "Enter your name").max(120),
      phone: z.string().trim().refine((v) => !v || isValidIndianMobile(v), "Enter a valid 10-digit mobile number"),
    })
    .safeParse({ fullName: fd.get("fullName"), phone: fd.get("phone") ?? "" });
  if (!parsed.success) return { ok: false, fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName, phone: parsed.data.phone ? normalizePhone(parsed.data.phone) : null })
    .eq("id", user.id);
  if (error) return { ok: false, message: "Couldn't save your profile." };
  revalidatePath("/account");
  return { ok: true, message: "Profile saved." };
}
