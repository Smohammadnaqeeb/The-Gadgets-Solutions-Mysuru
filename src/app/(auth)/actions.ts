"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/security/rate-limit";
import { siteUrl } from "@/lib/env";
import { safeRedirectPath } from "@/lib/security/redirect";
import { isValidIndianMobile, normalizePhone } from "@/lib/validations/phone";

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
    // Generic message: don't reveal whether the email exists.
    return { ok: false, message: error.code === "email_not_confirmed" ? "Confirm your email address first; check your inbox." : "Email or password is incorrect." };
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
    return { ok: false, message: "Couldn't create the account. If you already have one, sign in instead." };
  }
  if (!data.session) {
    return { ok: true, message: "Check your email to confirm your address, then sign in." };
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
  await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${siteUrl}/auth/confirm?next=/reset-password` });
  // Same response whether or not the account exists.
  return { ok: true, message: "If an account exists for that email, a reset link is on its way." };
}

export async function updatePassword(_: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = password.safeParse(fd.get("password"));
  if (!parsed.success) return { ok: false, fieldErrors: { password: parsed.error.issues[0].message } };
  if (fd.get("password") !== fd.get("confirm")) return { ok: false, fieldErrors: { confirm: "Passwords don't match" } };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { ok: false, message: "Your reset link has expired. Request a new one." };
  redirect("/account?password=updated");
}
