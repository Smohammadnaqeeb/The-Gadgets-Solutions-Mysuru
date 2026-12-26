import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getBusinessSettings } from "@/lib/business/settings";
import { integrationStatus, serverEnv } from "@/lib/env.server";
import { createRazorpayOrder } from "@/lib/payments/razorpay";
import { rateLimit } from "@/lib/security/rate-limit";

/**
 * POST /api/payments/order { invoiceId } → creates a Razorpay order for the
 * invoice's outstanding balance. The amount is computed on the server from
 * the database; the client never supplies it.
 */
export async function POST(req: Request) {
  const settings = await getBusinessSettings();
  if (!settings.features.onlinePaymentsEnabled || !integrationStatus().razorpay) {
    return NextResponse.json({ error: "Online payment isn't available. Please pay at the shop." }, { status: 503 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in to pay online." }, { status: 401 });
  const parsed = z.object({ invoiceId: z.uuid() }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid invoice." }, { status: 400 });
  if (!(await rateLimit("pay-order", 10, 600, user.id))) return NextResponse.json({ error: "Too many attempts." }, { status: 429 });

  // Read through the user's own session: RLS guarantees ownership.
  const supabase = await createClient();
  const { data: inv } = await supabase
    .from("invoices")
    .select("id, number, status, total_paise, amount_paid_paise, customer_id, repair_job_id")
    .eq("id", parsed.data.invoiceId)
    .maybeSingle();
  if (!inv || inv.status !== "issued") return NextResponse.json({ error: "This invoice can't be paid online." }, { status: 404 });
  const due = inv.total_paise - inv.amount_paid_paise;
  if (due < 100) return NextResponse.json({ error: "Nothing left to pay." }, { status: 400 });

  try {
    const order = await createRazorpayOrder(due, inv.number, { invoice_id: inv.id });
    // Payment rows for Razorpay are written by the server only (RLS blocks clients).
    const { error } = await createAdminClient().from("payments").insert({
      invoice_id: inv.id,
      repair_job_id: inv.repair_job_id,
      customer_id: inv.customer_id,
      amount_paise: due,
      method: "razorpay",
      status: "created",
      purpose: "invoice",
      provider: "razorpay",
      provider_order_id: order.id,
    });
    if (error) throw new Error(error.message);
    return NextResponse.json({ orderId: order.id, amount: due, currency: "INR", keyId: serverEnv().RAZORPAY_KEY_ID, name: settings.profile.name, description: `Invoice ${inv.number}` });
  } catch (err) {
    console.error("[payments] order failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Couldn't start the payment. Please try again or pay at the shop." }, { status: 502 });
  }
}
