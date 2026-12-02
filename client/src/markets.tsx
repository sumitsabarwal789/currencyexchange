import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { marketsApi, type MarketsResponse } from "./api";
import type { Coin } from "./types";

const REFRESH_MS = 60_000;

interface MarketsValue {
  coins: Coin[];
  /** Indian rupees per US dollar. */
  inrPerUsd: number | null;
  /** When the server last got prices from CoinGecko. */
  fetchedAt: Date | null;
  loading: boolean;
  /** Set when the latest refresh failed. Older prices may still be shown. */
  error: string | null;
  /** True when the prices shown are older than they should be. */
  stale: boolean;
  /** Value of one unit in US dollars, or null if we don't have a live price for it. */
  usdPrice: (symbol: string) => number | null;
}

const MarketsContext = createContext<MarketsValue | null>(null);

export function MarketsProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<MarketsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    marketsApi
      .get()
      .then((next) => {
        setData(next);
        setError(null);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => document.visibilityState === "visible" && refresh(), REFRESH_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const value = useMemo<MarketsValue>(() => {
    const coins = data?.coins ?? [];
    const inrPerUsd = data?.inrPerUsd ?? null;
    return {
      coins,
      inrPerUsd,
      fetchedAt: data ? new Date(data.fetchedAt) : null,
      loading: !data && !error,
      error,
      stale: Boolean(data?.stale || (data && error)),
      usdPrice: (symbol) => {
        if (symbol === "USD") return 1;
        if (symbol === "INR") return inrPerUsd ? 1 / inrPerUsd : null;
        return coins.find((c) => c.symbol === symbol)?.price ?? null;
      },
    };
  }, [data, error]);

  return <MarketsContext.Provider value={value}>{children}</MarketsContext.Provider>;
}

export function useMarkets() {
  const ctx = useContext(MarketsContext);
  if (!ctx) throw new Error("useMarkets must be used inside <MarketsProvider>");
  return ctx;
}

/** "Live prices from CoinGecko · updated 10:07" */
export function useUpdatedLabel() {
  const { fetchedAt, stale, loading, error } = useMarkets();
  if (loading) return "Loading live prices…";
  if (!fetchedAt) return error ?? "Live prices unavailable";
  const time = fetchedAt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return stale ? `Prices from ${time}, refresh delayed` : `Live · updated ${time}`;
}
