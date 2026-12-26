import { describe, expect, it } from "vitest";
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { signInErrorMessage } from "./errors";

describe("signInErrorMessage", () => {
  it("reports wrong credentials generically (no account enumeration)", () => {
    expect(signInErrorMessage(new AuthApiError("Invalid login credentials", 400, "invalid_credentials"))).toBe(
      "Email or password is incorrect.",
    );
  });

  it("asks the user to confirm their email", () => {
    expect(signInErrorMessage(new AuthApiError("Email not confirmed", 400, "email_not_confirmed"))).toMatch(/confirm your email/i);
  });

  it("reports rate limiting as rate limiting", () => {
    expect(signInErrorMessage(new AuthApiError("Rate limit", 429, "over_request_rate_limit"))).toMatch(/too many/i);
  });

  // Regression: every failure (outage, bad API key, network) used to be shown
  // as "Email or password is incorrect", hiding configuration problems.
  it("does not blame the password for a service or network failure", () => {
    expect(signInErrorMessage(new AuthRetryableFetchError("fetch failed", 0))).toMatch(/temporarily unavailable/i);
    expect(signInErrorMessage(new AuthApiError("Invalid API key", 401, undefined))).toMatch(/temporarily unavailable/i);
    expect(signInErrorMessage(new AuthApiError("boom", 500, "unexpected_failure"))).toMatch(/temporarily unavailable/i);
  });
});
