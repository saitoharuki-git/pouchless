import { useState, type FormEvent } from "react";

type Props = {
  /** Signs in to an existing account; resolves to an error message, or null when signed in. */
  onSignIn: (email: string, password: string) => Promise<string | null>;
  /** Creates an account and signs in; resolves to an error message, or null when signed in. */
  onCreateAccount: (email: string, password: string) => Promise<string | null>;
};

/**
 * Sign-in with email and password, or creating the account on first use. The
 * password field's autocomplete follows the choice, so iCloud Keychain fills
 * a saved password when signing in and offers to save a new one.
 */
export function SignIn({ onSignIn, onCreateAccount }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signIn" | "createAccount">("signIn");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const act = mode === "signIn" ? onSignIn : onCreateAccount;
    const failure = await act(email.trim(), password);
    setBusy(false);
    setError(failure);
  }

  function switchMode() {
    setMode(mode === "signIn" ? "createAccount" : "signIn");
    setError(null);
  }

  return (
    <form className="sign-in" onSubmit={(event) => void submit(event)}>
      <label className="field">
        <span>Email</span>
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label className="field">
        <span>Password</span>
        <input
          type="password"
          required
          autoComplete={mode === "signIn" ? "current-password" : "new-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      {error !== null && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="confirm-buttons">
        <button type="button" disabled={busy} onClick={switchMode}>
          {mode === "signIn" ? "New here? Create account" : "Have an account? Sign in"}
        </button>
        <button type="submit" className="primary" disabled={busy}>
          {mode === "signIn" ? "Sign in" : "Create account"}
        </button>
      </div>
    </form>
  );
}
