import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env.server";
import { verifyWebhookSignature } from "@/lib/payments/razorpay";

type Event = {
  event: string;
  payload?: { payment?: { entity?: { id: string; order_id: string; amount: number; status: string; method?: string } } };
};

/**
 * Razorpay webhook. Verifies X-Razorpay-Signature over the RAW body, then
 * updates the payment idempotently. Stores only non-sensitive fields (never
 * card data).
 */
export async function POST(req: Request) {
  const secret = serverEnv().RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(raw, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let evt: Event;
  try {
    evt = JSON.parse(raw) as Event;
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }
  const p = evt.payload?.payment?.entity;
  if (!p?.order_id) return NextResponse.json({ ok: true, ignored: true });

  const db = createAdminClient();
  const { data: payment } = await db.from("payments").select("id, status, amount_paise").eq("provider_order_id", p.order_id).maybeSingle();
  if (!payment) return NextResponse.json({ ok: true, ignored: "unknown order" });

  const safePayload = { event: evt.event, payment_id: p.id, status: p.status, method: p.method ?? null, amount: p.amount };

  if (evt.event === "payment.captured") {
    if (p.amount !== payment.amount_paise) {
      console.error("[webhook] amount mismatch for order", p.order_id);
      return NextResponse.json({ error: "Amount mismatch" }, { status: 400 });
    }
    if (payment.status !== "captured") {
      await db.from("payments").update({ status: "captured", provider_payment_id: p.id, captured_at: new Date().toISOString(), provider_payload: safePayload }).eq("id", payment.id);
    }
  } else if (evt.event === "payment.failed" && payment.status === "created") {
    await db.from("payments").update({ status: "failed", provider_payment_id: p.id, provider_payload: safePayload }).eq("id", payment.id);
  } else if (evt.event === "payment.authorized" && payment.status === "created") {
    await db.from("payments").update({ status: "authorized", provider_payment_id: p.id, provider_payload: safePayload }).eq("id", payment.id);
  }
  return NextResponse.json({ ok: true });
}
