/**
 * Live crypto prices from CoinGecko (https://www.coingecko.com/en/api).
 * Responses are cached in memory so every visitor shares a few upstream calls a minute,
 * which keeps us inside CoinGecko's free rate limit. Set COINGECKO_API_KEY (a free
 * "Demo" key) for a higher limit.
 */
const BASE = "https://api.coingecko.com/api/v3";

export const COINS = [
  { symbol: "BTC", id: "bitcoin", name: "Bitcoin" },
  { symbol: "ETH", id: "ethereum", name: "Ethereum" },
  { symbol: "SOL", id: "solana", name: "Solana" },
  { symbol: "XRP", id: "ripple", name: "XRP" },
  { symbol: "ADA", id: "cardano", name: "Cardano" },
  { symbol: "LINK", id: "chainlink", name: "Chainlink" },
] as const;

export const RANGES = { "1d": 1, "7d": 7, "30d": 30, "1y": 365 } as const;
export type Range = keyof typeof RANGES;

// How long each answer stays fresh. Longer ranges change slowly, so they're cached longer.
const MARKETS_TTL_MS = 60_000;
const CHART_TTL_MS: Record<Range, number> = { "1d": 5 * 60_000, "7d": 15 * 60_000, "30d": 60 * 60_000, "1y": 6 * 60 * 60_000 };
const MAX_CHART_POINTS = 240;

export class MarketUnavailableError extends Error {}

async function getJson<T>(path: string): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  const res = await fetch(`${BASE}${path}`, {
    headers: { accept: "application/json", ...(key ? { "x-cg-demo-api-key": key } : {}) },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new MarketUnavailableError(`CoinGecko responded ${res.status} for ${path}`);
  return (await res.json()) as T;
}

type Entry<T> = { value?: T; fetchedAt: number; inflight?: Promise<T> };
const cache = new Map<string, Entry<unknown>>();

/**
 * Fresh value from cache, or fetch it. Simultaneous callers share one request.
 * If CoinGecko fails, the last good value is served (marked stale) instead of an error.
 */
async function cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<{ value: T; stale: boolean }> {
  const entry = (cache.get(key) ?? { fetchedAt: 0 }) as Entry<T>;
  cache.set(key, entry);
  if (entry.value !== undefined && Date.now() - entry.fetchedAt < ttl) return { value: entry.value, stale: false };

  entry.inflight ??= load()
    .then((value) => {
      entry.value = value;
      entry.fetchedAt = Date.now();
      return value;
    })
    .finally(() => {
      entry.inflight = undefined;
    });

  try {
    return { value: await entry.inflight, stale: false };
  } catch (err) {
    if (entry.value !== undefined) {
      console.warn("Serving cached market data:", (err as Error).message);
      return { value: entry.value, stale: true };
    }
    throw err instanceof MarketUnavailableError ? err : new MarketUnavailableError((err as Error).message);
  }
}

interface CgMarket {
  id: string;
  current_price: number;
  price_change_percentage_24h: number | null;
  high_24h: number | null;
  low_24h: number | null;
  market_cap: number | null;
  total_volume: number | null;
  last_updated: string;
  sparkline_in_7d?: { price: number[] };
}

export async function getMarkets() {
  const { value, stale } = await cached("markets", MARKETS_TTL_MS, async () => {
    const ids = COINS.map((c) => c.id).join(",");
    const [markets, fx] = await Promise.all([
      getJson<CgMarket[]>(`/coins/markets?vs_currency=usd&ids=${ids}&sparkline=true&price_change_percentage=24h`),
      // CoinGecko has no direct fiat rate, so derive INR per USD from bitcoin's price in both.
      getJson<{ bitcoin: { usd: number; inr: number } }>("/simple/price?ids=bitcoin&vs_currencies=usd,inr"),
    ]);
    const byId = new Map(markets.map((m) => [m.id, m]));
    const coins = COINS.flatMap((c) => {
      const m = byId.get(c.id);
      if (!m) return [];
      // The 7-day sparkline is hourly; its last 25 points are the last 24 hours.
      const hourly = m.sparkline_in_7d?.price ?? [];
      return [
        {
          symbol: c.symbol,
          name: c.name,
          price: m.current_price,
          change24h: m.price_change_percentage_24h ?? 0,
          high24h: m.high_24h,
          low24h: m.low_24h,
          marketCap: m.market_cap,
          volume24h: m.total_volume,
          sparkline24h: hourly.slice(-25),
          lastUpdated: m.last_updated,
        },
      ];
    });
    if (coins.length === 0) throw new MarketUnavailableError("CoinGecko returned no coins");
    return { coins, inrPerUsd: fx.bitcoin.inr / fx.bitcoin.usd, fetchedAt: new Date().toISOString() };
  });
  return { ...value, stale };
}

interface CgMarketFull extends CgMarket {
  symbol: string;
  name: string;
  image: string;
  market_cap_rank: number | null;
  price_change_percentage_7d_in_currency?: number | null;
}

const ALL_COINS_TTL_MS = 2 * 60_000;

/** The top 100 coins by market cap, for the All coins page. */
export async function getAllCoins() {
  const { value, stale } = await cached("all-coins", ALL_COINS_TTL_MS, async () => {
    const list = await getJson<CgMarketFull[]>(
      "/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=24h,7d"
    );
    if (!list.length) throw new MarketUnavailableError("CoinGecko returned no coins");
    return {
      coins: list.map((m) => {
        const hourly = m.sparkline_in_7d?.price ?? [];
        return {
          id: m.id,
          symbol: m.symbol.toUpperCase(),
          name: m.name,
          image: m.image,
          rank: m.market_cap_rank,
          price: m.current_price,
          change24h: m.price_change_percentage_24h ?? null,
          change7d: m.price_change_percentage_7d_in_currency ?? null,
          marketCap: m.market_cap,
          volume24h: m.total_volume,
          // 168 hourly points is more than a 160px sparkline can show; every 4th keeps the shape.
          sparkline7d: hourly.filter((_, i) => i % 4 === 0 || i === hourly.length - 1),
        };
      }),
      fetchedAt: new Date().toISOString(),
    };
  });
  return { ...value, stale };
}

/** Evenly thin a long series, always keeping the latest point. */
function thin(points: [number, number][], max: number) {
  if (points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)]);
}

export async function getChart(symbol: string, range: Range) {
  const coin = COINS.find((c) => c.symbol === symbol);
  if (!coin) return null;
  const { value, stale } = await cached(`chart:${coin.id}:${range}`, CHART_TTL_MS[range], async () => {
    const data = await getJson<{ prices: [number, number][] }>(
      `/coins/${coin.id}/market_chart?vs_currency=usd&days=${RANGES[range]}`
    );
    if (!data.prices?.length) throw new MarketUnavailableError(`No chart data for ${coin.id}`);
    return { symbol: coin.symbol, name: coin.name, range, points: thin(data.prices, MAX_CHART_POINTS) };
  });
  return { ...value, stale };
}
