import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthWeakPasswordError,
} from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { CONFIRM_EMAIL_IS_ON, describeError } from "./messages";

describe("describeError", () => {
  it("says a wrong email or password plainly", () => {
    const error = new AuthApiError("Invalid login credentials", 400, "invalid_credentials");
    expect(describeError(error, true)).toBe("Wrong email or password.");
  });

  it.each(["user_already_exists", "email_exists"])(
    "points Create account at Sign in when the account exists (%s)",
    (code) => {
      const error = new AuthApiError("User already registered", 422, code);
      expect(describeError(error, true)).toBe(
        "There's already an account with this email. Sign in instead.",
      );
    },
  );

  it("passes on Supabase's minimum when a password is too short", () => {
    const error = new AuthWeakPasswordError("Password should be at least 6 characters.", 422, [
      "length",
    ]);
    expect(describeError(error, true)).toBe(
      "Choose a stronger password: Password should be at least 6 characters.",
    );
  });

  it.each([
    ["sign-in", new AuthRetryableFetchError("Failed to fetch", 0)],
    ["Safari", new TypeError("Load failed")],
    ["Firefox", new TypeError("NetworkError when attempting to fetch resource.")],
  ])("says the server can't be reached when a request fails (%s)", (_, error) => {
    expect(describeError(error, true)).toBe("Couldn't reach the sync server.");
  });

  it("says the device is offline, whatever failed", () => {
    expect(describeError(new TypeError("Failed to fetch"), false)).toBe("You're offline.");
  });

  it("shows any other error's own message", () => {
    const error = new AuthApiError("Email address is invalid", 400, "email_address_invalid");
    expect(describeError(error, true)).toBe("Email address is invalid");
    expect(describeError({ message: "permission denied for table logs" }, true)).toBe(
      "permission denied for table logs",
    );
  });

  it("says to turn off Confirm email when Supabase wants the email confirmed", () => {
    const error = new AuthApiError("Email not confirmed", 400, "email_not_confirmed");
    expect(describeError(error, true)).toBe(CONFIRM_EMAIL_IS_ON);
    expect(CONFIRM_EMAIL_IS_ON).toContain('"Confirm email"');
  });
});
