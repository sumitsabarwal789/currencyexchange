import { Schema, model } from "mongoose";

const sessionSchema = new Schema({
  // SHA-256 of the cookie token, so a database leak doesn't hand out live sessions.
  tokenHash: { type: String, required: true, unique: true },
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  // MongoDB deletes the session once this time passes.
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export const Session = model("Session", sessionSchema);
