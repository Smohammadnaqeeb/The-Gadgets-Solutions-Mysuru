"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/security/rate-limit";
import { siteUrl } from "@/lib/env";
import { safeRedirectPath } from "@/lib/security/redirect";
import { isValidIndianMobile, normalizePhone } from "@/lib/validations/phone";
import { signInErrorMessage } from "@/lib/auth/errors";

export type AuthState = { ok: boolean; message?: string; fieldErrors?: Record<string, string> } | null;

/** Only allow same-site relative redirects (prevents open redirects). */
const safeNext = (next: FormDataEntryValue | null) => safeRedirectPath(next, "/account");

const email = z.email("Enter a valid email address").max(254);
const password = z.string().min(8, "Use at least 8 characters").max(72);

export async function signIn(_: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = z.object({ email, password: z.string().min(1, "Enter your password") }).safeParse({
    email: String(fd.get("email") ?? "").trim(),
    password: String(fd.get("password") ?? ""),
  });
  if (!parsed.success) {
    return { ok: false, fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  }
  if (!(await rateLimit("login", 10, 600)) || !(await rateLimit("login-email", 8, 600, parsed.data.email.toLowerCase()))) {
    return { ok: false, message: "Too many sign-in attempts. Please wait a few minutes." };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Wrong credentials stay generic (no account enumeration); outages and
    // misconfiguration are logged and reported as such, not as a bad password.
    if (error.code !== "invalid_credentials") {
      console.error("[auth] sign-in failed", { code: error.code, status: error.status, name: error.name });
    }
    return { ok: false, message: signInErrorMessage(error) };
  }
  redirect(safeNext(fd.get("next")));
}

export async function signUp(_: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = z
    .object({
      fullName: z.string().trim().min(2, "Enter your name").max(120),
      email,
      phone: z.string().trim().refine((v) => !v || isValidIndianMobile(v), "Enter a valid 10-digit mobile number").optional(),
      password,
    })
    .safeParse({
      fullName: fd.get("fullName"),
      email: String(fd.get("email") ?? "").trim(),
      phone: String(fd.get("phone") ?? ""),
      password: fd.get("password"),
    });
  if (!parsed.success) {
    return { ok: false, fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  }
  if (!(await rateLimit("signup", 5, 3600))) return { ok: false, message: "Too many sign-ups from this connection. Try again later." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/confirm?next=/account`,
      // Only display data. Roles are NEVER taken from user metadata.
      data: { full_name: parsed.data.fullName, phone: parsed.data.phone ? normalizePhone(parsed.data.phone) : null },
    },
  });
  if (error) {
    if (error.code === "weak_password") return { ok: false, fieldErrors: { password: "Choose a stronger password." } };
    console.error("[auth] sign-up failed", { code: error.code, status: error.status, name: error.name });
    return { ok: false, message: "Couldn't create the account. If you already have one, sign in instead." };
  }
  if (!data.session) {
    // Supabase answers a sign-up for an already-registered email with the same
    // success (to prevent enumeration) and does NOT change that account's
    // password. Say so, so nobody believes they have just set a new password.
    return {
      ok: true,
      message:
        "Check your email to confirm your address, then sign in. Already registered? Your existing password is unchanged; sign in or use “Forgot password”.",
    };
  }
  redirect(safeNext(fd.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function requestPasswordReset(_: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = email.safeParse(String(fd.get("email") ?? "").trim());
  if (!parsed.success) return { ok: false, fieldErrors: { email: parsed.error.issues[0].message } };
  if (!(await rateLimit("reset", 5, 3600))) return { ok: false, message: "Too many requests. Try again later." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${siteUrl}/auth/confirm?next=/reset-password` });
  if (error) console.error("[auth] password reset request failed", { code: error.code, status: error.status, name: error.name });
  // Same response whether or not the account exists.
  return { ok: true, message: "If an account exists for that email, a reset link is on its way." };
}

export async function updatePassword(_: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = password.safeParse(fd.get("password"));
  if (!parsed.success) return { ok: false, fieldErrors: { password: parsed.error.issues[0].message } };
  if (fd.get("password") !== fd.get("confirm")) return { ok: false, fieldErrors: { confirm: "Passwords don't match" } };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) {
    if (error.code === "weak_password") return { ok: false, fieldErrors: { password: "Choose a stronger password." } };
    if (error.code === "same_password") return { ok: false, fieldErrors: { password: "Choose a password different from your current one." } };
    console.error("[auth] password update failed", { code: error.code, status: error.status, name: error.name });
    return { ok: false, message: "Your reset link has expired. Request a new one." };
  }
  redirect("/account?password=updated");
}
