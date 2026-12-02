import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import type { Types } from "mongoose";
import { env } from "../config/env";
import { Session } from "../models/Session";
import { User } from "../models/User";

const COOKIE_NAME = "sid";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function readToken(req: Request) {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE_NAME) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export async function startSession(res: Response, userId: Types.ObjectId) {
  const token = randomBytes(32).toString("base64url");
  await Session.create({ tokenHash: hashToken(token), user: userId, expiresAt: new Date(Date.now() + MAX_AGE_MS) });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.cookieSecure,
    maxAge: MAX_AGE_MS,
    path: "/",
  });
}

/** The signed-in user for this request, or null. */
export async function currentUser(req: Request) {
  const token = readToken(req);
  if (!token) return null;
  const session = await Session.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  return User.findById(session.user);
}

export async function endSession(req: Request, res: Response) {
  const token = readToken(req);
  if (token) await Session.deleteOne({ tokenHash: hashToken(token) });
  res.clearCookie(COOKIE_NAME, { path: "/" });
}
