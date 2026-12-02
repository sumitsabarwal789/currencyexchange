import { useEffect, useId, useMemo, useState, type MouseEvent } from "react";
import { ApiError, marketsApi, type AllCoinsResponse, type ListedCoin } from "@/api";
import { formatChange, formatUsd, formatUsdCompact } from "@/data";
import { cn } from "@/lib/utils";
import { linkClick, navigate } from "@/router";
import { Sparkline } from "./Markets";
import { Segments } from "./Segments";
import { SiteHeader } from "./SiteHeader";

const REFRESH_MS = 2 * 60_000;

const filterNames = ["All", "Rising", "Falling"] as const;
type Filter = (typeof filterNames)[number];
const filters: Record<Filter, (c: ListedCoin) => boolean> = {
  All: () => true,
  Rising: (c) => (c.change24h ?? 0) > 0,
  Falling: (c) => (c.change24h ?? 0) < 0,
};

type SortKey = "rank" | "price" | "change24h" | "change7d" | "marketCap" | "volume24h";
type Sort = { key: SortKey; dir: "asc" | "desc" };

const cell = "px-2 py-3 first:pl-0 last:pr-0 sm:px-3";
const trendClass = (v: number | null) => (v === null ? "text-mist" : v < 0 ? "text-flare" : "text-gain");
const change = (v: number | null) => (v === null ? "—" : formatChange(v));
const compact = (v: number | null) => (v === null ? "—" : formatUsdCompact(v));

const coinHref = (id: string) => `/coins/${encodeURIComponent(id)}`;

/** A click anywhere on a row opens that coin; Ctrl/Cmd-click or middle-click opens it in a new tab. */
function openCoin(event: MouseEvent<HTMLTableRowElement>, id: string) {
  // The coin link handles its own clicks; don't navigate twice.
  if ((event.target as HTMLElement).closest("a")) return;
  // Leave text selection alone, so people can still copy a price.
  if (window.getSelection()?.toString()) return;
  if (event.metaKey || event.ctrlKey || event.button === 1) window.open(coinHref(id), "_blank", "noopener");
  else navigate(coinHref(id));
}

function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
  className,
}: {
  label: string;
  sortKey: SortKey;
  sort: Sort;
  onSort: (key: SortKey) => void;
  className?: string;
}) {
  const active = sort.key === sortKey;
  return (
    <th scope="col" aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined} className={cn(cell, className)}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={cn("inline-flex min-h-11 items-center gap-1 font-medium hover:text-white", active && "text-white")}
      >
        {label}
        <span aria-hidden="true" className={cn("w-3 text-xs", !active && "opacity-0")}>
          {sort.dir === "asc" ? "▲" : "▼"}
        </span>
      </button>
    </th>
  );
}

export function AllCoins() {
  const [data, setData] = useState<AllCoinsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [sort, setSort] = useState<Sort>({ key: "rank", dir: "asc" });
  const [reload, setReload] = useState(0);
  const searchId = useId();

  useEffect(() => {
    const previous = document.title;
    document.title = "All coins · Velox";
    return () => {
      document.title = previous;
    };
  }, []);

  useEffect(() => {
    const load = () =>
      marketsApi
        .all()
        .then((next) => {
          setData(next);
          setError(null);
        })
        .catch((err) => setError(err instanceof ApiError ? err.message : "Couldn’t load coins."));
    load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);

  const onSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "rank" ? "asc" : "desc" }));

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (data?.coins ?? []).filter(
      (c) => filters[filter](c) && (!q || c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q))
    );
    const sign = sort.dir === "asc" ? 1 : -1;
    // Missing values always sort last, whichever direction.
    return list.sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av === null) return 1;
      if (bv === null) return -1;
      return (av - bv) * sign;
    });
  }, [data, query, filter, sort]);

  const updated = data
    ? new Date(data.fetchedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : null;

  return (
    <>
      <a className="fixed top-3 left-3 z-50 -translate-y-24 rounded-lg bg-white px-4 py-3 text-ink focus:translate-y-0" href="#main">
        Skip to content
      </a>
      <SiteHeader />

      <main id="main" tabIndex={-1} className="wrap py-10 outline-none lg:py-14">
        <h1 className="section-title">All coins</h1>
        <p className="mt-3 max-w-2xl text-mist">
          The top 100 cryptocurrencies by market value. Live prices in US dollars from{" "}
          <a href="https://www.coingecko.com" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">
            CoinGecko
          </a>
          {updated && (
            <>
              , updated {updated}
              {data?.stale && " (refresh delayed)"}
            </>
          )}
          .
        </p>

        {/* Filters: one row above the table */}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <label htmlFor={searchId} className="sr-only">Search coins</label>
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or symbol"
            className="min-h-11 w-full rounded-xl border border-line bg-panel px-4 sm:w-72"
          />
          <Segments label="Filter by 24-hour change" options={filterNames} value={filter} onChange={setFilter} />
        </div>

        {error && !data ? (
          <div role="alert" className="mt-8 rounded-2xl border border-line p-8 text-center text-mist">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setReload((n) => n + 1)}
              className="mt-4 min-h-11 rounded-lg border border-line px-4 font-semibold text-white hover:bg-line"
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">Top 100 coins by market value, sortable by column</caption>
              <thead>
                <tr className="border-b-2 border-azure text-[0.9375rem] text-mist">
                  <SortHeader label="#" sortKey="rank" sort={sort} onSort={onSort} className="w-12" />
                  <th scope="col" className={cn(cell, "font-medium")}>Coin</th>
                  <SortHeader label="Price" sortKey="price" sort={sort} onSort={onSort} className="text-right [&>button]:justify-end" />
                  <SortHeader label="24h" sortKey="change24h" sort={sort} onSort={onSort} className="hidden text-right sm:table-cell" />
                  <SortHeader label="7d" sortKey="change7d" sort={sort} onSort={onSort} className="hidden text-right md:table-cell" />
                  <SortHeader label="Market cap" sortKey="marketCap" sort={sort} onSort={onSort} className="hidden text-right lg:table-cell" />
                  <SortHeader label="Volume (24h)" sortKey="volume24h" sort={sort} onSort={onSort} className="hidden text-right xl:table-cell" />
                  <th scope="col" className={cn(cell, "hidden font-medium lg:table-cell lg:pl-8")}>Last 7 days</th>
                </tr>
              </thead>
              <tbody>
                {!data ? (
                  <tr>
                    <td colSpan={8} role="status" className="py-12 text-center text-mist">Loading coins…</td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-mist">
                      No coins match{query ? ` “${query}”` : ""}{filter !== "All" ? ` among ${filter.toLowerCase()} coins` : ""}.
                    </td>
                  </tr>
                ) : (
                  rows.map((c) => (
                    <tr
                      key={c.id}
                      onClick={(e) => openCoin(e, c.id)}
                      onAuxClick={(e) => e.button === 1 && openCoin(e, c.id)}
                      className="cursor-pointer border-b border-line transition-colors hover:bg-panel"
                    >
                      <td className={cn(cell, "text-mist tabular-nums")}>{c.rank ?? "—"}</td>
                      <th scope="row" className={cn(cell, "font-normal")}>
                        {/* The real link, for keyboard, screen readers and "open in new tab"; the row's click handler covers the rest of the row. */}
                        <a href={coinHref(c.id)} onClick={linkClick} className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-azure">
                          <img src={c.image} alt="" width={28} height={28} loading="lazy" className="size-7 shrink-0 rounded-full bg-line" />
                          <span className="min-w-0">
                            <span className="block font-bold">{c.symbol}</span>
                            <span className="block truncate text-sm text-mist sm:max-w-56">{c.name}</span>
                          </span>
                        </a>
                      </th>
                      <td className={cn(cell, "text-right font-semibold whitespace-nowrap tabular-nums")}>
                        {formatUsd(c.price)}
                        <span className={cn("block text-sm sm:hidden", trendClass(c.change24h))}>{change(c.change24h)}</span>
                      </td>
                      <td className={cn(cell, "hidden text-right font-semibold whitespace-nowrap tabular-nums sm:table-cell", trendClass(c.change24h))}>
                        {change(c.change24h)}
                      </td>
                      <td className={cn(cell, "hidden text-right font-semibold whitespace-nowrap tabular-nums md:table-cell", trendClass(c.change7d))}>
                        {change(c.change7d)}
                      </td>
                      <td className={cn(cell, "hidden text-right whitespace-nowrap tabular-nums lg:table-cell")}>{compact(c.marketCap)}</td>
                      <td className={cn(cell, "hidden text-right whitespace-nowrap tabular-nums xl:table-cell")}>{compact(c.volume24h)}</td>
                      <td className={cn(cell, "hidden lg:table-cell lg:pl-8", trendClass(c.change7d))}>
                        <Sparkline values={c.sparkline7d} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        {data && (
          <p className="mt-4 text-sm text-mist" aria-live="polite">
            Showing {rows.length} of {data.coins.length} coins.
          </p>
        )}
      </main>

      <footer className="border-t border-line py-8">
        <p className="wrap text-[0.9375rem] text-mist">
          Crypto prices can change quickly, and you could lose all the money you put in. Nothing here is financial advice. ©{" "}
          {new Date().getFullYear()} Velox
        </p>
      </footer>
    </>
  );
}
