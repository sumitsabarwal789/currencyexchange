import { useEffect, useId, useState, type FormEvent } from "react";
import { ApiError, walletApi, type WalletSummary, type WalletTransaction } from "@/api";
import { formatAmount, formatUsd } from "@/data";
import { cn } from "@/lib/utils";
import { Segments } from "./Segments";

const actions = ["Add money", "Withdraw"] as const;
type Action = (typeof actions)[number];

const quickAmounts = [100, 500, 1000];

const money = (cents: number) => formatUsd(cents / 100);
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** What a row in Recent activity says, and whether cash came in. */
function describe(t: WalletTransaction): { title: string; cashIn: boolean } {
  const coins = t.symbol && t.quantity !== undefined ? `${formatAmount(t.quantity, t.symbol)} ${t.symbol}` : "coins";
  switch (t.type) {
    case "deposit":
      return { title: "Added money", cashIn: true };
    case "withdrawal":
      return { title: "Withdrew money", cashIn: false };
    case "buy":
      return { title: `Bought ${coins}`, cashIn: false };
    case "sell":
      return { title: `Sold ${coins}`, cashIn: true };
  }
}

/** `onChange` is called after a deposit or withdrawal changes the balance. */
export function Wallet({ onChange }: { onChange?: () => void } = {}) {
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [action, setAction] = useState<Action>("Add money");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const ids = { amount: useId(), error: useId(), hint: useId() };

  const load = () => {
    setLoadError(null);
    walletApi
      .get()
      .then(setWallet)
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : "Couldn’t load your wallet."));
  };

  useEffect(load, []);

  const isDeposit = action === "Add money";
  const balance = wallet?.balanceCents ?? 0;

  const choose = (next: Action) => {
    setAction(next);
    setError(null);
    setNotice(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!amount) {
      setError("Enter an amount.");
      return;
    }
    setPending(true);
    try {
      const next = await (isDeposit ? walletApi.deposit : walletApi.withdraw)(amount);
      const done = next.transactions[0];
      setWallet(next);
      onChange?.();
      setAmount("");
      setNotice(
        isDeposit
          ? `Added ${money(done?.amountCents ?? 0)} to your wallet.`
          : `Withdrew ${money(done?.amountCents ?? 0)} from your wallet.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <section aria-labelledby="wallet-title" className="rounded-2xl border border-line bg-panel p-5 lg:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="wallet-title" className="display text-2xl">Wallet</h2>
        <span className="rounded-full border border-line px-3 py-1 text-sm text-mist">Demo: no real money moves</span>
      </div>

      {loadError ? (
        <div role="alert" className="mt-4 rounded-xl border border-flare/60 bg-flare/10 px-4 py-3 text-flare">
          {loadError}{" "}
          <button type="button" onClick={load} className="font-bold text-white underline underline-offset-4">
            Try again
          </button>
        </div>
      ) : (
        <>
          <p className="mt-4 text-[0.9375rem] text-mist">Available balance</p>
          <p className="display mt-1 text-4xl tabular-nums sm:text-5xl" aria-live="polite">
            {wallet ? money(balance) : <span className="text-mist">…</span>}
          </p>

          <div className="mt-6">
            <Segments label="Wallet action" options={actions} value={action} onChange={choose} />
          </div>

          <form className="mt-5 grid gap-4" onSubmit={submit} noValidate>
            <div>
              <label htmlFor={ids.amount} className="font-semibold">
                {isDeposit ? "Amount to add" : "Amount to withdraw"}
              </label>
              <div className="relative mt-2">
                <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-xl font-semibold text-mist">
                  $
                </span>
                <input
                  id={ids.amount}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  maxLength={10}
                  value={amount}
                  onChange={(e) => {
                    if (/^\d*\.?\d{0,2}$/.test(e.target.value)) setAmount(e.target.value);
                  }}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={cn(ids.hint, error && ids.error)}
                  className="block min-h-13 w-full rounded-xl border border-line bg-ink pr-4 pl-9 text-xl font-semibold tabular-nums aria-[invalid=true]:border-flare"
                />
              </div>
              <p id={ids.hint} className="mt-2 text-sm text-mist">
                {isDeposit ? "$1.00 to $10,000.00 at a time." : `You can withdraw up to ${money(balance)}.`}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {quickAmounts.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setAmount(String(value))}
                  className="min-h-11 rounded-lg border border-line px-4 font-semibold tabular-nums hover:bg-line"
                >
                  {formatUsd(value).replace(".00", "")}
                </button>
              ))}
              {!isDeposit && (
                <button
                  type="button"
                  onClick={() => setAmount((balance / 100).toFixed(2))}
                  disabled={balance === 0}
                  className="min-h-11 rounded-lg border border-azure px-4 font-semibold text-azure hover:bg-azure hover:text-ink disabled:cursor-not-allowed disabled:border-line disabled:text-mist disabled:hover:bg-transparent"
                >
                  All
                </button>
              )}
            </div>

            {error && (
              <p id={ids.error} role="alert" className="rounded-xl border border-flare/60 bg-flare/10 px-4 py-3 text-flare">
                {error}
              </p>
            )}
            {notice && <p role="status" className="font-semibold text-gain">{notice}</p>}

            <button
              type="submit"
              disabled={pending || !wallet || (!isDeposit && balance === 0)}
              className="min-h-13 rounded-xl bg-azure px-6 font-bold text-ink transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? (isDeposit ? "Adding…" : "Withdrawing…") : isDeposit ? "Add money" : "Withdraw"}
            </button>
            {!isDeposit && wallet && balance === 0 && (
              <p className="text-sm text-mist">Your wallet is empty. Add money first.</p>
            )}
          </form>

          <h3 className="mt-8 font-bold">Recent activity</h3>
          {wallet && wallet.transactions.length === 0 ? (
            <p className="mt-2 text-mist">No activity yet.</p>
          ) : (
            <ul className="mt-2">
              {wallet?.transactions.map((t) => {
                const { title, cashIn: isIn } = describe(t);
                return (
                  <li key={t.id} className="flex items-center justify-between gap-4 border-b border-line py-3 last:border-b-0">
                    <div className="min-w-0">
                      <p className="font-semibold">{title}</p>
                      <p className="text-sm text-mist">
                        {dateTime(t.createdAt)}
                        {t.priceUsd !== undefined && ` · at ${formatUsd(t.priceUsd)}`}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className={cn("font-bold", isIn ? "text-gain" : "text-white")}>
                        {isIn ? "+" : "−"}
                        {money(t.amountCents)}
                      </p>
                      <p className="text-sm text-mist">Balance {money(t.balanceAfterCents)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
