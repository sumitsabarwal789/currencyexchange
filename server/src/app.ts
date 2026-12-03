import express from "express";
import path from "path";
import { errorHandler } from "./middleware/errorHandler";
import { authRouter } from "./routes/auth";
import { marketsRouter } from "./routes/markets";
import { portfolioRouter } from "./routes/portfolio";
import { walletRouter } from "./routes/wallet";

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "10kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/wallet", walletRouter);
  app.use("/api/markets", marketsRouter);
  app.use("/api/portfolio", portfolioRouter);

  // In production the same container serves the built React app.
  if (process.env.NODE_ENV === "production") {
    const publicDir = path.join(__dirname, "..", "public");
    app.use(express.static(publicDir));
    // Client-side pages such as /dashboard: serve the app and let React pick the page.
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(publicDir, "index.html")));
  }

  app.use(errorHandler);
  return app;
}
