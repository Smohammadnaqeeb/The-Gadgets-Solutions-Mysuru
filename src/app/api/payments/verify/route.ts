import { NextResponse } from "next/server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env.server";
import { verifyCheckoutSignature } from "@/lib/payments/razorpay";

const schema = z.object({
  razorpay_order_id: z.string().regex(/^order_[A-Za-z0-9]+$/),
  razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]+$/),
  razorpay_signature: z.string().regex(/^[0-9a-f]{64}$/),
});

/**
 * POST /api/payments/verify — called by the browser after Checkout succeeds.
 * The payment is marked captured ONLY if the HMAC signature verifies with the
 * server-side secret. The webhook is the backstop if this call never arrives.
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid payment response." }, { status: 400 });
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = parsed.data;

  const secret = serverEnv().RAZORPAY_KEY_SECRET;
  if (!secret || !verifyCheckoutSignature(orderId, paymentId, signature, secret)) {
    return NextResponse.json({ error: "Payment could not be verified." }, { status: 400 });
  }

  const db = createAdminClient();
  const { data: payment } = await db.from("payments").select("id, status, customers(profile_id)").eq("provider_order_id", orderId).maybeSingle();
  if (!payment || (payment.customers as { profile_id: string | null } | null)?.profile_id !== user.id) {
    return NextResponse.json({ error: "Payment not found." }, { status: 404 });
  }
  if (payment.status !== "captured") {
    const { error } = await db
      .from("payments")
      .update({ status: "captured", provider_payment_id: paymentId, captured_at: new Date().toISOString() })
      .eq("id", payment.id)
      .neq("status", "captured");
    if (error) return NextResponse.json({ error: "Payment verified but not recorded; the shop will reconcile it." }, { status: 500 });
  }
  revalidatePath("/account");
  return NextResponse.json({ ok: true });
}
