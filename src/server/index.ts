import { readFile } from "node:fs/promises";
import { createApp } from "./app";
import { openDb } from "./db";
import { importCsv } from "./importer";

const db = await openDb();
const [n] = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM import_batch");
if (n!.n === 0 && process.env.LOAD_DEMO !== "false") {
  const file = "synthetic_survey.csv";
  const r = await importCsv(db, file, await readFile(new URL(`../../data/${file}`, import.meta.url), "utf8"));
  console.log(`Demo data loaded: ${r.accepted} accepted, ${r.rejected} rejected, ${r.warnings} warnings`);
}
const port = Number(process.env.PORT ?? 3000);
createApp(db).listen(port, () => console.log(`Displacement tracking on http://localhost:${port}`));
