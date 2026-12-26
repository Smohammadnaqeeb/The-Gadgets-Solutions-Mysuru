"use server";

import { z } from "zod";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/security/rate-limit";
import { isValidIndianMobile, normalizePhone } from "@/lib/validations/phone";
import { sendEmail } from "@/lib/notifications";
import { serverEnv } from "@/lib/env.server";

const schema = z
  .object({
    name: z.string().trim().min(2, "Enter your name").max(120),
    phone: z.string().trim().max(20).optional(),
    email: z.string().trim().max(254).optional(),
    subject: z.string().trim().max(150).optional(),
    message: z.string().trim().min(5, "Write a short message").max(4000),
    company: z.string().max(0).optional(), // honeypot
  })
  .superRefine((v, ctx) => {
    if (!v.phone && !v.email) ctx.addIssue({ code: "custom", path: ["phone"], message: "Give a phone number or email so we can reply" });
    if (v.phone && !isValidIndianMobile(v.phone)) ctx.addIssue({ code: "custom", path: ["phone"], message: "Enter a valid 10-digit mobile number" });
    if (v.email && !z.email().safeParse(v.email).success) ctx.addIssue({ code: "custom", path: ["email"], message: "Enter a valid email address" });
  });

export type ContactState = { ok: boolean; message?: string; fieldErrors?: Record<string, string> } | null;

export async function submitEnquiry(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const raw = Object.fromEntries(
    ["name", "phone", "email", "subject", "message", "company"].map((k) => [k, (formData.get(k) as string | null) || undefined]),
  );
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    if (fieldErrors.company) return { ok: true, message: "Thanks, your message has been sent." }; // silently drop bots
    return { ok: false, message: "Please check the highlighted fields.", fieldErrors };
  }
  if (!(await rateLimit("contact", 4, 900))) {
    return { ok: false, message: "Too many messages. Please wait a few minutes and try again." };
  }
  const v = parsed.data;
  const { error } = await createAdminClient()
    .from("contact_enquiries")
    .insert({ name: v.name, phone: v.phone ? normalizePhone(v.phone) : null, email: v.email || null, subject: v.subject || null, message: v.message });
  if (error) {
    console.error("[contact] insert failed:", error.message);
    return { ok: false, message: "Your message couldn't be sent right now. Please try again shortly." };
  }
  const adminEmail = serverEnv().ADMIN_NOTIFY_EMAIL;
  if (adminEmail) {
    after(() =>
      sendEmail({
        to: adminEmail,
        subject: `New enquiry from ${v.name}`,
        text: `${v.message}\n\nPhone: ${v.phone ?? "—"}\nEmail: ${v.email ?? "—"}`,
        template: "admin_contact_enquiry",
      }).then(() => undefined),
    );
  }
  return { ok: true, message: "Thanks, your message has been sent. The shop will reply as soon as possible." };
}
