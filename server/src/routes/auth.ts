import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { issueOtp, hasPendingOtp, verifyOtp } from "../lib/otp";
import { hashPassword, verifyPassword } from "../lib/password";
import { currentUser, endSession, startSession } from "../lib/session";
import { OTP_PURPOSES } from "../models/Otp";
import { User } from "../models/User";

const email = z
  .string({ required_error: "Enter your email." })
  .trim()
  .toLowerCase()
  .min(1, "Enter your email.")
  .max(254, "That email is too long.")
  .email("Enter a valid email, like name@example.com.");

const signUpSchema = z.object({
  email,
  password: z
    .string({ required_error: "Enter a password." })
    .min(8, "Use at least 8 characters for your password.")
    .max(128, "Use 128 characters or fewer for your password."),
});

const signInSchema = z.object({
  email,
  password: z.string({ required_error: "Enter your password." }).min(1, "Enter your password.").max(128),
});

const purpose = z.enum(OTP_PURPOSES);

const verifySchema = z.object({
  email,
  purpose,
  code: z
    .string({ required_error: "Enter the 6-digit code from your email." })
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code from your email."),
});

const resendSchema = z.object({ email, purpose });

const DUPLICATE_EMAIL = "An account with this email already exists. Log in instead.";
const BAD_CREDENTIALS = "Incorrect email or password.";

type Handler = (req: Request, res: Response) => Promise<unknown>;
const wrap = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => {
  fn(req, res).catch(next);
};

const publicUser = (user: { _id: unknown; email: string; createdAt: Date }) => ({
  id: String(user._id),
  email: user.email,
  createdAt: user.createdAt,
});

function parse<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, req: Request, res: Response): T | null {
  const result = schema.safeParse(req.body ?? {});
  if (result.success) return result.data;
  res.status(400).json({ error: result.error.issues[0]?.message ?? "Check the form and try again." });
  return null;
}

const isDuplicateKey = (err: unknown) => (err as { code?: number }).code === 11000;

export const authRouter = Router();

/** Step 1 of sign-up: check the email is free, then email a code. No account exists until the code is verified. */
authRouter.post(
  "/signup",
  wrap(async (req, res) => {
    const body = parse(signUpSchema, req, res);
    if (!body) return;

    if (await User.exists({ email: body.email })) {
      return res.status(409).json({ error: DUPLICATE_EMAIL, code: "EMAIL_TAKEN" });
    }

    const { challenge } = await issueOtp(body.email, "signup", await hashPassword(body.password));
    res.status(202).json({ otp: challenge });
  })
);

/** Step 1 of log-in: check the password, then email a code. */
authRouter.post(
  "/login",
  wrap(async (req, res) => {
    const body = parse(signInSchema, req, res);
    if (!body) return;

    const user = await User.findOne({ email: body.email });
    if (!user) {
      await hashPassword(body.password); // take as long as a real check, so timing doesn't reveal which emails exist
      return res.status(401).json({ error: BAD_CREDENTIALS });
    }
    if (!(await verifyPassword(body.password, user.passwordHash))) {
      return res.status(401).json({ error: BAD_CREDENTIALS });
    }

    const { challenge } = await issueOtp(body.email, "login");
    res.status(202).json({ otp: challenge });
  })
);

/** Step 2 for both: the code from the email creates the account (sign-up) and starts the session. */
authRouter.post(
  "/verify-otp",
  wrap(async (req, res) => {
    const body = parse(verifySchema, req, res);
    if (!body) return;

    const result = await verifyOtp(body.email, body.purpose, body.code);
    if (!result.ok) return res.status(400).json({ error: result.error });

    if (body.purpose === "signup") {
      if (!result.passwordHash) return res.status(400).json({ error: "This code has expired. Request a new one." });
      try {
        const user = await User.create({ email: body.email, passwordHash: result.passwordHash });
        await startSession(res, user._id);
        return res.status(201).json({ user: publicUser(user) });
      } catch (err) {
        // The same email was verified twice at once: the unique index lets only one account through.
        if (isDuplicateKey(err)) return res.status(409).json({ error: DUPLICATE_EMAIL, code: "EMAIL_TAKEN" });
        throw err;
      }
    }

    const user = await User.findOne({ email: body.email });
    if (!user) return res.status(401).json({ error: BAD_CREDENTIALS });
    await startSession(res, user._id);
    res.json({ user: publicUser(user) });
  })
);

/** Send a new code. Only works after step 1, so it can't be used to email arbitrary addresses. */
authRouter.post(
  "/resend-otp",
  wrap(async (req, res) => {
    const body = parse(resendSchema, req, res);
    if (!body) return;

    if (!(await hasPendingOtp(body.email, body.purpose))) {
      return res.status(400).json({ error: "This code has expired. Go back and submit the form again.", code: "OTP_GONE" });
    }

    const { sent, challenge } = await issueOtp(body.email, body.purpose);
    if (!sent) {
      return res.status(429).json({
        error: `Wait ${challenge.resendInSeconds} seconds before asking for another code.`,
        otp: challenge,
      });
    }
    res.status(202).json({ otp: challenge });
  })
);

authRouter.post(
  "/logout",
  wrap(async (req, res) => {
    await endSession(req, res);
    res.status(204).end();
  })
);

authRouter.get(
  "/me",
  wrap(async (req, res) => {
    const user = await currentUser(req);
    res.json({ user: user ? publicUser(user) : null });
  })
);
