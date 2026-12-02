import mongoose from "mongoose";
import { env } from "./env";

export async function connectDB() {
  await mongoose.connect(env.mongoUri);
  // Build indexes now (including the unique email index) so duplicates are rejected from the first request.
  await mongoose.connection.syncIndexes();
  console.log("MongoDB connected");
}
