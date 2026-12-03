import { useEffect, useId, useState, type FormEvent } from "react";
import { ApiError, portfolioApi, type Portfolio } from "@/api";
import { useAuth, type AuthMode } from "@/auth";
import { formatAmount, formatUsd } from "@/data";
import { cn } from "@/lib/utils";
import { navigate } from "@/router";
import { Segments } from "./Segments";

const sides = ["Buy", "Sell"] as const;
type Side = (typeof sides)[number];

const MAX_BUY_DOLLARS = 10_000;
const money = (cents: number) => formatUsd(cents / 100);
/** A quantity as plain digits for an input (no commas or exponent), e.g. 0.00012345. */
const plainQuantity = (q: number) => q.toFixed(12).replace(/\.?0+$/, "");

interface Props {
  coin: { id: string; symbol: string; name: string; price: number };
  /** Ask the page for a fresh price, e.g. after the server says the price moved. */
  onRefreshPrice: () => void;
}

/** Buy a coin with wallet cash, or sell it back for cash, at the live price. */
export function TradePanel({ coin, onRefreshPrice }: Props) {
  const { user, loading, openAccount } = useAuth();
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [side, setSide] = useState<Side>("Buy");
  const [amount, setAmount] = useState("");
  const [sellAll, setSellAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const ids = { input: useId(), hint: useId(), error: useId(), title: useId() };

  const load = () => {
    setLoadError(null);
    portfolioApi
      .get()
      .then(setPortfolio)
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : "Couldn’t load your wallet."));
  };

  useEffect(() => {
    if (user) load();
    else setPortfolio(null);
  }, [user]);

  const goToAccount = (mode: AuthMode) => {
    navigate("/");
    setTimeout(() => openAccount(mode));
  };

  const card = "rounded-2xl border border-line bg-panel p-5 lg:p-6";

  if (loading) return null;

  if (!user) {
    return (
      <section aria-labelledby={ids.title} className={card}>
        <h2 id={ids.title} className="text-xl font-bold">Trade {coin.symbol}</h2>
        <p className="mt-2 text-mist">Log in to buy and sell {coin.name} with your wallet.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => goToAccount("signin")} className="min-h-11 rounded-lg border border-line px-4 font-semibold hover:bg-line">
            Log in
          </button>
          <button type="button" onClick={() => goToAccount("signup")} className="min-h-11 rounded-lg bg-azure px-4 font-bold text-ink hover:bg-white">
            Sign up
          </button>
        </div>
      </section>
    );
  }

  const isBuy = side === "Buy";
  const cash = portfolio?.balanceCents ?? 0;
  const holding = portfolio?.holdings.find((h) => h.coinId === coin.id) ?? null;
  const owned = holding?.quantity ?? 0;
  const typed = Number(amount) || 0;
  const estimate = isBuy
    ? typed > 0 && `≈ ${formatAmount(typed / coin.price, coin.symbol)} ${coin.symbol}`
    : typed > 0 && `≈ ${formatUsd(Math.floor((sellAll ? owned : typed) * coin.price * 100) / 100)}`;

  const choose = (next: Side) => {
    setSide(next);
    setAmount("");
    setSellAll(false);
    setError(null);
    setNotice(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!amount) {
      setError(isBuy ? "Enter how much to spend." : "Enter how much to sell.");
      return;
    }
    setPending(true);
    try {
      const { transaction: t, portfolio: next } = isBuy
        ? await portfolioApi.buy(coin.id, amount, coin.price)
        : await portfolioApi.sell(coin.id, sellAll ? "all" : amount, coin.price);
      setPortfolio(next);
      setAmount("");
      setSellAll(false);
      const qty = `${formatAmount(t.quantity ?? 0, coin.symbol)} ${coin.symbol}`;
      const at = t.priceUsd ? ` at ${formatUsd(t.priceUsd)}` : "";
      setNotice(isBuy ? `Bought ${qty} for ${money(t.amountCents)}${at}.` : `Sold ${qty} for ${money(t.amountCents)}${at}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.");
      if (err instanceof ApiError && err.code === "PRICE_CHANGED") onRefreshPrice();
    } finally {
      setPending(false);
    }
  };

  const cannotTrade = !portfolio || (isBuy ? cash < 100 : owned <= 0);

  return (
    <section aria-labelledby={ids.title} className={card}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={ids.title} className="text-xl font-bold">Trade {coin.symbol}</h2>
        <span className="rounded-full border border-line px-3 py-1 text-sm text-mist">Demo</span>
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
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-mist">Cash</dt>
              <dd className="font-semibold tabular-nums">{portfolio ? money(cash) : "…"}</dd>
            </div>
            <div>
              <dt className="text-mist">You own</dt>
              <dd className="font-semibold tabular-nums">
                {portfolio ? `${formatAmount(owned, coin.symbol)} ${coin.symbol}` : "…"}
              </dd>
            </div>
          </dl>

          <div className="mt-4">
            <Segments label="Buy or sell" options={sides} value={side} onChange={choose} />
          </div>

          <form className="mt-4 grid gap-3" onSubmit={submit} noValidate>
            <div>
              <label htmlFor={ids.input} className="font-semibold">
                {isBuy ? "Amount to spend" : `Amount of ${coin.symbol} to sell`}
              </label>
              <div className="relative mt-2">
                {isBuy && (
                  <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-xl font-semibold text-mist">
                    $
                  </span>
                )}
                <input
                  id={ids.input}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={isBuy ? "0.00" : "0.0"}
                  maxLength={isBuy ? 10 : 34}
                  value={amount}
                  onChange={(e) => {
                    const ok = isBuy ? /^\d*\.?\d{0,2}$/ : /^\d*\.?\d{0,18}$/;
                    if (!ok.test(e.target.value)) return;
                    setAmount(e.target.value);
                    setSellAll(false);
                  }}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={cn(ids.hint, error && ids.error)}
                  className={cn(
                    "block min-h-13 w-full rounded-xl border border-line bg-ink pr-4 text-xl font-semibold tabular-nums aria-[invalid=true]:border-flare",
                    isBuy ? "pl-9" : "pl-4"
                  )}
                />
              </div>
              <p id={ids.hint} className="mt-2 text-sm text-mist" aria-live="polite">
                {estimate || (isBuy ? "$1.00 to $10,000.00 at a time." : "The minimum sale is $1.00, or sell all.")}
                {" "}at {formatUsd(coin.price)}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {isBuy ? (
                <>
                  {[100, 500].map((v) => (
                    <button key={v} type="button" onClick={() => setAmount(String(v))} className="min-h-11 rounded-lg border border-line px-4 font-semibold hover:bg-line">
                      ${v}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={cash < 100}
                    onClick={() => setAmount((Math.min(cash / 100, MAX_BUY_DOLLARS)).toFixed(2))}
                    className="min-h-11 rounded-lg border border-azure px-4 font-semibold text-azure hover:bg-azure hover:text-ink disabled:cursor-not-allowed disabled:border-line disabled:text-mist disabled:hover:bg-transparent"
                  >
                    All cash
                  </button>
                </>
              ) : (
                <>
                  {[0.25, 0.5].map((share) => (
                    <button
                      key={share}
                      type="button"
                      disabled={owned <= 0}
                      onClick={() => {
                        setAmount(plainQuantity(owned * share));
                        setSellAll(false);
                      }}
                      className="min-h-11 rounded-lg border border-line px-4 font-semibold hover:bg-line disabled:cursor-not-allowed disabled:text-mist"
                    >
                      {share * 100}%
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={owned <= 0}
                    onClick={() => {
                      setAmount(plainQuantity(owned));
                      setSellAll(true);
                    }}
                    className="min-h-11 rounded-lg border border-azure px-4 font-semibold text-azure hover:bg-azure hover:text-ink disabled:cursor-not-allowed disabled:border-line disabled:text-mist disabled:hover:bg-transparent"
                  >
                    All
                  </button>
                </>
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
              disabled={pending || cannotTrade}
              className={cn(
                "min-h-13 rounded-xl px-6 font-bold text-ink transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-60",
                isBuy ? "bg-azure" : "bg-flare"
              )}
            >
              {pending ? (isBuy ? "Buying…" : "Selling…") : `${side} ${coin.symbol}`}
            </button>
            {portfolio && cannotTrade && (
              <p className="text-sm text-mist">
                {isBuy ? "Add at least $1.00 to your wallet on the dashboard to buy." : `You don’t own any ${coin.symbol} yet.`}
              </p>
            )}
          </form>
        </>
      )}
    </section>
  );
}
