import { Router, type NextFunction, type Request, type Response } from "express";
import type { Types } from "mongoose";
import { z } from "zod";
import { requireUser } from "../middleware/requireUser";
import { Transaction } from "../models/Transaction";
import { User } from "../models/User";

const MIN_CENTS = 100; // $1.00
const MAX_CENTS = 1_000_000; // $10,000.00 per transaction

// Sent as a string ("25" or "25.50") so it can be checked for at most 2 decimal places without float errors.
const amountSchema = z.object({
  amount: z
    .string({ required_error: "Enter an amount.", invalid_type_error: "Enter an amount." })
    .trim()
    .regex(/^\d{1,7}(\.\d{1,2})?$/, "Enter an amount in dollars and cents, like 25 or 25.50.")
    .transform((value) => {
      const [dollars, cents = ""] = value.split(".");
      return Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
    })
    .refine((cents) => cents >= MIN_CENTS, "The minimum is $1.00.")
    .refine((cents) => cents <= MAX_CENTS, "The maximum is $10,000.00 at a time."),
});

type Handler = (req: Request, res: Response) => Promise<unknown>;
const wrap = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => {
  fn(req, res).catch(next);
};

const userId = (res: Response) => res.locals.user._id as Types.ObjectId;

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
