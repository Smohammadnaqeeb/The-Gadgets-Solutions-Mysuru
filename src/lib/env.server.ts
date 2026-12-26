import "server-only";
import { z } from "zod";

const optional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() ? v.trim() : undefined));

const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(10),
  OPENAI_API_KEY: optional,
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  RAZORPAY_KEY_ID: optional,
  RAZORPAY_KEY_SECRET: optional,
  RAZORPAY_WEBHOOK_SECRET: optional,
  WHATSAPP_ACCESS_TOKEN: optional,
  WHATSAPP_PHONE_NUMBER_ID: optional,
  WHATSAPP_BUSINESS_ACCOUNT_ID: optional,
  WHATSAPP_TEMPLATE_BOOKING_CONFIRMED: optional,
  WHATSAPP_TEMPLATE_STATUS_UPDATE: optional,
  RESEND_API_KEY: optional,
  NOTIFY_FROM_EMAIL: optional,
  ADMIN_NOTIFY_EMAIL: optional,
  GOOGLE_PLACES_API_KEY: optional,
});

let cached: z.infer<typeof serverSchema> | undefined;

/** Server-only environment. Throws with a clear message if misconfigured. */
export function serverEnv() {
  if (!cached) {
    const parsed = serverSchema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(
        `Invalid server environment: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}. See .env.example.`,
      );
    }
    cached = parsed.data;
  }
  return cached;
}

/** Which integrations have credentials. A configured integration is not
 * necessarily *tested* — see docs/DEPLOYMENT.md. */
export function integrationStatus() {
  const env = serverEnv();
  return {
    ai: Boolean(env.OPENAI_API_KEY),
    razorpay: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET),
    whatsapp: Boolean(env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID),
    email: Boolean(env.RESEND_API_KEY && env.NOTIFY_FROM_EMAIL),
    googleReviews: Boolean(env.GOOGLE_PLACES_API_KEY),
  };
}
