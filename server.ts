import express from "express";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { createApp } from "./server/createApp";
import { getStorageMode } from "./server/storage";

dotenv.config();

const app = createApp();
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const isCompiledServer = Boolean(
    process.argv[1] && path.basename(process.argv[1]) === "server.cjs"
  );
  const distPath = path.resolve(process.cwd(), "dist");
  const useProductionStatic =
    process.env.NODE_ENV === "production" ||
    (isCompiledServer && fs.existsSync(path.join(distPath, "index.html")));

  if (!useProductionStatic) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `ওয়াইফাই টেক বিডি server running on http://0.0.0.0:${PORT} (${useProductionStatic ? "production" : "development"}, storage=${getStorageMode()})`
    );
  });

  server.on("error", (err) => {
    console.error("Server failed to listen:", err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
