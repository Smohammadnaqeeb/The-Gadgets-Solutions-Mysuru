import { z } from "zod";
import { isValidIndianMobile } from "./phone";

const optionalUuid = z
  .string()
  .optional()
  .transform((v) => (v ? v : undefined))
  .pipe(z.uuid().optional());

const trimmed = (max: number) =>
  z
    .string()
    .max(max)
    .transform((v) => v.trim());

/** Shared by the booking form (client) and the server action (authoritative). */
export const bookingSchema = z
  .object({
    idempotencyKey: z.uuid(),
    fullName: trimmed(120).pipe(z.string().min(2, "Enter your name")),
    phone: z.string().refine(isValidIndianMobile, "Enter a valid 10-digit mobile number"),
    email: z
      .string()
      .trim()
      .max(254)
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(z.email("Enter a valid email address").optional()),
    brandId: optionalUuid,
    modelId: optionalUuid,
    deviceLabel: trimmed(80).optional(),
    serviceId: optionalUuid,
    repairOptionId: optionalUuid,
    issueDescription: trimmed(2000).pipe(z.string().min(5, "Describe the problem in a few words")),
    preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date"),
    preferredSlot: z.string().min(1, "Choose a time slot").max(40),
    serviceMethod: z.enum(["in_store", "pickup"]),
    pickupAddress: trimmed(500).optional(),
    notes: trimmed(1000).optional(),
    whatsappConsent: z.boolean(),
    contactConsent: z.literal(true, { error: "Please confirm we may contact you about this repair" }),
    /** Honeypot: must stay empty. */
    company: z.string().max(0).optional(),
  })
  .superRefine((v, ctx) => {
    if (!v.modelId && !v.deviceLabel) {
      ctx.addIssue({ code: "custom", path: ["modelId"], message: "Choose your phone model, or type it in" });
    }
    if (v.serviceMethod === "pickup" && !v.pickupAddress) {
      ctx.addIssue({ code: "custom", path: ["pickupAddress"], message: "Enter the pickup address" });
    }
  });

export type BookingInput = z.input<typeof bookingSchema>;
export type BookingData = z.output<typeof bookingSchema>;

export type BookingResult =
  | { ok: true; reference: string }
  | { ok: false; code: string; message: string; fieldErrors?: Record<string, string> };

/** Human messages for create_booking() error codes. */
export const BOOKING_ERROR_MESSAGES: Record<string, string> = {
  DUPLICATE_BOOKING:
    "You already have an open booking for this phone and problem. Use Track repair with your reference, or contact the shop to change it.",
  PICKUP_UNAVAILABLE: "Doorstep pickup isn't available. Please choose to visit the shop.",
  SERVICE_UNAVAILABLE: "This repair isn't offered for the selected model. Choose another problem or contact the shop.",
  INVALID_INPUT: "Some details need attention. Please check the highlighted fields.",
  RATE_LIMITED: "Too many attempts. Please wait a few minutes and try again.",
  UNAVAILABLE: "Bookings can't be saved right now. Please try again shortly or contact the shop.",
};
