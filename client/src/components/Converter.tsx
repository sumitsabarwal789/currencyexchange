import { useState, type RefObject } from "react";
import { GlowingEffect } from "@/components/ui/glowing-effect";
import { assets, CASH, formatAmount, getStartedHref, usdPrice } from "@/data";
import type { Pair } from "@/types";

interface Props {
  pair: Pair;
  onPairChange: (pair: Pair) => void;
  amountRef: RefObject<HTMLInputElement>;
  /** The landing page's sign-up prompt under the result. Off on the dashboard. */
  showGetStarted?: boolean;
}

const fieldClass = "rounded-xl border border-line bg-ink px-4 py-3";
const rowClass = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3";
const valueClass = "min-h-11 w-full min-w-0 py-1.5 text-xl leading-8 font-semibold tabular-nums sm:text-2xl sm:leading-8";
const selectClass = "h-11 rounded-lg border border-line bg-panel px-2 font-bold";

function actionLabel({ from, to }: Pair) {
  if (from === CASH) return `Get started with ${to}`;
  if (to === CASH) return `Get started with ${from}`;
  return `Get started with ${from} to ${to}`;
}

export function Converter({ pair, onPairChange, amountRef, showGetStarted = true }: Props) {
  const [amount, setAmount] = useState("1000");
  const { from, to } = pair;
  const rate = usdPrice(from) / usdPrice(to);
  const result = (Number(amount) || 0) * rate;

  const flip = () => onPairChange({ from: to, to: from });

  // Choosing the asset already on the other side flips the pair.
  const changeFrom = (next: string) => (next === to ? flip() : onPairChange({ from: next, to }));
  const changeTo = (next: string) => (next === from ? flip() : onPairChange({ from, to: next }));

  const options = assets.map((symbol) => <option key={symbol}>{symbol}</option>);

  return (
    <div
      id="convert"
      role="group"
      aria-labelledby="convert-title"
      className="relative self-start rounded-2xl border border-line bg-panel p-5 lg:p-6"
    >
      <GlowingEffect disabled={false} spread={50} proximity={80} inactiveZone={0.2} borderWidth={2} />

      <div className="relative">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 id="convert-title" className="display text-2xl">Convert</h2>
          <span className="text-[0.9375rem] text-mist">Sample rates</span>
        </div>

        <div className={fieldClass}>
          <label htmlFor="amount" className="text-[0.9375rem] text-mist">You pay</label>
          <div className={rowClass}>
            <input
              id="amount"
              ref={amountRef}
              inputMode="decimal"
              autoComplete="off"
              maxLength={12}
              placeholder="0"
              value={amount}
              onChange={(event) => {
                if (/^\d*\.?\d*$/.test(event.target.value)) setAmount(event.target.value);
              }}
              className={`${valueClass} border-b-2 border-mist/60`}
            />
            <select
              aria-label="Currency you pay"
              value={from}
              onChange={(event) => changeFrom(event.target.value)}
              className={selectClass}
            >
              {options}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={flip}
          className="mx-auto my-1 flex min-h-11 items-center gap-2 rounded-lg px-4 font-semibold hover:bg-line"
        >
          <svg viewBox="0 0 20 20" className="size-5 fill-none stroke-azure stroke-2" aria-hidden="true">
            <path d="M6 3v13M2.5 12.5 6 16l3.5-3.5M14 17V4M10.5 7.5 14 4l3.5 3.5" />
          </svg>
          Switch
        </button>

        <div className={fieldClass}>
          <label htmlFor="receive" className="text-[0.9375rem] text-mist">You get about</label>
          <div className={rowClass}>
            <output id="receive" htmlFor="amount" className={`${valueClass} block wrap-anywhere`}>
              {formatAmount(result, to)}
            </output>
            <select
              aria-label="Currency you get"
              value={to}
              onChange={(event) => changeTo(event.target.value)}
              className={selectClass}
            >
              {options}
            </select>
          </div>
        </div>

        <p className="my-4 text-[0.9375rem] wrap-anywhere text-mist">
          1 {from} = {formatAmount(rate, to)} {to}, before fees
        </p>
        {showGetStarted && (
          <a
            href={getStartedHref}
            className="flex min-h-12 items-center justify-center rounded-xl bg-azure px-4 py-2 text-center font-bold text-ink transition-colors hover:bg-white"
          >
            {actionLabel(pair)}
          </a>
        )}
      </div>
    </div>
  );
}
