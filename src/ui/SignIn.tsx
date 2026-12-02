import { useState, type FormEvent } from "react";

type Props = {
  /** Emails a sign-in code; resolves to an error message, or null when sent. */
  onSendCode: (email: string) => Promise<string | null>;
  /** Signs in with the code; resolves to an error message, or null when signed in. */
  onVerifyCode: (email: string, code: string) => Promise<string | null>;
};

/** Sign-in by email: the email address, then the 6-digit code emailed to it. */
export function SignIn({ onSendCode, onVerifyCode }: Props) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const failure =
      step === "email" ? await onSendCode(email.trim()) : await onVerifyCode(email.trim(), code);
    setBusy(false);
    setError(failure);
    if (failure === null && step === "email") setStep("code");
  }

  return (
    <form className="sign-in" onSubmit={(event) => void submit(event)}>
      {step === "email" ? (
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
      ) : (
        <>
          <p className="note">We emailed a 6-digit code to {email.trim()}.</p>
          <label className="field">
            <span>Code</span>
            <input
              type="text"
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            />
          </label>
        </>
      )}
      {error !== null && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="confirm-buttons">
        {step === "code" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setStep("email");
              setCode("");
              setError(null);
            }}
          >
            Change email
          </button>
        )}
        <button type="submit" className="primary" disabled={busy}>
          {step === "email" ? "Email me a code" : "Sign in"}
        </button>
      </div>
    </form>
  );
}
