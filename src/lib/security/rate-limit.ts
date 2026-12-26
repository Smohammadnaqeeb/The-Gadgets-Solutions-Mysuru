import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

/** Client IP from proxy headers (Vercel sets x-forwarded-for). Hashed before storage. */
export async function clientFingerprint(): Promise<string> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`tgs:${ip}`).digest("hex").slice(0, 32);
}

/**
 * Fixed-window rate limit backed by Postgres (works across serverless
 * instances). Fails OPEN on infrastructure errors so a database hiccup does
 * not block legitimate customers; failures are logged.
 */
export async function rateLimit(name: string, limit: number, windowSeconds: number, key?: string): Promise<boolean> {
  const bucket = `${name}:${key ?? (await clientFingerprint())}`;
  try {
    const { data, error } = await createAdminClient().rpc("check_rate_limit", {
      p_bucket: bucket,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (error) throw error;
    return data === true;
  } catch (err) {
    console.error("[rate-limit] check failed:", err instanceof Error ? err.message : err);
    return true;
  }
}
