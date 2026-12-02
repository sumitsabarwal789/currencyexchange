import "dotenv/config";
import { createApp } from "./app";
import { connectDB } from "./config/db";
import { env } from "./config/env";

connectDB()
  .then(() => createApp().listen(env.port, () => console.log(`API listening on port ${env.port}`)))
  .catch((err) => {
    console.error("Could not connect to MongoDB", err);
    process.exit(1);
  });
