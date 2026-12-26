import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AppRole = "admin" | "technician" | "customer" | "anonymous";

export type SessionUser = {
  id: string;
  email: string | null;
  role: Exclude<AppRole, "anonymous">;
  fullName: string | null;
};

/**
 * The single place that resolves the current user and role (Data Access
 * Layer). Roles come from the database (administrators / technicians
 * membership via current_app_role()), never from the client or JWT metadata.
 * Memoised per request.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const sub = claimsData?.claims?.sub;
  if (!sub) return null;

  const [{ data: role }, { data: profile }] = await Promise.all([
    supabase.rpc("current_app_role"),
    supabase.from("profiles").select("full_name, email").eq("id", sub).maybeSingle(),
  ]);

  const resolved = (role as AppRole | null) ?? "customer";
  return {
    id: sub,
    email: profile?.email ?? (claimsData.claims.email as string | undefined) ?? null,
    role: resolved === "anonymous" ? "customer" : resolved,
    fullName: profile?.full_name ?? null,
  };
});

/** Require a signed-in user; redirect to login otherwise. */
export async function requireUser(nextPath = "/account") {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

/** Require admin. Non-admins get a 404-like redirect to avoid revealing routes. */
export async function requireAdmin(nextPath = "/admin") {
  const user = await requireUser(nextPath);
  if (user.role !== "admin") redirect("/account?denied=1");
  return user;
}

/** Require admin or technician. */
export async function requireStaff(nextPath = "/admin") {
  const user = await requireUser(nextPath);
  if (user.role !== "admin" && user.role !== "technician") redirect("/account?denied=1");
  return user;
}
