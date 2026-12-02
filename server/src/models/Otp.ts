import { Schema, model } from "mongoose";

export const OTP_PURPOSES = ["signup", "login"] as const;
export type OtpPurpose = (typeof OTP_PURPOSES)[number];

const otpSchema = new Schema({
  email: { type: String, required: true, lowercase: true, trim: true },
  purpose: { type: String, enum: OTP_PURPOSES, required: true },
  // SHA-256 of the 6-digit code; the code itself is never stored.
  codeHash: { type: String, required: true },
  // Sign-up only: the account is created from this once the email is verified.
  passwordHash: { type: String },
  attempts: { type: Number, default: 0 },
  sentAt: { type: Date, required: true },
  // MongoDB deletes the code once this time passes.
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

// One live code per email and purpose: requesting a new one replaces the old one.
otpSchema.index({ email: 1, purpose: 1 }, { unique: true });

export const Otp = model("Otp", otpSchema);
