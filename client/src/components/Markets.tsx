import { useState } from "react";
import { coins, formatChange, formatUsd } from "@/data";
import { cn } from "@/lib/utils";
import type { Coin } from "@/types";
import { Segments } from "./Segments";

const filterNames = ["All", "Rising", "Falling"] as const;
type Filter = (typeof filterNames)[number];

const filters: Record<Filter, (coin: Coin) => boolean> = {
  All: () => true,
  Rising: (coin) => coin.change > 0,
  Falling: (coin) => coin.change < 0,
};

const cell = "px-1.5 py-3.5 first:pl-0 last:pr-0 sm:px-4";

export function Sparkline({ coin }: { coin: Coin }) {
  const last = coin.wiggle.length - 1;
  const values = coin.wiggle.map((offset, i) => offset + (coin.change * i) / last);
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values.map((v, i) => `${(i / last) * 156 + 2},${38 - ((v - min) / range) * 34}`);

  return (
    <svg viewBox="0 0 160 42" className="w-40 fill-none stroke-current stroke-[2.5]" aria-hidden="true">
      <polyline points={points.join(" ")} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Markets({ onConvert }: { onConvert: (symbol: string) => void }) {
  const [filter, setFilter] = useState<Filter>("All");

  return (
    <section id="markets" aria-labelledby="markets-title" className="py-16 lg:py-24">
      <div className="wrap">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 id="markets-title" className="section-title">See what’s moving</h2>
            <p className="mt-3 text-mist">Sample prices in US dollars, with sample 24-hour changes.</p>
          </div>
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
            {coins.filter(filters[filter]).map((coin) => {
              const trend = coin.change < 0 ? "text-flare" : "text-gain";
              return (
                <tr key={coin.symbol} className="border-b border-line transition-colors hover:bg-panel">
                  <th scope="row" className={cell}>
                    <span className="display block text-lg sm:inline-block sm:min-w-22">{coin.symbol}</span>{" "}
                    <span className="font-medium text-mist">{coin.name}</span>
                  </th>
                  <td className={cn(cell, "text-right font-semibold whitespace-nowrap tabular-nums")}>
                    {formatUsd(coin.price)}
                    <span className={cn("block text-[0.9375rem] sm:hidden", trend)}>{formatChange(coin.change)}</span>
                  </td>
                  <td className={cn(cell, "hidden text-right font-semibold whitespace-nowrap tabular-nums sm:table-cell", trend)}>
                    {formatChange(coin.change)}
                  </td>
                  <td className={cn(cell, "hidden lg:table-cell lg:pl-16", trend)}>
                    <Sparkline coin={coin} />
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
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
