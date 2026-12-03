import { useEffect, useState, type ReactNode } from "react";
import { ApiError, portfolioApi, type Portfolio as PortfolioData } from "@/api";
import { formatAmount, formatChange, formatUsd } from "@/data";
import { cn } from "@/lib/utils";
import { linkClick } from "@/router";

const REFRESH_MS = 60_000;
const cell = "px-2 py-3 first:pl-0 last:pr-0";
const money = (cents: number) => formatUsd(cents / 100);
const signedMoney = (cents: number) => `${cents < 0 ? "−" : "+"}${money(Math.abs(cents))}`;
const trend = (v: number | null) => (v === null || v === 0 ? "text-mist" : v < 0 ? "text-flare" : "text-gain");

function Total({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div>
      <dt className="text-sm text-mist">{label}</dt>
      <dd className={cn("mt-0.5 text-xl font-semibold tabular-nums", className)}>{children}</dd>
    </div>
  );
}

/** The user's coins, what they're worth now, and profit or loss against what they paid. */
/** Change `refreshKey` to reload now, e.g. after a deposit changes the cash balance. */
export function Portfolio({ refreshKey = 0 }: { refreshKey?: number }) {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    portfolioApi
      .get()
      .then((next) => {
        setData(next);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Couldn’t load your portfolio."));

  useEffect(() => {
    load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [refreshKey]);

  return (
    <section aria-labelledby="portfolio-title" className="rounded-2xl border border-line bg-panel p-5 lg:p-6">
      <h2 id="portfolio-title" className="display text-2xl">Portfolio</h2>

      {error && !data ? (
        <div role="alert" className="mt-4 rounded-xl border border-flare/60 bg-flare/10 px-4 py-3 text-flare">
          {error}{" "}
          <button type="button" onClick={load} className="font-bold text-white underline underline-offset-4">
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status" className="mt-4 text-mist">Loading your portfolio…</p>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Total label="Net worth">{money(data.totals.netWorthCents)}</Total>
            <Total label="Cash">{money(data.balanceCents)}</Total>
            <Total label="Coins">{money(data.totals.valueCents)}</Total>
            <Total label="Profit / loss" className={trend(data.totals.pnlCents)}>
              {signedMoney(data.totals.pnlCents)}
              {data.totals.pnlPercent !== null && (
                <span className="block text-sm font-normal">{formatChange(data.totals.pnlPercent)}</span>
              )}
            </Total>
          </dl>
          {data.totals.pricesMissing && (
            <p className="mt-3 text-sm text-mist">Some live prices are unavailable right now, so those coins aren’t in the totals.</p>
          )}

          {data.holdings.length === 0 ? (
            <p className="mt-6 text-mist">
              You don’t own any coins yet.{" "}
              <a href="/coins" onClick={linkClick} className="font-semibold text-azure hover:text-white">
                Browse coins to buy <span aria-hidden="true">→</span>
              </a>
            </p>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-line text-sm text-mist [&>th]:font-medium">
                    <th scope="col" className={cell}>Coin</th>
                    <th scope="col" className={cn(cell, "text-right")}>Holding</th>
                    <th scope="col" className={cn(cell, "hidden text-right md:table-cell")}>Avg. buy</th>
                    <th scope="col" className={cn(cell, "hidden text-right sm:table-cell")}>Price</th>
                    <th scope="col" className={cn(cell, "text-right")}>Profit / loss</th>
                  </tr>
                </thead>
                <tbody>
                  {data.holdings.map((h) => (
                    <tr key={h.coinId} className="border-b border-line last:border-b-0">
                      <th scope="row" className={cell}>
                        <a href={`/coins/${h.coinId}`} onClick={linkClick} className="flex min-h-11 items-center gap-3 hover:text-azure">
                          {h.image && <img src={h.image} alt="" width={28} height={28} className="size-7 shrink-0 rounded-full bg-line" />}
                          <span>
                            <span className="font-bold">{h.symbol}</span>{" "}
                            <span className="hidden font-medium text-mist sm:inline">{h.name}</span>
                          </span>
                        </a>
                      </th>
                      <td className={cn(cell, "text-right tabular-nums")}>
                        <span className="font-semibold">{h.valueCents === null ? "—" : money(h.valueCents)}</span>
                        <span className="block text-sm text-mist">
                          {formatAmount(h.quantity, h.symbol)} {h.symbol}
                        </span>
                      </td>
                      <td className={cn(cell, "hidden text-right tabular-nums md:table-cell")}>{formatUsd(h.avgPrice)}</td>
                      <td className={cn(cell, "hidden text-right tabular-nums sm:table-cell")}>
                        {h.price === null ? "—" : formatUsd(h.price)}
                      </td>
                      <td className={cn(cell, "text-right font-semibold tabular-nums", trend(h.pnlCents))}>
                        {h.pnlCents === null ? "—" : signedMoney(h.pnlCents)}
                        {h.pnlPercent !== null && <span className="block text-sm font-normal">{formatChange(h.pnlPercent)}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
