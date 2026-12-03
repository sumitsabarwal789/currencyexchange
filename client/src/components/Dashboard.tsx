import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/auth";
import { CASH, formatChange, formatUsd } from "@/data";
import { cn } from "@/lib/utils";
import { useUpdatedLabel } from "@/markets";
import { linkClick, navigate } from "@/router";
import type { Pair } from "@/types";
import { Converter } from "./Converter";
import { Logo } from "./Logo";
import { Sparkline, useMarketRows } from "./Markets";
import { PersonalDetails } from "./PersonalDetails";
import { Portfolio } from "./Portfolio";
import { PriceChart } from "./PriceChart";
import { Wallet } from "./Wallet";

const card = "rounded-2xl border border-line bg-panel p-5 lg:p-6";
const cell = "px-2 py-3 first:pl-0 last:pr-0";

function Detail({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="border-b border-line py-3 last:border-b-0 last:pb-0">
      <dt className="text-sm text-mist">{term}</dt>
      <dd className="mt-0.5 font-semibold">{children}</dd>
    </div>
  );
}

export function Dashboard() {
  const { user, loading, openAccount, requestSignOut } = useAuth();
  const [pair, setPair] = useState<Pair>({ from: CASH, to: "BTC" });
  const amountRef = useRef<HTMLInputElement>(null);
  const [chartSymbol, setChartSymbol] = useState("BTC");
  const [walletVersion, setWalletVersion] = useState(0);
  const { rows, status } = useMarketRows();
  const updated = useUpdatedLabel();

  useEffect(() => {
    const previous = document.title;
    document.title = "Dashboard · Velox";
    return () => {
      document.title = previous;
    };
  }, []);

  // Opened without being logged in (e.g. a bookmark): send them to the log-in form.
  useEffect(() => {
    if (loading || user) return;
    navigate("/", { replace: true });
    setTimeout(() => openAccount("signin"));
  }, [loading, user, openAccount]);

  if (loading || !user) {
    return (
      <p role="status" className="grid min-h-dvh place-items-center text-mist">
        Loading your dashboard…
      </p>
    );
  }

  const convert = (symbol: string) => {
    setPair({ from: CASH, to: symbol });
    document.getElementById("convert")?.scrollIntoView({ block: "center" });
    amountRef.current?.focus({ preventScroll: true });
  };

  const showChart = (symbol: string) => {
    setChartSymbol(symbol);
    document.getElementById("price-chart")?.scrollIntoView({ block: "start" });
  };

  const memberSince = new Date(user.createdAt).toLocaleDateString(undefined, { dateStyle: "long" });

  return (
    <>
      <a className="fixed top-3 left-3 z-50 -translate-y-24 rounded-lg bg-white px-4 py-3 text-ink focus:translate-y-0" href="#main">
        Skip to content
      </a>

      <header className="border-b border-line bg-panel/60">
        <div className="wrap flex min-h-18 items-center justify-between gap-4 py-3">
          <Logo href="/" label="Velox home" />
          <div className="flex min-w-0 items-center gap-3">
            <a href="/" onClick={linkClick} className="min-h-11 content-center rounded-lg px-3 font-semibold text-mist hover:text-white">
              Home
            </a>
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-azure text-lg font-bold text-ink uppercase"
            >
              {user.email[0]}
            </span>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="wrap py-10 outline-none lg:py-14">
        <h1 className="section-title">Welcome back{user.fullName && `, ${user.fullName.split(/\s+/)[0]}`}</h1>
        <p className="mt-2 text-lg break-all text-mist">Logged in as {user.email}</p>

        <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="grid gap-6">
            <Portfolio refreshKey={walletVersion} />
            <Wallet onChange={() => setWalletVersion((n) => n + 1)} />
            <div id="price-chart" className="scroll-mt-6">
              <PriceChart symbol={chartSymbol} onSymbolChange={setChartSymbol} />
            </div>
            <Converter pair={pair} onPairChange={setPair} amountRef={amountRef} showGetStarted={false} />

            <section aria-labelledby="watch-title" className={card}>
              <div className="mb-2 flex items-baseline justify-between gap-4">
                <h2 id="watch-title" className="display text-2xl">Markets</h2>
                <span className="text-right text-[0.9375rem] text-mist">{updated}</span>
              </div>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-line text-sm text-mist [&>th]:font-medium">
                    <th scope="col" className={cell}>Coin</th>
                    <th scope="col" className={cn(cell, "text-right")}>Price</th>
                    <th scope="col" className={cn(cell, "hidden text-right sm:table-cell")}>24h</th>
                    <th scope="col" className={cn(cell, "hidden xl:table-cell")}>Last 24 hours</th>
                    <th scope="col" className={cell}><span className="sr-only">Action</span></th>
                  </tr>
                </thead>
                <tbody>
                  {status && (
                    <tr>
                      <td colSpan={5} role="status" className="py-8 text-center text-mist">{status}</td>
                    </tr>
                  )}
                  {rows.map((coin) => {
                    const trend = coin.change24h < 0 ? "text-flare" : "text-gain";
                    return (
                      <tr key={coin.symbol} className="border-b border-line last:border-b-0">
                        <th scope="row" className={cell}>
                          <span className="font-bold">{coin.symbol}</span>{" "}
                          <span className="hidden font-medium text-mist sm:inline">{coin.name}</span>
                        </th>
                        <td className={cn(cell, "text-right font-semibold whitespace-nowrap tabular-nums")}>
                          {formatUsd(coin.price)}
                          <span className={cn("block text-sm sm:hidden", trend)}>{formatChange(coin.change24h)}</span>
                        </td>
                        <td className={cn(cell, "hidden text-right font-semibold tabular-nums sm:table-cell", trend)}>
                          {formatChange(coin.change24h)}
                        </td>
                        <td className={cn(cell, "hidden xl:table-cell", trend)}>
                          <Sparkline values={coin.sparkline24h} />
                        </td>
                        <td className={cn(cell, "text-right whitespace-nowrap")}>
                          <button
                            type="button"
                            aria-label={`Show ${coin.name} chart`}
                            onClick={() => showChart(coin.symbol)}
                            className="mr-2 min-h-11 rounded-lg border border-line px-3 text-sm font-semibold hover:bg-line"
                          >
                            Chart
                          </button>
                          <button
                            type="button"
                            aria-label={`Convert ${coin.name}`}
                            onClick={() => convert(coin.symbol)}
                            className="min-h-11 rounded-lg border border-azure px-3 text-sm font-semibold text-azure transition-colors hover:bg-azure hover:text-ink"
                          >
                            Convert
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <a href="/coins" onClick={linkClick} className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold text-azure hover:text-white">
                View all coins <span aria-hidden="true">→</span>
              </a>
            </section>
          </div>

          <aside aria-label="Account" className="grid gap-6">
            <section aria-labelledby="profile-title" className={card}>
              <h2 id="profile-title" className="text-xl font-bold">Your account</h2>
              <dl className="mt-3">
                <Detail term="Email">
                  <span className="break-all">{user.email}</span>
                </Detail>
                <Detail term="Email status">
                  <span className="inline-flex items-center gap-2 text-gain">
                    <svg viewBox="0 0 20 20" className="size-5 fill-none stroke-current stroke-[2.5]" aria-hidden="true">
                      <path d="M4 10.5 8 14.5 16 6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Verified
                  </span>
                </Detail>
                <Detail term="Log-in protection">Password and email code</Detail>
                <Detail term="Member since">{memberSince}</Detail>
              </dl>
            </section>

            <PersonalDetails className={card} />

            <section aria-labelledby="logout-card-title" className={card}>
              <h2 id="logout-card-title" className="text-xl font-bold">Log out</h2>
              <p className="mt-2 text-mist">
                End your session on this device. You’ll need your password and an email code to log back in.
              </p>
              <button
                type="button"
                onClick={requestSignOut}
                className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-flare px-6 font-bold text-flare transition-colors hover:bg-flare hover:text-ink"
              >
                <svg viewBox="0 0 20 20" className="size-5 fill-none stroke-current stroke-2" aria-hidden="true">
                  <path d="M8 4H4.5A1.5 1.5 0 0 0 3 5.5v9A1.5 1.5 0 0 0 4.5 16H8M13 6.5 16.5 10 13 13.5M16.5 10H8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Log out
              </button>
            </section>
          </aside>
        </div>
      </main>

      <footer className="border-t border-line py-8">
        <p className="wrap text-[0.9375rem] text-mist">
          Live prices and rates from CoinGecko. The wallet is a demo. Nothing here is financial advice. © {new Date().getFullYear()} Velox
        </p>
      </footer>
    </>
  );
}
