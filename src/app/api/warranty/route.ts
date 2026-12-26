import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/security/rate-limit";

const schema = z.object({ reference: z.string().trim().min(6).max(32).regex(/^[A-Za-z0-9-]+$/) });

/** POST /api/warranty — public warranty verification (no personal data returned). */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a warranty reference." }, { status: 400 });
  if (!(await rateLimit("warranty-ip", 20, 600))) {
    return NextResponse.json({ error: "Too many attempts. Please wait a few minutes." }, { status: 429 });
  }
  const { data, error } = await createAdminClient().rpc("verify_warranty", { p_reference: parsed.data.reference.toUpperCase() });
  if (error) return NextResponse.json({ error: "Verification is temporarily unavailable." }, { status: 503 });
  if (!data) return NextResponse.json({ error: "No warranty found with that reference." }, { status: 404 });
  return NextResponse.json({ result: data }, { headers: { "Cache-Control": "no-store" } });
}
