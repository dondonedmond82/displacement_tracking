import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createApp } from "./app";
import { ensureAdmin } from "./auth";
import { openDb } from "./db";
import { importCsv } from "./importer";

const port = Number(process.env.PORT ?? 3000), host = process.env.HOST ?? "127.0.0.1"; // this computer only, unless HOST is set
const server = createServer();
// The port is taken first: a second copy of the app then stops before it touches the data folder.
await new Promise<void>((ok) => {
  server.once("error", (e: NodeJS.ErrnoException) => {
    console.error(e.code === "EADDRINUSE" ? `Port ${port} is already in use. Is the app already running?` : e.message);
    process.exit(1);
  });
  server.listen(port, host, ok);
});

const starting = (_req: unknown, res: import("node:http").ServerResponse) => { res.writeHead(503, { "Retry-After": "2", Refresh: "2" }).end("Starting / Démarrage"); };
server.on("request", starting);
const db = await openDb(process.env.DATABASE_URL, process.env.DATA_DIR ?? fileURLToPath(new URL("../../.localdb", import.meta.url)));
await ensureAdmin(db);
const [n] = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM import_batch");
if (n!.n === 0 && process.env.LOAD_DEMO !== "false") {
  const file = "synthetic_survey.csv";
  const r = await importCsv(db, file, await readFile(new URL(`../../data/${file}`, import.meta.url), "utf8"));
  console.log(`Demo data loaded: ${r.accepted} accepted, ${r.rejected} rejected, ${r.warnings} warnings`);
}
server.off("request", starting).on("request", createApp(db));
console.log(`Displacement tracking on http://localhost:${port}`);
const [weak] = await db.query("SELECT 1 FROM app_user WHERE default_password");
if (weak) console.log("Warning: the default password admin / admin is still in use. Change it after you log in.");

for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, async () => { await db.close().catch(() => {}); process.exit(0); });
