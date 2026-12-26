import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { integrationStatus, serverEnv } from "@/lib/env.server";
import type { Database, Json } from "@/types/database";

type Channel = Database["public"]["Enums"]["notification_channel"];
type Status = Database["public"]["Enums"]["notification_status"];

type LogInput = {
  channel: Channel;
  recipient: string;
  template: string;
  payload: Record<string, Json>;
  status: Status;
  error?: string;
  providerMessageId?: string;
  bookingId?: string;
  repairJobId?: string;
};

async function log(entry: LogInput) {
  const { error } = await createAdminClient().from("notification_logs").insert({
    channel: entry.channel,
    recipient: entry.recipient,
    template: entry.template,
    payload: entry.payload,
    status: entry.status,
    error: entry.error ?? null,
    provider_message_id: entry.providerMessageId ?? null,
    booking_id: entry.bookingId ?? null,
    repair_job_id: entry.repairJobId ?? null,
  });
  if (error) console.error("[notify] failed to write log:", error.message);
}

/** Send an email via Resend if configured; otherwise record as skipped. */
export async function sendEmail(params: {
  to: string;
  subject: string;
  text: string;
  template: string;
  bookingId?: string;
  repairJobId?: string;
}) {
  const env = serverEnv();
  if (!integrationStatus().email) {
    await log({ channel: "email", recipient: params.to, template: params.template, payload: { subject: params.subject }, status: "skipped", error: "Email provider not configured", bookingId: params.bookingId, repairJobId: params.repairJobId });
    return { sent: false as const, reason: "not_configured" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.NOTIFY_FROM_EMAIL, to: [params.to], subject: params.subject, text: params.text }),
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(body.message ?? `HTTP ${res.status}`);
    await log({ channel: "email", recipient: params.to, template: params.template, payload: { subject: params.subject }, status: "sent", providerMessageId: body.id, bookingId: params.bookingId, repairJobId: params.repairJobId });
    return { sent: true as const };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await log({ channel: "email", recipient: params.to, template: params.template, payload: { subject: params.subject }, status: "failed", error: message, bookingId: params.bookingId, repairJobId: params.repairJobId });
    return { sent: false as const, reason: "failed" };
  }
}

/**
 * Send an approved WhatsApp Business template message. Only called when the
 * customer has given consent (whatsapp_opt_in). Without credentials it is
 * logged as skipped — never reported as sent.
 */
export async function sendWhatsAppTemplate(params: {
  to: string; // E.164
  templateName: string | undefined;
  bodyParams: string[];
  consent: boolean;
  template: string;
  bookingId?: string;
  repairJobId?: string;
}) {
  const env = serverEnv();
  const base = { channel: "whatsapp" as const, recipient: params.to, template: params.template, payload: { params: params.bodyParams }, bookingId: params.bookingId, repairJobId: params.repairJobId };
  if (!params.consent) {
    await log({ ...base, status: "skipped", error: "No customer consent for WhatsApp" });
    return { sent: false as const, reason: "no_consent" };
  }
  if (!integrationStatus().whatsapp || !params.templateName) {
    await log({ ...base, status: "skipped", error: "WhatsApp Business API not configured" });
    return { sent: false as const, reason: "not_configured" };
  }
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: params.to.replace(/^\+/, ""),
        type: "template",
        template: {
          name: params.templateName,
          language: { code: "en" },
          components: [{ type: "body", parameters: params.bodyParams.map((text) => ({ type: "text", text })) }],
        },
      }),
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string } };
    if (!res.ok) throw new Error(body.error?.message ?? `HTTP ${res.status}`);
    await log({ ...base, status: "sent", providerMessageId: body.messages?.[0]?.id });
    return { sent: true as const };
  } catch (err) {
    await log({ ...base, status: "failed", error: err instanceof Error ? err.message : String(err) });
    return { sent: false as const, reason: "failed" };
  }
}

/** Fan-out after a booking is created. Never throws (booking already saved). */
export async function notifyBookingCreated(b: {
  bookingId: string;
  reference: string;
  name: string;
  phone: string;
  email?: string;
  device: string;
  service: string;
  date: string;
  slot: string;
  whatsappConsent: boolean;
  businessName: string;
}) {
  const env = serverEnv();
  try {
    // Internal record so the admin dashboard always shows the new booking alert.
    await log({ channel: "internal", recipient: "admin", template: "booking_created", payload: { reference: b.reference }, status: "sent", bookingId: b.bookingId });

    const tasks: Promise<unknown>[] = [];
    if (env.ADMIN_NOTIFY_EMAIL) {
      tasks.push(
        sendEmail({
          to: env.ADMIN_NOTIFY_EMAIL,
          subject: `New booking ${b.reference}: ${b.device}`,
          text: `New repair booking\n\nReference: ${b.reference}\nCustomer: ${b.name} (${b.phone})\nDevice: ${b.device}\nProblem: ${b.service}\nPreferred: ${b.date}, ${b.slot}`,
          template: "admin_booking_created",
          bookingId: b.bookingId,
        }),
      );
    }
    if (b.email) {
      tasks.push(
        sendEmail({
          to: b.email,
          subject: `Your repair booking ${b.reference}`,
          text: `Hi ${b.name},\n\nThanks for booking with ${b.businessName}.\n\nReference: ${b.reference}\nDevice: ${b.device}\nProblem: ${b.service}\nPreferred: ${b.date}, ${b.slot}\n\nTrack your repair with this reference and your mobile number on our website. Prices shown online are indicative; the final quotation is confirmed after inspection.`,
          template: "customer_booking_created",
          bookingId: b.bookingId,
        }),
      );
    }
    tasks.push(
      sendWhatsAppTemplate({
        to: b.phone,
        templateName: env.WHATSAPP_TEMPLATE_BOOKING_CONFIRMED,
        bodyParams: [b.name, b.reference, b.device, `${b.date} ${b.slot}`],
        consent: b.whatsappConsent,
        template: "customer_booking_created",
        bookingId: b.bookingId,
      }),
    );
    await Promise.allSettled(tasks);
  } catch (err) {
    console.error("[notify] booking fan-out failed:", err instanceof Error ? err.message : err);
  }
}
