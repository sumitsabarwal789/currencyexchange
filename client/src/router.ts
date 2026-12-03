import { useSyncExternalStore, type MouseEvent } from "react";

/** A minimal path router: "/" (landing), "/dashboard", "/coins" and "/coins/:id" (see App.tsx). */
const NAV_EVENT = "app:navigate";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(NAV_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(NAV_EVENT, onChange);
  };
}

export function usePath() {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

export function navigate(to: string, { replace = false } = {}) {
  if (to === window.location.pathname + window.location.hash) return;
  window.history[replace ? "replaceState" : "pushState"](null, "", to);
  window.dispatchEvent(new Event(NAV_EVENT));
  window.scrollTo({ top: 0 });
}

/** onClick for an <a href="/..."> so it navigates in-app but still opens in a new tab with Ctrl/Cmd-click. */
export function linkClick(event: MouseEvent<HTMLAnchorElement>) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate(event.currentTarget.getAttribute("href") ?? "/");
}

/** The page for a coin, by CoinGecko id, e.g. /coins/bitcoin. */
export const coinHref = (id: string) => `/coins/${encodeURIComponent(id)}`;

/**
 * For a table row that opens a coin: a click anywhere on the row opens it; Ctrl/Cmd-click or
 * middle-click opens it in a new tab. Use on onClick and onAuxClick (middle button only).
 * Clicks on links and buttons inside the row are left to them.
 */
export function openCoin(event: MouseEvent<HTMLElement>, id: string) {
  if ((event.target as HTMLElement).closest("a, button")) return;
  // Leave text selection alone, so people can still copy a price.
  if (window.getSelection()?.toString()) return;
  if (event.metaKey || event.ctrlKey || event.button === 1) window.open(coinHref(id), "_blank", "noopener");
  else navigate(coinHref(id));
}
