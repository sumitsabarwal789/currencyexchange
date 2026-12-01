export interface Coin {
  symbol: string;
  name: string;
  /** Price of one coin in USD. */
  price: number;
  /** Percentage change over the last 24 hours. */
  change: number;
  /** Deviation from a straight 24h trend, in percentage points. Starts and ends at 0. */
  wiggle: number[];
}

export interface Pair {
  from: string;
  to: string;
}
