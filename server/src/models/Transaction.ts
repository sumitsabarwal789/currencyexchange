import { Schema, model } from "mongoose";

export const TRANSACTION_TYPES = ["deposit", "withdrawal"] as const;

const transactionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: TRANSACTION_TYPES, required: true },
    amountCents: { type: Number, required: true, min: 1 },
    balanceAfterCents: { type: Number, required: true, min: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// The dashboard lists a user's newest transactions first.
transactionSchema.index({ user: 1, createdAt: -1 });

export const Transaction = model("Transaction", transactionSchema);
