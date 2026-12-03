import type { Coin } from "./types";

/** Personal details the user can edit. null when not given. */
export interface Profile {
  fullName: string | null;
  phone: string | null;
  /** "YYYY-MM-DD" */
  dateOfBirth: string | null;
  address: Address | null;
}

/** A postal address. Line 1, city, postal code and country are always filled in when there is one. */
export interface Address {
  line1: string;
  line2: string | null;
  city: string;
  state: string | null;
  postalCode: string;
  country: string;
}

/** What the details form sends: every field as typed, "" for blank. A blank address clears it. */
export interface ProfileInput {
  fullName: string;
  phone: string;
  dateOfBirth: string;
  address: Record<keyof Address, string>;
}

export interface User extends Profile {
  id: string;
  email: string;
  createdAt: string;
}

export type OtpPurpose = "signup" | "login";

/** A code has been emailed; the user must enter it to finish signing up or logging in. */
export interface OtpChallenge {
  email: string;
  purpose: OtpPurpose;
  expiresInSeconds: number;
  resendInSeconds: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public otp?: OtpChallenge
  ) {
    super(message);
  }
}

async function request<T>(path: string, body?: unknown, method?: "PUT"): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: method ?? (body === undefined ? "GET" : "POST"),
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? "Something went wrong. Try again.", res.status, data.code, data.otp);
  return data as T;
}

export interface WalletTransaction {
  id: string;
  type: "deposit" | "withdrawal" | "buy" | "sell";
  /** Cash moved: paid for a buy, received for a sell. */
  amountCents: number;
  balanceAfterCents: number;
  createdAt: string;
  /** Buys and sells only. */
  coinId?: string;
  symbol?: string;
  quantity?: number;
  priceUsd?: number;
}

export interface WalletSummary {
  balanceCents: number;
  /** Newest first, up to 10. */
  transactions: WalletTransaction[];
}

export const walletApi = {
  get: () => request<WalletSummary>("/wallet"),
  /** `amount` is in dollars as typed, e.g. "25" or "25.50". */
  deposit: (amount: string) => request<WalletSummary>("/wallet/deposit", { amount }),
  withdraw: (amount: string) => request<WalletSummary>("/wallet/withdraw", { amount }),
};

/** One coin the user owns, valued now. `price`, `valueCents` and P/L are null if no live price is available. */
export interface PortfolioHolding {
  coinId: string;
  symbol: string;
  name: string;
  image: string;
  quantity: number;
  /** What the current quantity cost in total. */
  costCents: number;
  avgPrice: number;
  price: number | null;
  valueCents: number | null;
  pnlCents: number | null;
  pnlPercent: number | null;
}

export interface Portfolio {
  /** Wallet cash. */
  balanceCents: number;
  holdings: PortfolioHolding[];
  totals: {
    valueCents: number;
    costCents: number;
    pnlCents: number;
    pnlPercent: number | null;
    netWorthCents: number;
    pricesMissing: boolean;
  };
}

export interface TradeResult {
  transaction: WalletTransaction;
  portfolio: Portfolio;
}

export const portfolioApi = {
  get: () => request<Portfolio>("/portfolio"),
  /** `amount` is dollars of wallet cash to spend, e.g. "25.50". `expectedPrice` is the price the user saw. */
  buy: (coinId: string, amount: string, expectedPrice: number) =>
    request<TradeResult>("/portfolio/buy", { coinId, amount, expectedPrice }),
  /** Sell `quantity` coins (as typed), or everything with "all". */
  sell: (coinId: string, quantity: string | "all", expectedPrice: number) =>
    request<TradeResult>(
      "/portfolio/sell",
      quantity === "all" ? { coinId, all: true, expectedPrice } : { coinId, quantity, expectedPrice }
    ),
};

export interface MarketsResponse {
  coins: Coin[];
  inrPerUsd: number;
  fetchedAt: string;
  stale: boolean;
}

export type ChartRange = "1d" | "7d" | "30d" | "1y";

export interface ChartData {
  range: ChartRange;
  /** [unix ms, price in USD], oldest first. */
  points: [number, number][];
  stale: boolean;
}

export interface ChartResponse extends ChartData {
  symbol: string;
  name: string;
}

/** Everything a coin's detail page shows. Prices in US dollars; null where CoinGecko has no figure. */
export interface CoinDetail {
  id: string;
  symbol: string;
  name: string;
  image: string;
  rank: number | null;
  categories: string[];
  /** Plain text; paragraphs separated by blank lines. */
  description: string;
  genesisDate: string | null;
  links: { homepage: string | null; explorer: string | null; whitepaper: string | null };
  price: number;
  change24h: number | null;
  change7d: number | null;
  change30d: number | null;
  change1y: number | null;
  high24h: number | null;
  low24h: number | null;
  marketCap: number | null;
  fullyDilutedValuation: number | null;
  volume24h: number | null;
  circulatingSupply: number | null;
  totalSupply: number | null;
  maxSupply: number | null;
  ath: number | null;
  athChange: number | null;
  athDate: string | null;
  atl: number | null;
  atlChange: number | null;
  atlDate: string | null;
  fetchedAt: string;
  /** True when CoinGecko was busy and only the top-100 list's figures (price, changes, cap, volume) are filled in. */
  partial: boolean;
  stale: boolean;
}

/** One row of the All coins page (top 100 by market cap). */
export interface ListedCoin {
  /** CoinGecko id; unique, unlike symbols. */
  id: string;
  symbol: string;
  name: string;
  image: string;
  rank: number | null;
  price: number;
  change24h: number | null;
  change7d: number | null;
  marketCap: number | null;
  volume24h: number | null;
  /** About every 4 hours over the last 7 days, oldest first. */
  sparkline7d: number[];
}

export interface AllCoinsResponse {
  coins: ListedCoin[];
  fetchedAt: string;
  stale: boolean;
}

export const marketsApi = {
  get: () => request<MarketsResponse>("/markets"),
  all: () => request<AllCoinsResponse>("/markets/all"),
  chart: (symbol: string, range: ChartRange) =>
    request<ChartResponse>(`/markets/${encodeURIComponent(symbol)}/chart?range=${range}`),
  /** By CoinGecko id, e.g. "bitcoin". */
  coin: (id: string) => request<CoinDetail>(`/markets/coins/${encodeURIComponent(id)}`),
  coinChart: (id: string, range: ChartRange) =>
    request<ChartData>(`/markets/coins/${encodeURIComponent(id)}/chart?range=${range}`),
};

export const authApi = {
  me: () => request<{ user: User | null }>("/auth/me"),
  signUp: (email: string, password: string) => request<{ otp: OtpChallenge }>("/auth/signup", { email, password }),
  signIn: (email: string, password: string) => request<{ otp: OtpChallenge }>("/auth/login", { email, password }),
  verifyOtp: (email: string, purpose: OtpPurpose, code: string) =>
    request<{ user: User }>("/auth/verify-otp", { email, purpose, code }),
  resendOtp: (email: string, purpose: OtpPurpose) => request<{ otp: OtpChallenge }>("/auth/resend-otp", { email, purpose }),
  signOut: () => request<void>("/auth/logout", {}),
  /** Saves every field; an empty string clears it. */
  updateProfile: (profile: ProfileInput) => request<{ user: User }>("/auth/profile", profile, "PUT"),
};
