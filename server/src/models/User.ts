import { Schema, model } from "mongoose";

const userSchema = new Schema(
  {
    // Stored trimmed and lowercased, so "Ana@Mail.com" and "ana@mail.com" are the same account.
    // The unique index guarantees one account per email, even under simultaneous sign-ups.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    // Wallet balance in US cents. Whole numbers avoid floating-point rounding errors with money.
    balanceCents: { type: Number, default: 0, min: 0 },
    // Personal details, all optional and edited from the dashboard. Checked in routes/auth.ts.
    fullName: String,
    phone: String,
    /** "YYYY-MM-DD", kept as text so it never shifts a day across time zones. */
    dateOfBirth: String,
    address: {
      type: new Schema(
        { line1: String, line2: String, city: String, state: String, postalCode: String, country: String },
        { _id: false }
      ),
      default: undefined,
    },
  },
  { timestamps: true }
);

export const User = model("User", userSchema);
