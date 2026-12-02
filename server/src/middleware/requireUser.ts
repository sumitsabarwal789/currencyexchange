import type { NextFunction, Request, Response } from "express";
import { currentUser } from "../lib/session";

/** Rejects requests without a valid session; otherwise puts the user on res.locals.user. */
export function requireUser(req: Request, res: Response, next: NextFunction) {
  currentUser(req)
    .then((user) => {
      if (!user) return res.status(401).json({ error: "Your session has ended. Log in again." });
      res.locals.user = user;
      next();
    })
    .catch(next);
}
