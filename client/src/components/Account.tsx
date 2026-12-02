import { useEffect, useState, type FormEvent } from "react";
import { ApiError, type OtpChallenge } from "@/api";
import { useAuth, type AuthMode } from "@/auth";
import { cn } from "@/lib/utils";
import { linkClick } from "@/router";
import { OtpStep } from "./OtpStep";

const copy: Record<AuthMode, { title: string; intro: string; submit: string; pending: string }> = {
  signup: {
    title: "Create your account",
    intro: "One account per email. Already signed up? Log in instead.",
    submit: "Sign up",
    pending: "Creating account…",
  },
  signin: {
    title: "Log in to Velox",
    intro: "Use the email and password you signed up with.",
    submit: "Log in",
    pending: "Logging in…",
  },
};

const inputClass =
  "mt-2 block min-h-12 w-full rounded-xl border border-line bg-ink px-4 text-lg placeholder:text-mist/60 aria-[invalid=true]:border-flare";

/** Open eye while the password is hidden ("show it"); crossed-out eye while it is visible ("hide it"). */
function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {crossed && <path d="M3 3l18 18" />}
    </svg>
  );
}

export function Account() {
  const { user, loading, mode, setMode, signUp, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);

  // Once signed in (or out again), any old code step is finished.
  useEffect(() => setChallenge(null), [user]);

  // Only show the code step for the tab it belongs to, e.g. not after the header's "Log in" switches tabs.
  const activeChallenge = challenge && (challenge.purpose === "signup") === (mode === "signup") ? challenge : null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setPassword("");
    setShowPassword(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      setChallenge(await (mode === "signup" ? signUp : signIn)(email, password));
      setPassword("");
      setShowPassword(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? { message: err.message, code: err.code } : { message: "Something went wrong. Try again." }
      );
    } finally {
      setPending(false);
    }
  };

  const text = copy[mode];

  return (
    <section id="account" aria-labelledby="account-title" className="border-t border-line py-16 lg:py-24">
      <div className="wrap grid gap-10 lg:grid-cols-[1fr_minmax(0,28rem)] lg:items-start">
        <div>
          <h2 id="account-title" className="section-title">
            {user ? "You’re signed in" : "Log in or sign up"}
          </h2>
          <p className="mt-4 max-w-lg text-lg text-mist">
            {user
              ? "Your session stays active on this device for 30 days, or until you log out."
              : "Sign up once with your email, then log in whenever you want. Each email can only be used for one account, and we email you a one-time code to confirm it’s you."}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-panel p-6 sm:p-8">
          {loading ? (
            <p className="text-mist" role="status">Checking your session…</p>
          ) : user ? (
            <div>
              <p className="text-mist">Signed in as</p>
              <p className="mt-1 text-xl font-bold break-all">{user.email}</p>
              <p className="mt-2 text-sm text-mist">
                Member since {new Date(user.createdAt).toLocaleDateString(undefined, { dateStyle: "long" })}
              </p>
              <a
                href="/dashboard"
                onClick={linkClick}
                className="mt-6 flex min-h-12 w-full items-center justify-center rounded-xl bg-azure px-6 font-bold text-ink transition-colors hover:bg-white"
              >
                Go to your dashboard
              </a>
            </div>
          ) : activeChallenge ? (
            <OtpStep
              challenge={activeChallenge}
              onChallengeChange={setChallenge}
              onBack={() => {
                setChallenge(null);
                setError(null);
                requestAnimationFrame(() => document.getElementById("account-email")?.focus());
              }}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-ink p-1" role="group" aria-label="Choose an option">
                {(["signup", "signin"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={mode === option}
                    onClick={() => switchMode(option)}
                    className={cn(
                      "min-h-11 rounded-lg font-bold transition-colors",
                      mode === option ? "bg-azure text-ink" : "text-mist hover:text-white"
                    )}
                  >
                    {copy[option].submit}
                  </button>
                ))}
              </div>

              <h3 className="mt-6 text-2xl font-bold">{text.title}</h3>
              <p className="mt-1 text-mist">{text.intro}</p>

              <form className="mt-6 grid gap-5" onSubmit={submit} noValidate>
                <label className="font-semibold">
                  Email
                  <input
                    id="account-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? "account-error" : undefined}
                    className={inputClass}
                  />
                </label>
                <div>
                  <label htmlFor="account-password" className="font-semibold">Password</label>
                  <div className="relative mt-2">
                  <input
                    id="account-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    required
                    minLength={mode === "signup" ? 8 : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={cn(mode === "signup" && "password-hint", error && "account-error") || undefined}
                    className={cn(inputClass, "mt-0 pr-14")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((shown) => !shown)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    title={showPassword ? "Hide password" : "Show password"}
                    aria-controls="account-password"
                    className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-mist hover:text-white"
                  >
                    <EyeIcon crossed={showPassword} />
                  </button>
                  </div>
                  {mode === "signup" && (
                    <span id="password-hint" className="mt-2 block text-sm text-mist">
                      At least 8 characters.
                    </span>
                  )}
                </div>

                {error && (
                  <div id="account-error" role="alert" className="rounded-xl border border-flare/60 bg-flare/10 px-4 py-3 text-flare">
                    {error.message}
                    {error.code === "EMAIL_TAKEN" && (
                      <button
                        type="button"
                        onClick={() => switchMode("signin")}
                        className="ml-1 font-bold text-white underline underline-offset-4"
                      >
                        Go to log in
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={pending}
                  className="min-h-13 rounded-xl bg-azure px-6 font-bold text-ink transition-colors hover:bg-white disabled:opacity-70"
                >
                  {pending ? text.pending : text.submit}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
