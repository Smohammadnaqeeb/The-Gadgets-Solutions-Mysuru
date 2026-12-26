import "server-only";
import { requireAdmin, requireStaff, type SessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type ActionResult<T = undefined> = { ok: true; message?: string; data?: T } | { ok: false; message: string };

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Runs a dashboard mutation as the signed-in staff member. Uses the
 * user-bound client, so RLS and column-protection triggers still apply.
 * Database errors are mapped to safe messages.
 */
export async function runStaffAction<T>(
  level: "admin" | "staff",
  fn: (ctx: { supabase: Client; user: SessionUser }) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const user = level === "admin" ? await requireAdmin() : await requireStaff();
  const supabase = await createClient();
  try {
    return await fn({ supabase, user });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[admin action]", message);
    return { ok: false, message: friendly(message) };
  }
}

export function friendly(message: string): string {
  if (/forbidden|permission denied|42501|row-level security/i.test(message)) return "You don't have permission to do that.";
  if (/duplicate key|unique/i.test(message)) return "That already exists. Use a different value.";
  if (/violates check constraint.*quantity/i.test(message)) return "Not enough stock for that.";
  if (/foreign key/i.test(message)) return "This item is in use and can't be removed. Disable it instead.";
  return message.length < 160 ? message : "Something went wrong. Please try again.";
}

/** Throw on a Supabase error so runStaffAction maps it; narrows `data` to non-null. */
export function check<T extends { data?: unknown; error: { message: string } | null }>(
  res: T,
): Omit<T, "data"> & { data: NonNullable<T["data"]> } {
  if (res.error) throw new Error(res.error.message);
  return res as Omit<T, "data"> & { data: NonNullable<T["data"]> };
}
