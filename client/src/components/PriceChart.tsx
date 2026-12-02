import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { marketsApi, type ChartData, type ChartRange } from "@/api";
import { coinList, formatChange, formatUsd } from "@/data";
import { cn } from "@/lib/utils";
import { useMarkets } from "@/markets";
import { Segments } from "./Segments";

const rangeLabels = ["24H", "7D", "30D", "1Y"] as const;
type RangeLabel = (typeof rangeLabels)[number];
const rangeOf: Record<RangeLabel, ChartRange> = { "24H": "1d", "7D": "7d", "30D": "30d", "1Y": "1y" };
const rangeWords: Record<ChartRange, string> = { "1d": "past 24 hours", "7d": "past 7 days", "30d": "past 30 days", "1y": "past year" };

const HEIGHT = 280;
const M = { top: 16, right: 16, bottom: 32, left: 64 };
const CLIENT_TTL_MS = 60_000;

// Shared across chart instances so switching back to a range is instant.
const chartCache = new Map<string, { at: number; data: ChartData }>();

/* ---------- scales and ticks ---------- */

function niceStep(rough: number) {
  const pow = 10 ** Math.floor(Math.log10(rough));
  const m = rough / pow;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * pow;
}

/** Decimal places needed to print multiples of `step` exactly (0.25 → 2, 50 → 0). */
function decimalsFor(step: number) {
  const e = Math.floor(Math.log10(step));
  const mantissa = step / 10 ** e;
  return Math.max(0, -e + (Number.isInteger(Math.round(mantissa * 1e6) / 1e6) ? 0 : 1));
}

function priceTicks(min: number, max: number) {
  const step = niceStep((max - min) / 4 || Math.abs(max) / 10 || 1);
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) ticks.push(v);
  const thousands = max >= 10_000;
  const d = decimalsFor(thousands ? step / 1000 : step);
  const fmt = (v: number) =>
    "$" +
    (thousands ? v / 1000 : v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) +
    (thousands ? "K" : "");
  return { ticks, fmt };
}

const HOUR = 3_600_000;

function timeTicks(t0: number, t1: number, range: ChartRange, narrow: boolean) {
  const out: number[] = [];
  const d = new Date(t0);
  if (range === "1y") {
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    d.setMonth(d.getMonth() + 1);
    while (d.getTime() <= t1) {
      out.push(d.getTime());
      d.setMonth(d.getMonth() + (narrow ? 3 : 2));
    }
    return out;
  }
  if (range === "1d") {
    const every = narrow ? 6 : 4;
    d.setMinutes(0, 0, 0);
    d.setHours(Math.ceil((d.getHours() + 1) / every) * every);
    for (let t = d.getTime(); t <= t1; t += every * HOUR) out.push(t);
    return out;
  }
  const days = range === "7d" ? (narrow ? 2 : 1) : narrow ? 10 : 7;
  d.setHours(24, 0, 0, 0);
  while (d.getTime() <= t1) {
    out.push(d.getTime());
    d.setDate(d.getDate() + days);
  }
  return out;
}

function timeLabel(t: number, range: ChartRange) {
  const d = new Date(t);
  if (range === "1d") return d.toLocaleTimeString(undefined, { hour: "numeric" });
  if (range === "1y") return d.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function pointLabel(t: number, range: ChartRange) {
  const d = new Date(t);
  return range === "1y"
    ? d.toLocaleDateString(undefined, { dateStyle: "medium" })
    : d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/* ---------- component ---------- */

type Props = { className?: string } & (
  /** One of our six listed coins, with a picker to switch between them. */
  | { symbol: string; onSymbolChange: (symbol: string) => void; coin?: undefined }
  /** Any coin by CoinGecko id (the coin detail page); no picker. */
  | { coin: { id: string; name: string; price: number }; symbol?: undefined; onSymbolChange?: undefined }
);

export function PriceChart({ symbol, onSymbolChange, coin, className }: Props) {
  const { coins } = useMarkets();
  const [rangeLabel, setRangeLabel] = useState<RangeLabel>("24H");
  const range = rangeOf[rangeLabel];
  const [data, setData] = useState<ChartData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const [width, setWidth] = useState(640);
  const boxRef = useRef<HTMLDivElement>(null);
  const ids = { coin: useId(), summary: useId(), live: useId(), title: useId() };

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  const coinId = coin?.id;
  useEffect(() => {
    const key = coinId ? `id:${coinId}:${range}` : `${symbol}:${range}`;
    const hit = chartCache.get(key);
    if (hit && Date.now() - hit.at < CLIENT_TTL_MS) {
      setData(hit.data);
      setLoading(false);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    (coinId ? marketsApi.coinChart(coinId, range) : marketsApi.chart(symbol!, range))
      .then((res) => {
        if (cancelled) return;
        chartCache.set(key, { at: Date.now(), data: res });
        setData(res);
      })
      .catch((err: Error) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [coinId, symbol, range, reload]);

  useEffect(() => setActive(null), [data]);

  const coinName = coin?.name ?? coinList.find((c) => c.symbol === symbol)?.name ?? symbol;
  const live = coin ?? coins.find((c) => c.symbol === symbol);

  const geo = useMemo(() => {
    const points = data?.points ?? [];
    if (points.length < 2) return null;
    const t0 = points[0][0];
    const t1 = points[points.length - 1][0];
    let min = Infinity;
    let max = -Infinity;
    for (const [, p] of points) {
      min = Math.min(min, p);
      max = Math.max(max, p);
    }
    const pad = (max - min) * 0.08 || max * 0.01;
    const { ticks, fmt } = priceTicks(min - pad, max + pad);
    const yMin = Math.min(ticks[0], min - pad);
    const yMax = Math.max(ticks[ticks.length - 1], max + pad);
    const plotW = width - M.left - M.right;
    const plotH = HEIGHT - M.top - M.bottom;
    const x = (t: number) => M.left + ((t - t0) / (t1 - t0)) * plotW;
    const y = (p: number) => M.top + (1 - (p - yMin) / (yMax - yMin)) * plotH;
    const line = points.map(([t, p], i) => `${i ? "L" : "M"}${x(t).toFixed(1)},${y(p).toFixed(1)}`).join("");
    const area = `${line}L${x(t1).toFixed(1)},${M.top + plotH}L${x(t0).toFixed(1)},${M.top + plotH}Z`;
    const xTicks = timeTicks(t0, t1, data!.range, width < 520).filter((t) => x(t) > M.left + 16 && x(t) < width - M.right - 16);
    return { points, t0, t1, x, y, line, area, ticks, fmt, xTicks, plotW, plotH };
  }, [data, width]);

  const first = geo?.points[0][1];
  const last = geo?.points[geo.points.length - 1][1];
  const change = first && last ? ((last - first) / first) * 100 : null;
  const headline = live?.price ?? last ?? null;

  const nearest = (t: number) => {
    const pts = geo!.points;
    let lo = 0;
    let hi = pts.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid][0] < t) lo = mid;
      else hi = mid;
    }
    return t - pts[lo][0] < pts[hi][0] - t ? lo : hi;
  };

  const onPointer = (e: PointerEvent<SVGRectElement>) => {
    if (!geo) return;
    const rect = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * width;
    const t = geo.t0 + ((px - M.left) / geo.plotW) * (geo.t1 - geo.t0);
    setActive(nearest(Math.min(geo.t1, Math.max(geo.t0, t))));
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!geo) return;
    const lastIndex = geo.points.length - 1;
    const jump = e.shiftKey ? Math.max(1, Math.round(lastIndex / 10)) : 1;
    const current = active ?? lastIndex;
    const next =
      e.key === "ArrowLeft" ? current - jump : e.key === "ArrowRight" ? current + jump : e.key === "Home" ? 0 : e.key === "End" ? lastIndex : null;
    if (next === null) return;
    e.preventDefault();
    setActive(Math.min(lastIndex, Math.max(0, next)));
  };

  const activePoint = geo && active !== null ? geo.points[active] : null;
  const tableRows = useMemo(() => {
    if (!geo) return [];
    const step = Math.max(1, Math.ceil(geo.points.length / 30));
    return geo.points.filter((_, i) => i % step === 0 || i === geo.points.length - 1);
  }, [geo]);

  return (
    <section aria-labelledby={ids.title} className={cn("rounded-2xl border border-line bg-panel p-5 lg:p-6", className)}>
      {/* Filters: one row above the chart. */}
      <div className="flex flex-wrap items-center gap-3">
        {onSymbolChange && (
          <>
            <label htmlFor={ids.coin} className="sr-only">Coin</label>
            <select
              id={ids.coin}
              value={symbol}
              onChange={(e) => onSymbolChange(e.target.value)}
              className="h-11 rounded-lg border border-line bg-ink px-3 font-bold"
            >
              {coinList.map((c) => (
                <option key={c.symbol} value={c.symbol}>
                  {c.symbol} · {c.name}
                </option>
              ))}
            </select>
          </>
        )}
        <Segments label="Time range" options={rangeLabels} value={rangeLabel} onChange={setRangeLabel} />
      </div>

      {/* Headline: the current price and the change across the chosen range. */}
      <div className="mt-5">
        <h2 id={ids.title} className="text-mist">
          {coinName} price <span className="sr-only">chart</span>
        </h2>
        <p className="display mt-1 text-4xl tabular-nums">{headline !== null ? formatUsd(headline) : "—"}</p>
        {change !== null && (
          <p className={cn("mt-1 font-semibold tabular-nums", change < 0 ? "text-flare" : "text-gain")}>
            {formatChange(change)} <span className="font-normal text-mist">{rangeWords[range]}</span>
          </p>
        )}
      </div>

      <div ref={boxRef} className="relative mt-4">
        {error && !geo ? (
          <div role="alert" className="grid place-items-center gap-3 rounded-xl border border-line text-center text-mist" style={{ height: HEIGHT }}>
            <div>
              <p>{error}</p>
              <button type="button" onClick={() => setReload((n) => n + 1)} className="mt-3 min-h-11 rounded-lg border border-line px-4 font-semibold text-white hover:bg-line">
                Try again
              </button>
            </div>
          </div>
        ) : !geo ? (
          <p role="status" className="grid place-items-center rounded-xl border border-line text-mist" style={{ height: HEIGHT }}>
            Loading chart…
          </p>
        ) : (
          <div
            tabIndex={0}
            role="group"
            aria-roledescription="interactive chart"
            aria-label={`${coinName} price, ${rangeWords[range]}. Use the left and right arrow keys to read prices.`}
            aria-describedby={ids.summary}
            onKeyDown={onKey}
            onBlur={() => setActive(null)}
            className={cn("rounded-lg transition-opacity", loading && "opacity-50")}
          >
            <p id={ids.summary} className="sr-only">
              From {formatUsd(first!)} to {formatUsd(last!)}, {formatChange(change!)}.
            </p>
            <svg viewBox={`0 0 ${width} ${HEIGHT}`} width="100%" height={HEIGHT} className="block touch-pan-y select-none" aria-hidden="true">
              {/* Recessive grid and axis labels */}
              {geo.ticks.map((v) => (
                <g key={v}>
                  <line x1={M.left} x2={width - M.right} y1={geo.y(v)} y2={geo.y(v)} className="stroke-line" strokeWidth={1} />
                  <text x={M.left - 10} y={geo.y(v)} dy="0.32em" textAnchor="end" className="fill-mist text-xs tabular-nums">
                    {geo.fmt(v)}
                  </text>
                </g>
              ))}
              {geo.xTicks.map((t) => (
                <text key={t} x={geo.x(t)} y={HEIGHT - 10} textAnchor="middle" className="fill-mist text-xs">
                  {timeLabel(t, range)}
                </text>
              ))}

              {/* The series: a 10% wash under a 2px line */}
              <path d={geo.area} className="fill-azure" fillOpacity={0.1} />
              <path d={geo.line} fill="none" className="stroke-azure" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

              {/* Latest price marker, ringed in the surface colour */}
              <circle cx={geo.x(geo.t1)} cy={geo.y(last!)} r={4} className="fill-azure stroke-panel" strokeWidth={2} />

              {activePoint && (
                <g>
                  <line
                    x1={geo.x(activePoint[0])}
                    x2={geo.x(activePoint[0])}
                    y1={M.top}
                    y2={M.top + geo.plotH}
                    className="stroke-mist"
                    strokeOpacity={0.6}
                    strokeWidth={1}
                  />
                  <circle cx={geo.x(activePoint[0])} cy={geo.y(activePoint[1])} r={5} className="fill-azure stroke-panel" strokeWidth={2} />
                </g>
              )}

              {/* Hit area: the whole plot, so readers aim at a time, not at a 2px line */}
              <rect
                x={M.left}
                y={M.top}
                width={geo.plotW}
                height={geo.plotH}
                fill="transparent"
                onPointerMove={onPointer}
                onPointerDown={onPointer}
                onPointerLeave={() => setActive(null)}
              />
            </svg>

            {activePoint && (
              <div
                className="pointer-events-none absolute top-2 rounded-lg border border-line bg-ink/95 px-3 py-2 shadow-lg"
                style={{
                  left: Math.min(Math.max(geo.x(activePoint[0]) / width, 0), 1) * 100 + "%",
                  transform: `translateX(${geo.x(activePoint[0]) > width / 2 ? "calc(-100% - 12px)" : "12px"})`,
                }}
              >
                <p className="font-bold whitespace-nowrap tabular-nums">{formatUsd(activePoint[1])}</p>
                <p className="text-sm whitespace-nowrap text-mist">{pointLabel(activePoint[0], range)}</p>
              </div>
            )}
          </div>
        )}
        {/* Announces the price under the keyboard cursor */}
        <p id={ids.live} className="sr-only" aria-live="polite">
          {activePoint ? `${formatUsd(activePoint[1])}, ${pointLabel(activePoint[0], range)}` : ""}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-mist">
        <span>
          Prices in US dollars. Data from{" "}
          <a href="https://www.coingecko.com" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">
            CoinGecko
          </a>
          {data?.stale && " (refresh delayed)"}.
        </span>
        {error && geo && (
          <button type="button" onClick={() => setReload((n) => n + 1)} className="underline underline-offset-2 hover:text-white">
            Couldn’t refresh. Try again
          </button>
        )}
      </div>

      {geo && (
        <details className="mt-3 text-sm">
          <summary className="min-h-11 content-center font-semibold text-mist hover:text-white">Show chart data as a table</summary>
          <div className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-line">
            <table className="w-full text-left">
              <caption className="sr-only">{coinName} price, {rangeWords[range]}</caption>
              <thead className="sticky top-0 bg-panel text-mist">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Time</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Price</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map(([t, p]) => (
                  <tr key={t} className="border-t border-line">
                    <td className="px-3 py-1.5">{pointLabel(t, range)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{formatUsd(p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}
