import { SIGN_UP_URL } from "@/data";

const steps = [
  { name: "Create your account", text: "Sign up with your email and turn on two-factor sign-in." },
  { name: "Verify your identity", text: "Have a valid photo ID ready for the identity check." },
  { name: "Add funds and trade", text: "Make a deposit, choose a pair and review your order before you place it." },
];

const buttonClass =
  "inline-flex min-h-13 w-full items-center justify-center rounded-xl bg-ink px-6 font-bold text-white transition-colors hover:bg-line sm:w-auto";

export function GetStarted() {
  return (
    <section
      id="get-started"
      aria-labelledby="start-title"
      className="on-azure bg-azure py-16 text-ink lg:py-24"
    >
      <div className="wrap">
        <h2 id="start-title" className="section-title">Three steps to your first trade</h2>
        <ol className="my-10 grid gap-8 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.name} className="border-t-4 border-ink pt-5">
              <span className="display block text-5xl" aria-hidden="true">{index + 1}</span>
              <h3 className="mt-4 text-xl font-bold">{step.name}</h3>
              <p className="mt-2 max-w-sm">{step.text}</p>
            </li>
          ))}
        </ol>
        {SIGN_UP_URL ? (
          <a href={SIGN_UP_URL} className={buttonClass}>Create account</a>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-5">
            <p className="text-lg font-medium">
              Sign-up isn’t open yet. You can still explore the converter with sample rates.
            </p>
            <a href="#convert" className={buttonClass}>Try the converter</a>
          </div>
        )}
      </div>
    </section>
  );
}
