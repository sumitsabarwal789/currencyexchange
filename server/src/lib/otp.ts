import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { Otp, type OtpPurpose } from "../models/Otp";
import { sendOtpEmail } from "./mailer";

export const OTP_TTL_MS = 10 * 60 * 1000; // a code works for 10 minutes
export const RESEND_COOLDOWN_MS = 60 * 1000; // at most one email a minute per address and purpose
export const MAX_ATTEMPTS = 5; // wrong guesses before the code is thrown away

const hashCode = (code: string) => createHash("sha256").update(code).digest();
const secondsUntil = (ms: number) => Math.max(1, Math.ceil(ms / 1000));

export interface Challenge {
  email: string;
  purpose: OtpPurpose;
  expiresInSeconds: number;
  resendInSeconds: number;
}

/**
 * Emails a fresh code unless one went out less than a minute ago, in which case the
 * existing code stays valid. For sign-up, the latest password is kept either way.
 */
export async function issueOtp(
  email: string,
  purpose: OtpPurpose,
  passwordHash?: string
): Promise<{ sent: boolean; challenge: Challenge }> {
  const now = Date.now();
  const existing = await Otp.findOne({ email, purpose, expiresAt: { $gt: new Date(now) } });

  if (existing && now - existing.sentAt.getTime() < RESEND_COOLDOWN_MS) {
    if (passwordHash) {
      existing.passwordHash = passwordHash;
      await existing.save();
    }
    return {
      sent: false,
      challenge: {
        email,
        purpose,
        expiresInSeconds: secondsUntil(existing.expiresAt.getTime() - now),
        resendInSeconds: secondsUntil(existing.sentAt.getTime() + RESEND_COOLDOWN_MS - now),
      },
    };
  }

  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await Otp.findOneAndUpdate(
    { email, purpose },
    {
      codeHash: hashCode(code).toString("hex"),
      passwordHash: passwordHash ?? existing?.passwordHash,
      attempts: 0,
      sentAt: new Date(now),
      expiresAt: new Date(now + OTP_TTL_MS),
    },
    { upsert: true }
  );

  try {
    await sendOtpEmail(email, code, purpose, OTP_TTL_MS / 60_000);
  } catch (err) {
    // The email never arrived, so don't leave a code (or a cooldown) behind.
    await Otp.deleteOne({ email, purpose });
    throw err;
  }

  return {
    sent: true,
    challenge: {
      email,
      purpose,
      expiresInSeconds: OTP_TTL_MS / 1000,
      resendInSeconds: RESEND_COOLDOWN_MS / 1000,
    },
  };
}

export async function hasPendingOtp(email: string, purpose: OtpPurpose) {
  return Boolean(await Otp.exists({ email, purpose, expiresAt: { $gt: new Date() } }));
}

type VerifyResult =
  | { ok: true; passwordHash?: string | null }
  | { ok: false; error: string };

/** Checks a code and, if it matches, uses it up so it can't be used again. */
export async function verifyOtp(email: string, purpose: OtpPurpose, code: string): Promise<VerifyResult> {
  const doc = await Otp.findOne({ email, purpose });
  if (!doc || doc.expiresAt.getTime() <= Date.now()) {
    return { ok: false, error: "This code has expired. Request a new one." };
  }

  const expected = Buffer.from(doc.codeHash, "hex");
  if (!timingSafeEqual(hashCode(code), expected)) {
    const updated = await Otp.findByIdAndUpdate(doc._id, { $inc: { attempts: 1 } }, { new: true });
    const left = MAX_ATTEMPTS - (updated?.attempts ?? MAX_ATTEMPTS);
    if (left <= 0) {
      await Otp.deleteOne({ _id: doc._id });
      return { ok: false, error: "Too many incorrect codes. Go back and submit the form again to get a new code." };
    }
    return { ok: false, error: `That code is incorrect. ${left} ${left === 1 ? "try" : "tries"} left.` };
  }

  // Delete atomically so two simultaneous requests can't both use the same code.
  const consumed = await Otp.findOneAndDelete({ _id: doc._id, codeHash: doc.codeHash });
  if (!consumed) return { ok: false, error: "This code has expired. Request a new one." };
  return { ok: true, passwordHash: consumed.passwordHash };
}
