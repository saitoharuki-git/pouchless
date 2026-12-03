import { isAuthError, isAuthRetryableFetchError } from "@supabase/supabase-js";

/**
 * Supabase wants new accounts' emails confirmed, but the app signs in without
 * email (ADR-0003), so the project must have "Confirm email" off.
 */
export const CONFIRM_EMAIL_IS_ON =
  'Supabase is still asking to confirm the email. Turn off "Confirm email" for the Email provider in Supabase (Authentication → Sign In / Providers), then tap Create account again.';

/** What went wrong with sync or sign-in, for the user. `online` is `navigator.onLine`. */
export function describeError(error: unknown, online: boolean): string {
  if (!online) return "You're offline.";
  const message =
    typeof error === "object" && error !== null && "message" in error
      ? String(error.message)
      : String(error);
  // A network failure. Sign-in wraps it in AuthRetryableFetchError with no
  // HTTP status; elsewhere it's fetch's own error, whose message differs by
  // browser ("Failed to fetch", "Load failed", "NetworkError when attempting
  // to fetch resource.").
  if (
    (isAuthRetryableFetchError(error) && error.status === 0) ||
    /fetch|load failed|network/i.test(message)
  ) {
    return "Couldn't reach the sync server.";
  }
  if (isAuthError(error)) {
    switch (error.code) {
      case "invalid_credentials":
        return "Wrong email or password.";
      case "user_already_exists":
      case "email_exists":
        return "There's already an account with this email. Sign in instead.";
      case "weak_password":
        // Supabase's message names its minimum length, which the project sets.
        return `Choose a stronger password: ${error.message}`;
      case "email_not_confirmed":
        return CONFIRM_EMAIL_IS_ON;
    }
  }
  return message;
}
