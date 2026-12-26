import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/security/redirect";

/**
 * Handles email links (sign-up confirmation, password recovery).
 * Supports both token_hash (recommended email template) and PKCE `code`.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");
  const next = safeRedirectPath(url.searchParams.get("next"), "/account");

  const supabase = await createClient();
  let error: { code?: string; status?: number; name?: string } | null = { code: "missing_token" };
  if (tokenHash && type) {
    ({ error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash }));
  } else if (code) {
    // PKCE: needs the code-verifier cookie set when the email was requested, so
    // the link only works on the same site (and browser) that requested it.
    ({ error } = await supabase.auth.exchangeCodeForSession(code));
  }
  const ok = !error;
  if (error) console.warn("[auth] email link rejected", { code: error.code, status: error.status, name: error.name });

  const dest = url.clone();
  dest.search = "";
  dest.pathname = ok ? next : "/login";
  if (!ok) dest.searchParams.set("error", "link_expired");
  return NextResponse.redirect(dest);
}
