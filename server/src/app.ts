import express from "express";
import path from "path";

export function createApp() {
  const app = express();

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // In production the same container serves the built React app.
  if (process.env.NODE_ENV === "production") {
    app.use(express.static(path.join(__dirname, "..", "public")));
  }

  return app;
}
