/** A coin's live market data, in US dollars (from /api/markets). */
export interface Coin {
  /** CoinGecko id, for the coin's page (/coins/:id). */
  id: string;
  symbol: string;
  name: string;
  price: number;
  /** Percentage change over the last 24 hours. */
  change24h: number;
  high24h: number | null;
  low24h: number | null;
  marketCap: number | null;
  volume24h: number | null;
  /** Hourly prices over the last 24 hours, oldest first. */
  sparkline24h: number[];
  lastUpdated: string;
}

export interface Pair {
  from: string;
  to: string;
}
