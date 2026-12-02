import express from "express";
import path from "path";
import { errorHandler } from "./middleware/errorHandler";
import { authRouter } from "./routes/auth";

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "10kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", authRouter);

  // In production the same container serves the built React app.
  if (process.env.NODE_ENV === "production") {
    app.use(express.static(path.join(__dirname, "..", "public")));
  }

  app.use(errorHandler);
  return app;
}
