import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";

const auth = {
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
};

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth }) }));
vi.mock("@/lib/security/rate-limit", () => ({ rateLimit: async () => true }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { to });
  },
}));

const { signIn, signUp, requestPasswordReset } = await import("./actions");

const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("signIn", () => {
  it("redirects to a safe next path on success", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    await expect(signIn(null, form({ email: "a@b.co", password: "x", next: "/admin" }))).rejects.toMatchObject({ to: "/admin" });
  });

  it("says email or password is incorrect only for invalid credentials", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: new AuthApiError("Invalid login credentials", 400, "invalid_credentials") });
    expect(await signIn(null, form({ email: "a@b.co", password: "x" }))).toEqual({ ok: false, message: "Email or password is incorrect." });
    expect(console.error).not.toHaveBeenCalled();
  });

  it("reports and logs an unreachable auth service instead of blaming the password", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: new AuthRetryableFetchError("fetch failed", 0) });
    const res = await signIn(null, form({ email: "a@b.co", password: "secret-pass" }));
    expect(res?.message).toMatch(/temporarily unavailable/i);
    expect(console.error).toHaveBeenCalledOnce();
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("secret-pass");
  });
});

describe("signUp", () => {
  it("tells an already-registered user their password was not changed", async () => {
    auth.signUp.mockResolvedValue({ data: { user: { identities: [] }, session: null }, error: null });
    const res = await signUp(null, form({ fullName: "Test User", email: "a@b.co", password: "long-enough-1" }));
    expect(res).toMatchObject({ ok: true });
    expect(res?.message).toMatch(/existing password is unchanged/i);
  });

  it("sends the confirmation link to this site's /auth/confirm", async () => {
    auth.signUp.mockResolvedValue({ data: { user: {}, session: null }, error: null });
    await signUp(null, form({ fullName: "Test User", email: "a@b.co", password: "long-enough-1" }));
    expect(auth.signUp.mock.calls[0][0].options.emailRedirectTo).toBe("http://localhost:3000/auth/confirm?next=/account");
  });
});

describe("requestPasswordReset", () => {
  it("answers the same way whether or not the request failed, but logs failures", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: new AuthApiError("boom", 500, "unexpected_failure") });
    const res = await requestPasswordReset(null, form({ email: "a@b.co" }));
    expect(res).toEqual({ ok: true, message: "If an account exists for that email, a reset link is on its way." });
    expect(console.error).toHaveBeenCalledOnce();
  });
});
