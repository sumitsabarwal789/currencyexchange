import { Router, type Request, type Response } from "express";
import type { Types } from "mongoose";
import { z } from "zod";
import { dollarsToCents, userId, wrap } from "../lib/money";
import { requireUser } from "../middleware/requireUser";
import { Transaction } from "../models/Transaction";
import { User } from "../models/User";

const amountSchema = z.object({ amount: dollarsToCents });

async function summary(id: Types.ObjectId, balanceCents: number) {
  const transactions = await Transaction.find({ user: id }).sort({ createdAt: -1 }).limit(10).lean();
  return {
    balanceCents,
    transactions: transactions.map((t) => ({
      id: String(t._id),
      type: t.type,
      amountCents: t.amountCents,
      balanceAfterCents: t.balanceAfterCents,
      createdAt: t.createdAt,
      ...(t.coinId ? { coinId: t.coinId, symbol: t.symbol, quantity: t.quantity, priceUsd: t.priceUsd } : {}),
    })),
  };
}

function parseAmount(req: Request, res: Response) {
  const result = amountSchema.safeParse(req.body ?? {});
  if (result.success) return result.data.amount;
  res.status(400).json({ error: result.error.issues[0]?.message ?? "Enter a valid amount." });
  return null;
}

export const walletRouter = Router();
walletRouter.use(requireUser);

walletRouter.get(
  "/",
  wrap(async (_req, res) => {
    res.json(await summary(userId(res), res.locals.user.balanceCents ?? 0));
  })
);

walletRouter.post(
  "/deposit",
  wrap(async (req, res) => {
    const cents = parseAmount(req, res);
    if (cents === null) return;

    const user = await User.findByIdAndUpdate(userId(res), { $inc: { balanceCents: cents } }, { new: true });
    if (!user) return res.status(401).json({ error: "Your session has ended. Log in again." });

    await Transaction.create({ user: user._id, type: "deposit", amountCents: cents, balanceAfterCents: user.balanceCents });
    res.status(201).json(await summary(user._id, user.balanceCents));
  })
);

walletRouter.post(
  "/withdraw",
  wrap(async (req, res) => {
    const cents = parseAmount(req, res);
    if (cents === null) return;

    // Only subtracts if the balance covers it, in one atomic step, so two withdrawals at once can't overdraw.
    const user = await User.findOneAndUpdate(
      { _id: userId(res), balanceCents: { $gte: cents } },
      { $inc: { balanceCents: -cents } },
      { new: true }
    );
    if (!user) {
      return res.status(400).json({ error: "You don’t have enough money in your wallet for that withdrawal.", code: "INSUFFICIENT_FUNDS" });
    }

    await Transaction.create({ user: user._id, type: "withdrawal", amountCents: cents, balanceAfterCents: user.balanceCents });
    res.status(201).json(await summary(user._id, user.balanceCents));
  })
);
