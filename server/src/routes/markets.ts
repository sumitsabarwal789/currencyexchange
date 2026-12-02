import { Router, type NextFunction, type Request, type Response } from "express";
import {
  CoinNotFoundError,
  getAllCoins,
  getChart,
  getCoin,
  getCoinChart,
  getMarkets,
  isCoinId,
  MarketUnavailableError,
  RANGES,
  type Range,
} from "../lib/market";

const UNAVAILABLE = "Live prices are unavailable right now. Try again in a minute.";
const NOT_FOUND = "We couldn’t find that coin.";
const BAD_RANGE = "Choose a range of 1d, 7d, 30d or 1y.";

function handle(fn: (req: Request, res: Response) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch((err) => {
      if (err instanceof CoinNotFoundError) return res.status(404).json({ error: NOT_FOUND });
      if (err instanceof MarketUnavailableError) {
        console.warn("Market data unavailable:", err.message);
        return res.status(503).json({ error: UNAVAILABLE });
      }
      next(err);
    });
  };
}

export const marketsRouter = Router();

/** Current prices, 24h change and 24h sparkline for every coin, plus the INR rate. */
marketsRouter.get(
  "/",
  handle(async (_req, res) => {
    res.set("Cache-Control", "public, max-age=30");
    res.json(await getMarkets());
  })
);

/** The top 100 coins by market cap. Registered before "/:symbol/chart" so "all" isn't read as a symbol. */
marketsRouter.get(
  "/all",
  handle(async (_req, res) => {
    res.set("Cache-Control", "public, max-age=60");
    res.json(await getAllCoins());
  })
);

/** One coin's details for its page, by CoinGecko id: /api/markets/coins/bitcoin */
marketsRouter.get(
  "/coins/:id",
  handle(async (req, res) => {
    const id = req.params.id.toLowerCase();
    if (!isCoinId(id)) return res.status(404).json({ error: NOT_FOUND });
    res.set("Cache-Control", "public, max-age=60");
    res.json(await getCoin(id));
  })
);

/** Price history for any coin by CoinGecko id: /api/markets/coins/bitcoin/chart?range=7d */
marketsRouter.get(
  "/coins/:id/chart",
  handle(async (req, res) => {
    const id = req.params.id.toLowerCase();
    if (!isCoinId(id)) return res.status(404).json({ error: NOT_FOUND });
    const range = String(req.query.range ?? "1d") as Range;
    if (!(range in RANGES)) return res.status(400).json({ error: BAD_RANGE });
    res.set("Cache-Control", "public, max-age=60");
    res.json(await getCoinChart(id, range));
  })
);

/** Price history for one coin: /api/markets/BTC/chart?range=7d (1d, 7d, 30d or 1y). */
marketsRouter.get(
  "/:symbol/chart",
  handle(async (req, res) => {
    const range = String(req.query.range ?? "1d") as Range;
    if (!(range in RANGES)) return res.status(400).json({ error: BAD_RANGE });

    const chart = await getChart(req.params.symbol.toUpperCase(), range);
    if (!chart) return res.status(404).json({ error: "We don’t list that coin." });
    res.set("Cache-Control", "public, max-age=60");
    res.json(chart);
  })
);
