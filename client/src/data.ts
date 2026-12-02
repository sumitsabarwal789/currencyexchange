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

/** The coins we list, in display order. Live prices come from /api/markets (see markets.tsx). */
export const coinList = [
  { symbol: "BTC", name: "Bitcoin" },
  { symbol: "ETH", name: "Ethereum" },
  { symbol: "SOL", name: "Solana" },
  { symbol: "XRP", name: "XRP" },
  { symbol: "ADA", name: "Cardano" },
  { symbol: "LINK", name: "Chainlink" },
];

export const CASH = "USD";

/** Cash (fiat) currencies the converter accepts. INR's live rate comes from /api/markets. */
export const fiats: Record<string, { name: string; locale: string }> = {
  USD: { name: "US dollar", locale: "en-US" },
  INR: { name: "Indian rupee", locale: "en-IN" },
};

export const isFiat = (symbol: string) => symbol in fiats;

export const assets = [...Object.keys(fiats), ...coinList.map((coin) => coin.symbol)];

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const usdSmall = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumSignificantDigits: 4 });
/** Dollars with cents; prices under $1 (like ADA at $0.1479) keep 4 significant digits. */
export const formatUsd = (value: number) => (Math.abs(value) > 0 && Math.abs(value) < 1 ? usdSmall : usd).format(value);

const usdCompact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 });
/** e.g. $1.2T, $27.51B, for market cap and volume. */
export const formatUsdCompact = (value: number) => usdCompact.format(value);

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
