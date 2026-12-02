import type { Coin } from "./types";

/**
 * Set this to your registration page when it exists. While it is empty,
 * "Get started" links scroll to the steps section on this page.
 */
export const SIGN_UP_URL: string = "";
export const getStartedHref = SIGN_UP_URL || "#get-started";

export const navLinks = [
  { name: "Markets", link: "#markets" },
  { name: "Order types", link: "#orders" },
  { name: "Security", link: "#security" },
  { name: "FAQ", link: "#faq" },
];

/** Sample data. Replace with a live price feed before launch. */
export const coins: Coin[] = [
  { symbol: "BTC", name: "Bitcoin", price: 96400, change: 2.4, wiggle: [0, 0.5, 0.1, -0.6, -0.2, 0.7, 1.1, 0.4, 0.6, -0.1, 0.3, 0] },
  { symbol: "ETH", name: "Ethereum", price: 3420, change: 1.15, wiggle: [0, -0.4, -0.9, -0.5, 0.2, 0, 0.6, 0.9, 0.3, 0.5, 0.1, 0] },
  { symbol: "SOL", name: "Solana", price: 188.5, change: -3.2, wiggle: [0, 0.8, 1.3, 0.7, 1.1, 0.2, -0.6, -0.1, -0.9, -0.3, -0.5, 0] },
  { symbol: "XRP", name: "XRP", price: 2.15, change: 4.8, wiggle: [0, -0.7, -1.2, -0.4, -1.4, -0.8, 0.5, 1.2, 0.4, 0.9, -0.2, 0] },
  { symbol: "ADA", name: "Cardano", price: 0.82, change: -1.6, wiggle: [0, -0.5, 0.2, -0.7, -1.1, -0.3, 0.3, -0.2, 0.6, 0.9, 0.2, 0] },
  { symbol: "LINK", name: "Chainlink", price: 18.6, change: 0.9, wiggle: [0, 0.6, 0.9, 0.3, -0.5, -0.9, -0.2, -0.6, 0.1, 0.6, 0.4, 0] },
];

export const CASH = "USD";

/**
 * Cash (fiat) currencies the converter accepts, with the value of one unit in US dollars.
 * Sample rate: 1 USD = 85 INR. Replace with a live FX feed before launch.
 */
export const fiats: Record<string, { name: string; usd: number; locale: string }> = {
  USD: { name: "US dollar", usd: 1, locale: "en-US" },
  INR: { name: "Indian rupee", usd: 1 / 85, locale: "en-IN" },
};

export const isFiat = (symbol: string) => symbol in fiats;

export const assets = [...Object.keys(fiats), ...coins.map((coin) => coin.symbol)];

export function usdPrice(symbol: string): number {
  return fiats[symbol]?.usd ?? coins.find((coin) => coin.symbol === symbol)?.price ?? 0;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const formatUsd = (value: number) => usd.format(value);

export function formatAmount(value: number, symbol: string): string {
  const fiat = fiats[symbol];
  if (fiat) {
    // Each currency in its own grouping, e.g. INR as 8,19,400.00 (lakh) and USD as 819,400.00.
    return value.toLocaleString(fiat.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (value > 0 && value < 0.00000001) return "<0.00000001";
  return value.toLocaleString("en-US", { maximumFractionDigits: value < 1 ? 8 : 6 });
}

export function formatChange(change: number): string {
  return `${change < 0 ? "▼ −" : "▲ +"}${Math.abs(change).toFixed(2)}%`;
}
