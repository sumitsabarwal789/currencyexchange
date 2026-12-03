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
/** CoinGecko has no coin with that id. */
export class CoinNotFoundError extends Error {}

/** CoinGecko ids are lowercase words joined by hyphens, e.g. "bitcoin" or "usd-coin". */
export const isCoinId = (id: string) => /^[a-z0-9][a-z0-9-]{0,99}$/.test(id);

/**
 * When CoinGecko rate-limits us (429), it says how long to wait. Calling again before then
 * fails anyway and can extend the block, so until this time every call fails fast and
 * callers fall back to cached data.
 */
let blockedUntil = 0;

async function getJson<T>(path: string): Promise<T> {
  if (Date.now() < blockedUntil) throw new MarketUnavailableError(`Rate-limited by CoinGecko; skipped ${path}`);
  const key = process.env.COINGECKO_API_KEY;
  const res = await fetch(`${BASE}${path}`, {
    headers: { accept: "application/json", ...(key ? { "x-cg-demo-api-key": key } : {}) },
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 429) {
    const seconds = Number(res.headers.get("retry-after"));
    blockedUntil = Date.now() + (Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 300) : 60) * 1000;
    if (!key) console.warn("CoinGecko rate limit hit. Set COINGECKO_API_KEY (a free Demo key) for a higher limit.");
    throw new MarketUnavailableError(`CoinGecko rate limit (429) for ${path}`);
  }
  if (res.status === 404) throw new CoinNotFoundError(`CoinGecko has nothing at ${path}`);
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
    if (entry.value !== undefined && !(err instanceof CoinNotFoundError)) {
      console.warn("Serving cached market data:", (err as Error).message);
      return { value: entry.value, stale: true };
    }
    // Don't keep entries for ids that never loaded (anyone can request any id).
    if (entry.value === undefined || err instanceof CoinNotFoundError) cache.delete(key);
    if (err instanceof CoinNotFoundError) throw err;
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
          id: c.id,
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
const HOUR_MS = 3_600_000;

/**
 * Full hourly 7-day prices per coin from the last top-100 fetch, as [unix ms, price].
 * Kept server-side (the list sends a thinned copy) so a coin page can still draw its
 * 24h and 7d charts when CoinGecko is rate-limiting per-coin requests.
 */
let hourlyById = new Map<string, [number, number][]>();

/** The top 100 coins by market cap, for the All coins page. */
export async function getAllCoins() {
  const { value, stale } = await cached("all-coins", ALL_COINS_TTL_MS, async () => {
    const list = await getJson<CgMarketFull[]>(
      "/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=24h,7d"
    );
    if (!list.length) throw new MarketUnavailableError("CoinGecko returned no coins");
    // CoinGecko gives the sparkline without times: hourly points ending at the coin's last update.
    hourlyById = new Map(
      list.map((m) => {
        const prices = m.sparkline_in_7d?.price ?? [];
        const end = Date.parse(m.last_updated) || Date.now();
        return [m.id, prices.map((p, i): [number, number] => [end - (prices.length - 1 - i) * HOUR_MS, p])];
      })
    );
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

/** Price history for any CoinGecko id, thinned to at most MAX_CHART_POINTS. */
function getPoints(id: string, range: Range) {
  return cached(`chart:${id}:${range}`, CHART_TTL_MS[range], async () => {
    const data = await getJson<{ prices: [number, number][] }>(`/coins/${id}/market_chart?vs_currency=usd&days=${RANGES[range]}`);
    if (!data.prices?.length) throw new MarketUnavailableError(`No chart data for ${id}`);
    return thin(data.prices, MAX_CHART_POINTS);
  });
}

export async function getChart(symbol: string, range: Range) {
  const coin = COINS.find((c) => c.symbol === symbol);
  if (!coin) return null;
  const { value, stale } = await getPoints(coin.id, range);
  return { symbol: coin.symbol, name: coin.name, range, points: value, stale };
}

/** Top-100 list data for one coin, if the list is cached or can be fetched. Never throws. */
async function fromTopList(id: string) {
  try {
    const all = await getAllCoins();
    const coin = all.coins.find((c) => c.id === id);
    return coin ? { coin, fetchedAt: all.fetchedAt } : null;
  } catch {
    return null;
  }
}

/**
 * Price history for a coin's detail page. Throws CoinNotFoundError for an unknown id.
 * If CoinGecko is rate-limiting, the 24h and 7d ranges fall back to the top-100 list's hourly prices.
 */
export async function getCoinChart(id: string, range: Range) {
  try {
    const { value, stale } = await getPoints(id, range);
    return { id, range, points: value, stale };
  } catch (err) {
    if (!(err instanceof MarketUnavailableError) || (range !== "1d" && range !== "7d")) throw err;
    await fromTopList(id); // makes sure hourlyById is filled
    const hourly = hourlyById.get(id) ?? [];
    const points = range === "1d" ? hourly.slice(-25) : hourly;
    if (points.length < 2) throw err;
    return { id, range, points, stale: true };
  }
}

type Usd = { usd?: number | null };

interface CgCoin {
  id: string;
  symbol: string;
  name: string;
  categories?: (string | null)[];
  description?: { en?: string };
  genesis_date?: string | null;
  market_cap_rank?: number | null;
  image?: { large?: string; small?: string };
  links?: { homepage?: string[]; blockchain_site?: string[]; whitepaper?: string };
  market_data?: {
    current_price?: Usd;
    market_cap?: Usd;
    fully_diluted_valuation?: Usd;
    total_volume?: Usd;
    high_24h?: Usd;
    low_24h?: Usd;
    ath?: Usd;
    ath_change_percentage?: Usd;
    ath_date?: { usd?: string };
    atl?: Usd;
    atl_change_percentage?: Usd;
    atl_date?: { usd?: string };
    price_change_percentage_24h?: number | null;
    price_change_percentage_7d?: number | null;
    price_change_percentage_30d?: number | null;
    price_change_percentage_1y?: number | null;
    circulating_supply?: number | null;
    total_supply?: number | null;
    max_supply?: number | null;
  };
}

// Supply, all-time highs and the description change slowly; a longer cache saves rate limit.
const COIN_TTL_MS = 5 * 60_000;

/** CoinGecko descriptions are HTML with links; the page shows plain paragraphs. */
function plainText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const httpLink = (url: string | undefined) => (url && /^https?:\/\//i.test(url) ? url : null);
const num = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Full details from CoinGecko's per-coin endpoint (1 request, cached). */
async function getCoinFull(id: string) {
  const { value, stale } = await cached(`coin:${id}`, COIN_TTL_MS, async () => {
    const c = await getJson<CgCoin>(
      `/coins/${id}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false`
    );
    const m = c.market_data ?? {};
    const price = num(m.current_price?.usd);
    if (price === null) throw new MarketUnavailableError(`No price for ${id}`);
    return {
      id: c.id,
      symbol: c.symbol.toUpperCase(),
      name: c.name,
      image: c.image?.large ?? c.image?.small ?? "",
      rank: c.market_cap_rank ?? null,
      categories: (c.categories ?? []).filter((x): x is string => !!x),
      description: plainText(c.description?.en ?? ""),
      genesisDate: c.genesis_date ?? null,
      links: {
        homepage: httpLink(c.links?.homepage?.find(Boolean)),
        explorer: httpLink(c.links?.blockchain_site?.find(Boolean)),
        whitepaper: httpLink(c.links?.whitepaper),
      },
      price,
      change24h: num(m.price_change_percentage_24h),
      change7d: num(m.price_change_percentage_7d),
      change30d: num(m.price_change_percentage_30d),
      change1y: num(m.price_change_percentage_1y),
      high24h: num(m.high_24h?.usd),
      low24h: num(m.low_24h?.usd),
      marketCap: num(m.market_cap?.usd),
      fullyDilutedValuation: num(m.fully_diluted_valuation?.usd),
      volume24h: num(m.total_volume?.usd),
      circulatingSupply: num(m.circulating_supply),
      totalSupply: num(m.total_supply),
      maxSupply: num(m.max_supply),
      ath: num(m.ath?.usd),
      athChange: num(m.ath_change_percentage?.usd),
      athDate: m.ath_date?.usd ?? null,
      atl: num(m.atl?.usd),
      atlChange: num(m.atl_change_percentage?.usd),
      atlDate: m.atl_date?.usd ?? null,
      fetchedAt: new Date().toISOString(),
      partial: false,
    };
  });
  return { ...value, stale };
}

/**
 * Everything a coin's detail page shows. Throws CoinNotFoundError for an unknown id.
 * If CoinGecko is rate-limiting and the coin is in the top 100, returns what the top-100 list
 * knows (price, changes, market cap, volume) with `partial: true` instead of failing.
 */
export async function getCoin(id: string) {
  try {
    return await getCoinFull(id);
  } catch (err) {
    if (!(err instanceof MarketUnavailableError)) throw err;
    const listed = await fromTopList(id);
    if (!listed) throw err;
    const { coin: c, fetchedAt } = listed;
    const last24h = (hourlyById.get(id) ?? []).slice(-25).map(([, p]) => p);
    return {
      id: c.id,
      symbol: c.symbol,
      name: c.name,
      image: c.image,
      rank: c.rank,
      categories: [] as string[],
      description: "",
      genesisDate: null,
      links: { homepage: null, explorer: null, whitepaper: null },
      price: c.price,
      change24h: c.change24h,
      change7d: c.change7d,
      change30d: null,
      change1y: null,
      high24h: last24h.length ? Math.max(...last24h, c.price) : null,
      low24h: last24h.length ? Math.min(...last24h, c.price) : null,
      marketCap: c.marketCap,
      fullyDilutedValuation: null,
      volume24h: c.volume24h,
      circulatingSupply: null,
      totalSupply: null,
      maxSupply: null,
      ath: null,
      athChange: null,
      athDate: null,
      atl: null,
      atlChange: null,
      atlDate: null,
      fetchedAt,
      partial: true,
      stale: true,
    };
  }
}

/** Prices older than this aren't traded on; the trade is refused rather than filled at an old price. */
const MAX_TRADE_PRICE_AGE_MS = 5 * 60_000;

export interface TradePrice {
  id: string;
  symbol: string;
  name: string;
  image: string;
  price: number;
}

/**
 * The price a trade fills at, from our own cache, never from the client.
 * Throws CoinNotFoundError for an unknown id, MarketUnavailableError if no fresh price is available.
 */
export async function getTradePrice(id: string): Promise<TradePrice> {
  const fresh = (fetchedAt: string, stale: boolean) => !stale && Date.now() - Date.parse(fetchedAt) < MAX_TRADE_PRICE_AGE_MS;

  try {
    const all = await getAllCoins();
    const c = all.coins.find((x) => x.id === id);
    if (c && fresh(all.fetchedAt, all.stale) && c.price > 0) {
      return { id: c.id, symbol: c.symbol, name: c.name, image: c.image, price: c.price };
    }
  } catch (err) {
    if (!(err instanceof MarketUnavailableError)) throw err;
  }

  // Not in the top 100 (or the list is stale): ask for the coin itself.
  const c = await getCoinFull(id);
  if (!fresh(c.fetchedAt, c.stale) || !(c.price > 0)) throw new MarketUnavailableError(`No fresh price for ${id}`);
  return { id: c.id, symbol: c.symbol, name: c.name, image: c.image, price: c.price };
}

/** Current prices for a set of coin ids, for valuing a portfolio. Missing or failed ids are left out. Never throws. */
export async function getPrices(ids: string[]): Promise<Map<string, number>> {
  const prices = new Map<string, number>();
  try {
    const all = await getAllCoins();
    for (const c of all.coins) if (ids.includes(c.id)) prices.set(c.id, c.price);
  } catch {
    // fall through to per-coin lookups
  }
  await Promise.all(
    ids
      .filter((id) => !prices.has(id))
      .map((id) =>
        getCoin(id)
          .then((c) => prices.set(id, c.price))
          .catch(() => undefined)
      )
  );
  return prices;
}
