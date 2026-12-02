import { Schema, model } from "mongoose";

const userSchema = new Schema(
  {
    // Stored trimmed and lowercased, so "Ana@Mail.com" and "ana@mail.com" are the same account.
    // The unique index guarantees one account per email, even under simultaneous sign-ups.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    // Wallet balance in US cents. Whole numbers avoid floating-point rounding errors with money.
    balanceCents: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

export const User = model("User", userSchema);
