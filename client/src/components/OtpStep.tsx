import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, type OtpChallenge } from "@/api";
import { useAuth } from "@/auth";

interface Props {
  challenge: OtpChallenge;
  onChallengeChange: (challenge: OtpChallenge) => void;
  /** Leave the code step, e.g. to fix a mistyped email. */
  onBack: () => void;
}

export function OtpStep({ challenge, onChallengeChange, onBack }: Props) {
  const { verifyOtp, resendOtp } = useAuth();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendIn, setResendIn] = useState(challenge.resendInSeconds);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => setResendIn(challenge.resendInSeconds), [challenge]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const isSignUp = challenge.purpose === "signup";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    setError(null);
    setNotice(null);
    setPending(true);
    try {
      await verifyOtp(challenge, code);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.");
      setCode("");
      inputRef.current?.focus();
      setPending(false);
    }
  };

  const resend = async () => {
    setError(null);
    setNotice(null);
    setResending(true);
    try {
      onChallengeChange(await resendOtp(challenge));
      setCode("");
      setNotice(`We sent a new code to ${challenge.email}.`);
      inputRef.current?.focus();
    } catch (err) {
      if (err instanceof ApiError && err.otp) onChallengeChange(err.otp);
      if (err instanceof ApiError && err.code === "OTP_GONE") return onBack();
      setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div>
      <h3 className="text-2xl font-bold">Check your email</h3>
      <p className="mt-1 text-mist">
        We sent a 6-digit code to <strong className="break-all text-white">{challenge.email}</strong>. It expires in{" "}
        {Math.round(challenge.expiresInSeconds / 60)} minutes.
      </p>

      <form className="mt-6 grid gap-5" onSubmit={submit} noValidate>
        <div>
          <label htmlFor="account-otp" className="font-semibold">Verification code</label>
          <input
            ref={inputRef}
            id="account-otp"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "otp-error" : undefined}
            className="mt-2 block min-h-14 w-full rounded-xl border border-line bg-ink px-4 text-center text-3xl font-bold tracking-[0.5em] tabular-nums aria-[invalid=true]:border-flare"
          />
        </div>

        {error && (
          <p id="otp-error" role="alert" className="rounded-xl border border-flare/60 bg-flare/10 px-4 py-3 text-flare">
            {error}
          </p>
        )}
        {notice && <p role="status" className="text-gain">{notice}</p>}

        <button
          type="submit"
          disabled={pending}
          className="min-h-13 rounded-xl bg-azure px-6 font-bold text-ink transition-colors hover:bg-white disabled:opacity-70"
        >
          {pending ? "Verifying…" : isSignUp ? "Verify and create account" : "Verify and log in"}
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
        <button
          type="button"
          onClick={() => void resend()}
          disabled={resendIn > 0 || resending}
          className="min-h-11 font-semibold text-azure underline underline-offset-4 disabled:cursor-not-allowed disabled:text-mist disabled:no-underline"
        >
          {resending ? "Sending…" : resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
        </button>
        <button type="button" onClick={onBack} className="min-h-11 font-semibold text-mist hover:text-white">
          Use a different email
        </button>
      </div>
    </div>
  );
}
