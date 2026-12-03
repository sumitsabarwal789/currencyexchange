import { Schema, model } from "mongoose";

export const TRANSACTION_TYPES = ["deposit", "withdrawal", "buy", "sell"] as const;

const transactionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: TRANSACTION_TYPES, required: true },
    // Cash moved, in cents. A sell of a tiny leftover amount can be worth less than a cent, so 0 is allowed.
    amountCents: { type: Number, required: true, min: 0 },
    balanceAfterCents: { type: Number, required: true, min: 0 },
    // Buys and sells only.
    coinId: String,
    symbol: String,
    quantity: Number,
    /** The USD price per coin the trade filled at. */
    priceUsd: Number,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// The dashboard lists a user's newest transactions first.
transactionSchema.index({ user: 1, createdAt: -1 });

export const Transaction = model("Transaction", transactionSchema);
