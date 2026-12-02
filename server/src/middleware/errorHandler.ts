import type { NextFunction, Request, Response } from "express";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const status = (err as { status?: number }).status;
  // Client errors raised by Express itself, such as malformed JSON.
  if (status && status >= 400 && status < 500) {
    return res.status(status).json({ error: "The request couldn't be read. Try again." });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our side. Try again in a moment." });
}
