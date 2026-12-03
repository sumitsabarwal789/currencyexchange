import { useState } from "react";
import { formatChange, formatUsd } from "@/data";
import { cn } from "@/lib/utils";
import { useMarkets, useUpdatedLabel } from "@/markets";
import { coinHref, linkClick, openCoin } from "@/router";
import type { Coin } from "@/types";
import { PriceChart } from "./PriceChart";
import { Segments } from "./Segments";

const filterNames = ["All", "Rising", "Falling"] as const;
type Filter = (typeof filterNames)[number];

const filters: Record<Filter, (coin: Coin) => boolean> = {
  All: () => true,
  Rising: (coin) => coin.change24h > 0,
  Falling: (coin) => coin.change24h < 0,
};

const cell = "px-1.5 py-3.5 first:pl-0 last:pr-0 sm:px-4";

/** The last 24 hours of hourly prices, scaled to fill the box. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const last = values.length - 1;
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values.map((v, i) => `${(i / last) * 156 + 2},${38 - ((v - min) / range) * 34}`);

  return (
    <svg viewBox="0 0 160 42" className="w-40 fill-none stroke-current stroke-2" aria-hidden="true">
      <polyline points={points.join(" ")} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Live price rows, or a status row while loading / on error. Shared by the landing page and the dashboard. */
export function useMarketRows(filter: (coin: Coin) => boolean = () => true) {
  const { coins, loading, error } = useMarkets();
  const status = loading ? "Loading live prices…" : coins.length === 0 ? error ?? "Live prices are unavailable right now." : null;
  return { rows: coins.filter(filter), status };
}

export function Markets({ onConvert }: { onConvert: (symbol: string) => void }) {
  const [filter, setFilter] = useState<Filter>("All");
  const [chartSymbol, setChartSymbol] = useState("BTC");
  const { rows, status } = useMarketRows(filters[filter]);
  const updated = useUpdatedLabel();

  return (
    <section id="markets" aria-labelledby="markets-title" className="py-16 lg:py-24">
      <div className="wrap">
        <div className="mb-8">
          <h2 id="markets-title" className="section-title">See what’s moving</h2>
          <p className="mt-3 text-mist">
            Live prices in US dollars from CoinGecko. <span className="whitespace-nowrap">{updated}</span>
          </p>
        </div>

        <PriceChart symbol={chartSymbol} onSymbolChange={setChartSymbol} className="mb-12" />

        <div className="mb-6 flex flex-wrap items-end justify-between gap-6">
          <h3 className="text-2xl font-bold">
            <a href="/coins" onClick={linkClick} className="group inline-flex items-center gap-2 hover:text-azure">
              All coins
              <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
            </a>
          </h3>
          <Segments label="Filter markets" options={filterNames} value={filter} onChange={setFilter} />
        </div>

        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b-2 border-azure text-[0.9375rem] text-mist [&>th]:font-medium">
              <th scope="col" className={cell}>Coin</th>
              <th scope="col" className={cn(cell, "text-right")}>Price</th>
              <th scope="col" className={cn(cell, "hidden text-right sm:table-cell")}>24h change</th>
              <th scope="col" className={cn(cell, "hidden w-60 lg:table-cell lg:pl-16")}>Last 24 hours</th>
              <th scope="col" className={cell}><span className="sr-only">Action</span></th>
            </tr>
          </thead>
          <tbody>
            {status ? (
              <tr>
                <td colSpan={5} role="status" className="py-10 text-center text-mist">{status}</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-mist">No coins are {filter.toLowerCase()} right now.</td>
              </tr>
            ) : (
              rows.map((coin) => {
                const trend = coin.change24h < 0 ? "text-flare" : "text-gain";
                return (
                  <tr
                    key={coin.symbol}
                    onClick={(e) => openCoin(e, coin.id)}
                    onAuxClick={(e) => e.button === 1 && openCoin(e, coin.id)}
                    className="cursor-pointer border-b border-line transition-colors hover:bg-panel"
                  >
                    <th scope="row" className={cell}>
                      {/* The real link, for keyboard, screen readers and "open in new tab"; the row's click handler covers the rest of the row. */}
                      <a
                        href={coinHref(coin.id)}
                        onClick={linkClick}
                        className="rounded-lg hover:text-azure focus-visible:outline-2 focus-visible:outline-azure"
                      >
                        <span className="display block text-lg sm:inline-block sm:min-w-22">{coin.symbol}</span>{" "}
                        <span className="font-medium text-mist">{coin.name}</span>
                      </a>
                    </th>
                    <td className={cn(cell, "text-right font-semibold whitespace-nowrap tabular-nums")}>
                      {formatUsd(coin.price)}
                      <span className={cn("block text-[0.9375rem] sm:hidden", trend)}>{formatChange(coin.change24h)}</span>
                    </td>
                    <td className={cn(cell, "hidden text-right font-semibold whitespace-nowrap tabular-nums sm:table-cell", trend)}>
                      {formatChange(coin.change24h)}
                    </td>
                    <td className={cn(cell, "hidden lg:table-cell lg:pl-16", trend)}>
                      <Sparkline values={coin.sparkline24h} />
                    </td>
                    <td className={cn(cell, "text-right")}>
                      <button
                        type="button"
                        aria-label={`Convert ${coin.name}`}
                        onClick={() => onConvert(coin.symbol)}
                        className="min-h-11 rounded-lg border border-azure px-2.5 text-[0.9375rem] font-semibold text-azure transition-colors hover:bg-azure hover:text-ink sm:px-4"
                      >
                        Convert
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        <a
          href="/coins"
          onClick={linkClick}
          className="mt-8 inline-flex min-h-12 items-center justify-center rounded-xl border border-azure px-6 font-bold text-azure transition-colors hover:bg-azure hover:text-ink"
        >
          View all coins
        </a>
      </div>
    </section>
  );
}
