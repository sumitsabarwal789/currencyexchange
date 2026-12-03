import { Router, type Request, type Response } from "express";
import type { Types } from "mongoose";
import { z } from "zod";
import { CoinNotFoundError, getPrices, getTradePrice, isCoinId, MarketUnavailableError, type TradePrice } from "../lib/market";
import { dollarsToCents, MIN_CENTS, userId, wrap } from "../lib/money";
import { requireUser } from "../middleware/requireUser";
import { Holding } from "../models/Holding";
import { Transaction } from "../models/Transaction";
import { User } from "../models/User";

/** If the price moved more than this since the user saw it, the trade is refused so they can review the new price. */
const MAX_PRICE_MOVE = 0.02;
/** Selling at least this share of a holding sells all of it, so no unsellable dust is left behind. */
const SELL_ALL_SHARE = 0.999999;

const coinId = z
  .string({ required_error: "Choose a coin." })
  .trim()
  .toLowerCase()
  .refine(isCoinId, "We couldn’t find that coin.");
const expectedPrice = z.number().positive().finite().optional();

const buySchema = z.object({ coinId, amount: dollarsToCents, expectedPrice });

const sellSchema = z.union([
  z.object({ coinId, all: z.literal(true), expectedPrice }),
  z.object({
    coinId,
    quantity: z
      .string({ required_error: "Enter how much to sell.", invalid_type_error: "Enter how much to sell." })
      .trim()
      .regex(/^\d{1,15}(\.\d{1,18})?$/, "Enter a quantity, like 0.5.")
      .transform(Number)
      .refine((q) => q > 0, "Enter more than 0."),
    expectedPrice,
  }),
]);

class TradeError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public extra?: Record<string, unknown>
  ) {
    super(message);
  }
}

function parse<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, req: Request): T {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) throw new TradeError(400, result.error.issues[0]?.message ?? "Check the details and try again.");
  return result.data;
}

/** The server's price, refusing the trade if it's unavailable or has moved too far from what the user saw. */
async function priceFor(id: string, expected: number | undefined): Promise<TradePrice> {
  let quote: TradePrice;
  try {
    quote = await getTradePrice(id);
  } catch (err) {
    if (err instanceof CoinNotFoundError) throw new TradeError(404, "We couldn’t find that coin.");
    if (err instanceof MarketUnavailableError) {
      throw new TradeError(503, "We can’t get a live price right now, so trading is paused. Try again in a minute.", "PRICE_UNAVAILABLE");
    }
    throw err;
  }
  if (expected !== undefined && Math.abs(quote.price - expected) / expected > MAX_PRICE_MOVE) {
    throw new TradeError(409, "The price changed since you looked. Check the new price and try again.", "PRICE_CHANGED", {
      price: quote.price,
    });
  }
  return quote;
}

/** Everything the portfolio card and trade panel show, valued at current prices. */
async function portfolio(user: Types.ObjectId, balanceCents: number) {
  const holdings = await Holding.find({ user }).sort({ costCents: -1 }).lean();
  const prices = await getPrices(holdings.map((h) => h.coinId));

  let valueCents = 0;
  let costCents = 0;
  let pricesMissing = false;
  const rows = holdings.map((h) => {
    const price = prices.get(h.coinId) ?? null;
    const value = price === null ? null : Math.round(h.quantity * price * 100);
    if (value === null) pricesMissing = true;
    else {
      valueCents += value;
      costCents += h.costCents;
    }
    return {
      coinId: h.coinId,
      symbol: h.symbol,
      name: h.name,
      image: h.image,
      quantity: h.quantity,
      costCents: h.costCents,
      avgPrice: h.quantity > 0 ? h.costCents / 100 / h.quantity : 0,
      price,
      valueCents: value,
      pnlCents: value === null ? null : value - h.costCents,
      pnlPercent: value === null || h.costCents === 0 ? null : ((value - h.costCents) / h.costCents) * 100,
    };
  });

  return {
    balanceCents,
    holdings: rows,
    totals: {
      /** Coins at current prices (only those with a price). */
      valueCents,
      /** What those coins cost. */
      costCents,
      pnlCents: valueCents - costCents,
      pnlPercent: costCents > 0 ? ((valueCents - costCents) / costCents) * 100 : null,
      /** Cash + coins. */
      netWorthCents: balanceCents + valueCents,
      /** True if some coin had no price, so its value isn't in the totals. */
      pricesMissing,
    },
  };
}

function transactionJson(t: InstanceType<typeof Transaction>) {
  return {
    id: String(t._id),
    type: t.type,
    amountCents: t.amountCents,
    balanceAfterCents: t.balanceAfterCents,
    createdAt: t.createdAt,
    coinId: t.coinId,
    symbol: t.symbol,
    quantity: t.quantity,
    priceUsd: t.priceUsd,
  };
}

/** Adds coins to a holding, creating it on the first buy. */
async function addToHolding(user: Types.ObjectId, quote: TradePrice, quantity: number, costCents: number) {
  const update = () =>
    Holding.updateOne(
      { user, coinId: quote.id },
      { $inc: { quantity, costCents }, $set: { symbol: quote.symbol, name: quote.name, image: quote.image } },
      { upsert: true }
    );
  try {
    await update();
  } catch (err) {
    // Two first buys of the same coin at once: one upsert wins the unique index, the other just retries as an update.
    if ((err as { code?: number }).code !== 11000) throw err;
    await update();
  }
}

/** Errors a trade route can answer with; anything else goes to the error handler. */
function trade(fn: (req: Request, res: Response) => Promise<unknown>) {
  return wrap(async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (!(err instanceof TradeError)) throw err;
      res.status(err.status).json({ error: err.message, code: err.code, ...err.extra });
    }
  });
}

export const portfolioRouter = Router();
portfolioRouter.use(requireUser);

/** Cash, coins held, and what they're worth now. */
portfolioRouter.get(
  "/",
  wrap(async (_req, res) => {
    res.json(await portfolio(userId(res), res.locals.user.balanceCents ?? 0));
  })
);

/** Spend `amount` dollars of wallet cash on a coin at the current price. */
portfolioRouter.post(
  "/buy",
  trade(async (req, res) => {
    const { coinId: id, amount: cents, expectedPrice: expected } = parse(buySchema, req);
    const quote = await priceFor(id, expected);
    const quantity = cents / 100 / quote.price;

    // Takes the cash only if the balance covers it, in one atomic step.
    const user = await User.findOneAndUpdate(
      { _id: userId(res), balanceCents: { $gte: cents } },
      { $inc: { balanceCents: -cents } },
      { new: true }
    );
    if (!user) throw new TradeError(400, "You don’t have enough cash in your wallet for that. Add money first.", "INSUFFICIENT_FUNDS");

    try {
      await addToHolding(user._id, quote, quantity, cents);
    } catch (err) {
      // Couldn't record the coins: give the cash back so nothing is lost.
      await User.updateOne({ _id: user._id }, { $inc: { balanceCents: cents } });
      throw err;
    }

    const t = await Transaction.create({
      user: user._id,
      type: "buy",
      amountCents: cents,
      balanceAfterCents: user.balanceCents,
      coinId: quote.id,
      symbol: quote.symbol,
      quantity,
      priceUsd: quote.price,
    });
    res.status(201).json({ transaction: transactionJson(t), portfolio: await portfolio(user._id, user.balanceCents) });
  })
);

/** Sell some (`quantity`) or all (`all: true`) of a coin at the current price; the proceeds go to wallet cash. */
portfolioRouter.post(
  "/sell",
  trade(async (req, res) => {
    const body = parse(sellSchema, req);
    const owner = userId(res);
    const holding = await Holding.findOne({ user: owner, coinId: body.coinId }).lean();
    if (!holding || holding.quantity <= 0) throw new TradeError(400, "You don’t own any of this coin.", "NO_HOLDING");

    const wanted = "all" in body ? holding.quantity : body.quantity;
    if (wanted > holding.quantity * (1 + 1e-9)) {
      const have = holding.quantity.toLocaleString("en-US", { maximumSignificantDigits: 8 });
      throw new TradeError(400, `You only have ${have} ${holding.symbol} to sell.`, "INSUFFICIENT_COINS");
    }
    const sellAll = wanted >= holding.quantity * SELL_ALL_SHARE;
    const quantity = sellAll ? holding.quantity : wanted;

    const quote = await priceFor(body.coinId, body.expectedPrice);
    // Rounded down to the cent, so we never pay out more than the coins are worth.
    const proceeds = Math.floor(quantity * quote.price * 100);
    if (!sellAll && proceeds < MIN_CENTS) {
      throw new TradeError(400, "The minimum sale is $1.00. To sell a smaller amount, sell all of it.");
    }
    const costRemoved = sellAll ? holding.costCents : Math.round((holding.costCents * quantity) / holding.quantity);

    // Matching the quantity we read makes this a compare-and-swap: if another trade changed the
    // holding in between, nothing is changed and the user is asked to try again.
    const match = { _id: holding._id, quantity: holding.quantity };
    const changed = sellAll
      ? await Holding.findOneAndDelete(match)
      : await Holding.findOneAndUpdate(match, { $inc: { quantity: -quantity, costCents: -costRemoved } });
    if (!changed) throw new TradeError(409, "Your holding just changed. Check it and try again.", "HOLDING_CHANGED");

    let user;
    try {
      user = await User.findByIdAndUpdate(owner, { $inc: { balanceCents: proceeds } }, { new: true });
      if (!user) throw new Error("User disappeared during a sale");
    } catch (err) {
      // Couldn't pay out: put the coins back.
      await addToHolding(owner, { ...quote, symbol: holding.symbol, name: holding.name, image: holding.image }, quantity, costRemoved);
      throw err;
    }

    const t = await Transaction.create({
      user: owner,
      type: "sell",
      amountCents: proceeds,
      balanceAfterCents: user.balanceCents,
      coinId: holding.coinId,
      symbol: holding.symbol,
      quantity,
      priceUsd: quote.price,
    });
    res.status(201).json({ transaction: transactionJson(t), portfolio: await portfolio(owner, user.balanceCents) });
  })
);
