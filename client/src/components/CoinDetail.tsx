import { useEffect, useState, type ReactNode } from "react";
import { ApiError, marketsApi, type CoinDetail as Coin } from "@/api";
import { formatChange, formatUsd, formatUsdCompact } from "@/data";
import { cn } from "@/lib/utils";
import { linkClick } from "@/router";
import { PriceChart } from "./PriceChart";
import { SiteHeader } from "./SiteHeader";
import { TradePanel } from "./TradePanel";

const REFRESH_MS = 2 * 60_000;

const trendClass = (v: number | null) => (v === null ? "text-mist" : v < 0 ? "text-flare" : "text-gain");
const change = (v: number | null) => (v === null ? "—" : formatChange(v));
const usd = (v: number | null) => (v === null ? "—" : formatUsd(v));
const compact = (v: number | null) => (v === null ? "—" : formatUsdCompact(v));
const supply = (v: number | null, symbol: string) =>
  v === null ? "—" : `${v.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 })} ${symbol}`;
const date = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : null;

function Stat({ label, children, note }: { label: string; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="border-b border-line py-3">
      <dt className="text-sm text-mist">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums">
        {children}
        {note && <span className="block text-sm font-normal text-mist">{note}</span>}
      </dd>
    </div>
  );
}

function BackLink() {
  return (
    <a href="/coins" onClick={linkClick} className="inline-flex min-h-11 items-center gap-1 font-semibold text-mist hover:text-white">
      <span aria-hidden="true">←</span> All coins
    </a>
  );
}

/** /coins/:id — one coin's price, chart and market details. */
export function CoinDetail({ id }: { id: string }) {
  const [coin, setCoin] = useState<Coin | null>(null);
  const [error, setError] = useState<{ message: string; notFound: boolean } | null>(null);
  const [reload, setReload] = useState(0);
  const [showFullAbout, setShowFullAbout] = useState(false);

  // A different coin: start from a blank page rather than showing the last one's numbers.
  useEffect(() => {
    setCoin(null);
    setError(null);
    setShowFullAbout(false);
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      marketsApi
        .coin(id)
        .then((next) => {
          if (cancelled) return;
          setCoin(next);
          setError(null);
        })
        .catch((err) => {
          if (cancelled) return;
          setError({
            message: err instanceof ApiError ? err.message : "Couldn’t load this coin.",
            notFound: err instanceof ApiError && err.status === 404,
          });
        });
    load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [id, reload]);

  useEffect(() => {
    const previous = document.title;
    document.title = coin ? `${coin.name} (${coin.symbol}) price · Velox` : "Coin · Velox";
    return () => {
      document.title = previous;
    };
  }, [coin]);

  const paragraphs = coin?.description.split(/\n\s*\n/).filter(Boolean) ?? [];
  const about = showFullAbout ? paragraphs : paragraphs.slice(0, 2);
  const updated = coin ? new Date(coin.fetchedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : null;

  return (
    <>
      <a className="fixed top-3 left-3 z-50 -translate-y-24 rounded-lg bg-white px-4 py-3 text-ink focus:translate-y-0" href="#main">
        Skip to content
      </a>
      <SiteHeader />

      <main id="main" tabIndex={-1} className="wrap py-8 outline-none lg:py-12">
        <BackLink />

        {!coin ? (
          error ? (
            <div role="alert" className="mt-6 rounded-2xl border border-line p-8 text-center text-mist">
              <p>{error.notFound ? "We couldn’t find that coin. It may have been delisted, or the link is wrong." : error.message}</p>
              {error.notFound ? (
                <a href="/coins" onClick={linkClick} className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-semibold text-white hover:bg-line">
                  Browse all coins
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setReload((n) => n + 1)}
                  className="mt-4 min-h-11 rounded-lg border border-line px-4 font-semibold text-white hover:bg-line"
                >
                  Try again
                </button>
              )}
            </div>
          ) : (
            <p role="status" className="mt-6 rounded-2xl border border-line p-12 text-center text-mist">
              Loading coin…
            </p>
          )
        ) : (
          <>
            {/* Heading: identity, price and 24h change */}
            <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
              <div className="flex items-center gap-4">
                {coin.image && <img src={coin.image} alt="" width={56} height={56} className="size-14 shrink-0 rounded-full bg-line" />}
                <div>
                  <h1 className="section-title">
                    {coin.name} <span className="text-mist">{coin.symbol}</span>
                  </h1>
                  {coin.rank !== null && <p className="mt-1 text-mist">Rank #{coin.rank} by market value</p>}
                </div>
              </div>
              <div className="text-right">
                <p className="display text-4xl tabular-nums">{formatUsd(coin.price)}</p>
                <p className={cn("mt-1 font-semibold tabular-nums", trendClass(coin.change24h))}>
                  {change(coin.change24h)} <span className="font-normal text-mist">24h</span>
                </p>
              </div>
            </div>
            <p className="mt-3 text-sm text-mist">
              Updated {updated}
              {coin.stale && " (refresh delayed)"}.
              {coin.partial && " Our price source is busy, so some details are missing for now. They’ll fill in within a couple of minutes."}
            </p>

            <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <PriceChart key={coin.id} coin={{ id: coin.id, name: coin.name, price: coin.price }} />

              <div className="grid content-start gap-8">
                <TradePanel
                  coin={{ id: coin.id, symbol: coin.symbol, name: coin.name, price: coin.price }}
                  onRefreshPrice={() => setReload((n) => n + 1)}
                />
                {/* Market details */}
                <section aria-labelledby="coin-stats">
                  <h2 id="coin-stats" className="text-xl font-bold">Market details</h2>
                  <dl className="mt-2">
                    <Stat label="Market cap">{compact(coin.marketCap)}</Stat>
                    <Stat label="Fully diluted value">{compact(coin.fullyDilutedValuation)}</Stat>
                    <Stat label="Volume (24h)">{compact(coin.volume24h)}</Stat>
                    <Stat label="24h range">
                      {usd(coin.low24h)} – {usd(coin.high24h)}
                    </Stat>
                    <Stat label="Circulating supply">{supply(coin.circulatingSupply, coin.symbol)}</Stat>
                    <Stat label="Total supply">{supply(coin.totalSupply, coin.symbol)}</Stat>
                    <Stat label="Max supply">{coin.maxSupply === null && !coin.partial ? "No limit" : supply(coin.maxSupply, coin.symbol)}</Stat>
                    <Stat
                      label="All-time high"
                      note={coin.athChange !== null && <><span className={trendClass(coin.athChange)}>{formatChange(coin.athChange)}</span> from high{date(coin.athDate) && ` · ${date(coin.athDate)}`}</>}
                    >
                      {usd(coin.ath)}
                    </Stat>
                    <Stat
                      label="All-time low"
                      note={coin.atlChange !== null && <><span className={trendClass(coin.atlChange)}>{formatChange(coin.atlChange)}</span> from low{date(coin.atlDate) && ` · ${date(coin.atlDate)}`}</>}
                    >
                      {usd(coin.atl)}
                    </Stat>
                  </dl>
                </section>
              </div>
            </div>

            {/* Price change over standard periods */}
            <section aria-labelledby="coin-performance" className="mt-10">
              <h2 id="coin-performance" className="text-xl font-bold">Price change</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {([
                  ["24 hours", coin.change24h],
                  ["7 days", coin.change7d],
                  ["30 days", coin.change30d],
                  ["1 year", coin.change1y],
                ] as const).map(([label, v]) => (
                  <div key={label} className="rounded-xl border border-line bg-panel p-4">
                    <dt className="text-sm text-mist">{label}</dt>
                    <dd className={cn("mt-1 text-lg font-semibold tabular-nums", trendClass(v))}>{change(v)}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {(paragraphs.length > 0 || coin.links.homepage || coin.links.explorer || coin.links.whitepaper || coin.categories.length > 0) && (
              <section aria-labelledby="coin-about" className="mt-10 max-w-3xl">
                <h2 id="coin-about" className="text-xl font-bold">About {coin.name}</h2>
                {about.map((p, i) => (
                  <p key={i} className="mt-3 whitespace-pre-line text-mist">{p}</p>
                ))}
                {paragraphs.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setShowFullAbout((v) => !v)}
                    aria-expanded={showFullAbout}
                    className="mt-2 min-h-11 font-semibold underline underline-offset-2 hover:text-white"
                  >
                    {showFullAbout ? "Show less" : "Read more"}
                  </button>
                )}

                {coin.categories.length > 0 && (
                  <ul aria-label="Categories" className="mt-4 flex flex-wrap gap-2">
                    {coin.categories.slice(0, 8).map((c) => (
                      <li key={c} className="rounded-full border border-line px-3 py-1 text-sm text-mist">{c}</li>
                    ))}
                  </ul>
                )}

                <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
                  {coin.links.homepage && <ExternalLink href={coin.links.homepage}>Website</ExternalLink>}
                  {coin.links.explorer && <ExternalLink href={coin.links.explorer}>Blockchain explorer</ExternalLink>}
                  {coin.links.whitepaper && <ExternalLink href={coin.links.whitepaper}>Whitepaper</ExternalLink>}
                </ul>
                {date(coin.genesisDate) && <p className="mt-3 text-sm text-mist">Launched {date(coin.genesisDate)}.</p>}
              </section>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-line py-8">
        <p className="wrap text-[0.9375rem] text-mist">
          Data from{" "}
          <a href="https://www.coingecko.com" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">
            CoinGecko
          </a>
          . Crypto prices can change quickly, and you could lose all the money you put in. Nothing here is financial advice. ©{" "}
          {new Date().getFullYear()} Velox
        </p>
      </footer>
    </>
  );
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <a href={href} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2 hover:text-white">
        {children}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </li>
  );
}
