import type { AuthError } from "@supabase/supabase-js";

// Supabase returns developer-facing messages; translate the common ones into
// something a person can act on.
export function friendlyAuthError(error: AuthError): string {
  const message = error.message.toLowerCase();
  if (message.includes("invalid login credentials")) {
    return "Email or password is incorrect.";
  }
  if (message.includes("email not confirmed")) {
    return "Confirm your email address first. Check your inbox for the confirmation link.";
  }
  if (error.status === 429 || message.includes("rate limit")) {
    return "Too many attempts. Wait a minute and try again.";
  }
  if (message.includes("failed to fetch") || message.includes("network")) {
    return "Can't reach the server. Check your connection and try again.";
  }
  return error.message;
}
