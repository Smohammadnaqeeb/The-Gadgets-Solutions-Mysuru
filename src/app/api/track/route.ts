import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/security/rate-limit";
import { normalizePhone } from "@/lib/validations/phone";

const schema = z.object({
  reference: z.string().trim().min(6).max(32).regex(/^[A-Za-z0-9-]+$/),
  phone: z.string().trim().min(8).max(20),
});

/**
 * POST /api/track — requires reference + the phone number used for booking.
 * Rate limited per client AND per reference to prevent enumeration.
 * Responses are identical for "not found" and "wrong phone".
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter your booking reference and mobile number." }, { status: 400 });
  }
  const reference = parsed.data.reference.toUpperCase();
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: "Enter a valid mobile number." }, { status: 400 });

  const [ipOk, refOk] = await Promise.all([
    rateLimit("track-ip", 20, 600),
    rateLimit("track-ref", 8, 600, reference),
  ]);
  if (!ipOk || !refOk) {
    return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  }

  const { data, error } = await createAdminClient().rpc("track_repair", { p_reference: reference, p_phone: phone });
  if (error) {
    console.error("[track] rpc failed:", error.message);
    return NextResponse.json({ error: "Tracking is temporarily unavailable. Please try again shortly." }, { status: 503 });
  }
  if (!data) {
    return NextResponse.json(
      { error: "We couldn't find a repair with that reference and mobile number. Check both and try again." },
      { status: 404 },
    );
  }
  return NextResponse.json({ result: data }, { headers: { "Cache-Control": "no-store" } });
}
