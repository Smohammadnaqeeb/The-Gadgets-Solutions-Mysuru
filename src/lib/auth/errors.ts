import type { AuthError } from "@supabase/supabase-js";

/**
 * User-facing message for a failed password sign-in. Wrong credentials stay
 * generic (never reveal whether an email is registered), but service,
 * configuration and network failures are NOT reported as a wrong password.
 */
export function signInErrorMessage(error: AuthError): string {
  switch (error.code) {
    case "invalid_credentials":
      return "Email or password is incorrect.";
    case "email_not_confirmed":
      return "Confirm your email address first; check your inbox.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many sign-in attempts. Please wait a few minutes.";
    case "user_banned":
      return "This account is disabled. Contact the shop for help.";
  }
  if (error.status === 429) return "Too many sign-in attempts. Please wait a few minutes.";
  return "Sign-in is temporarily unavailable. Please try again shortly.";
}
