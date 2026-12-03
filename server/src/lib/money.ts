import type { NextFunction, Request, Response } from "express";
import type { Types } from "mongoose";
import { z } from "zod";

export const MIN_CENTS = 100; // $1.00
export const MAX_CENTS = 1_000_000; // $10,000.00 per transaction

/**
 * A dollar amount typed by the user, turned into whole cents.
 * Sent as a string ("25" or "25.50") so it can be checked for at most 2 decimal places without float errors.
 */
export const dollarsToCents = z
  .string({ required_error: "Enter an amount.", invalid_type_error: "Enter an amount." })
  .trim()
  .regex(/^\d{1,7}(\.\d{1,2})?$/, "Enter an amount in dollars and cents, like 25 or 25.50.")
  .transform((value) => {
    const [dollars, cents = ""] = value.split(".");
    return Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
  })
  .refine((cents) => cents >= MIN_CENTS, "The minimum is $1.00.")
  .refine((cents) => cents <= MAX_CENTS, "The maximum is $10,000.00 at a time.");

type Handler = (req: Request, res: Response) => Promise<unknown>;
/** Sends errors from an async route to the error handler. */
export const wrap = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => {
  fn(req, res).catch(next);
};

/** The logged-in user's id (routes behind requireUser). */
export const userId = (res: Response) => res.locals.user._id as Types.ObjectId;
