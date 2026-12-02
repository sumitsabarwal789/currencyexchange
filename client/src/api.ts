import type { Coin } from "./types";

export interface User {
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

async function request<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: body === undefined ? "GET" : "POST",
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
  type: "deposit" | "withdrawal";
  amountCents: number;
  balanceAfterCents: number;
  createdAt: string;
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

export interface MarketsResponse {
  coins: Coin[];
  inrPerUsd: number;
  fetchedAt: string;
  stale: boolean;
}

export type ChartRange = "1d" | "7d" | "30d" | "1y";

export interface ChartResponse {
  symbol: string;
  name: string;
  range: ChartRange;
  /** [unix ms, price in USD], oldest first. */
  points: [number, number][];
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
};

export const authApi = {
  me: () => request<{ user: User | null }>("/auth/me"),
  signUp: (email: string, password: string) => request<{ otp: OtpChallenge }>("/auth/signup", { email, password }),
  signIn: (email: string, password: string) => request<{ otp: OtpChallenge }>("/auth/login", { email, password }),
  verifyOtp: (email: string, purpose: OtpPurpose, code: string) =>
    request<{ user: User }>("/auth/verify-otp", { email, purpose, code }),
  resendOtp: (email: string, purpose: OtpPurpose) => request<{ otp: OtpChallenge }>("/auth/resend-otp", { email, purpose }),
  signOut: () => request<void>("/auth/logout", {}),
};
