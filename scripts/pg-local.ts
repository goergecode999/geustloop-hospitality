import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const port = Number(process.env.EMBEDDED_PG_PORT || 5433);
const host = process.env.EMBEDDED_PG_HOST || "127.0.0.1";
const dataDir = path.resolve(
  process.cwd(),
  process.env.EMBEDDED_PG_DATA_DIR || "./data/pgdata"
);

fs.mkdirSync(dataDir, { recursive: true });

async function main() {
  const db = new PGlite(dataDir);
  await db.waitReady;

  const server = new PGLiteSocketServer({
    db,
    host,
    port,
    maxConnections: 64,
    idleTimeout: 0,
  });

  await server.start();
  console.log(`[GuestLoop PG] Embedded PostgreSQL wire-protocol server ready at ${host}:${port}`);
  console.log(`[GuestLoop PG] Data directory: ${dataDir}`);

  const shutdown = async (signal: string) => {
    console.log(`[GuestLoop PG] Received ${signal}, shutting down cleanly...`);
    try {
      await server.stop();
      await db.close();
    } catch (err) {
      console.error("[GuestLoop PG] Error during shutdown:", err);
    }
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error("[GuestLoop PG] Failed to start:", err);
  process.exit(1);
});
