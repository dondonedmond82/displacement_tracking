import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { openDb } from "./db";
import { importCsv } from "./importer";

const path = process.argv[2];
if (!path || !process.env.DATABASE_URL) {
  console.error("Usage: DATABASE_URL=postgres://... npm run import -- <file.csv>");
  process.exit(1);
}
const db = await openDb();
try {
  console.log(await importCsv(db, basename(path), await readFile(path, "utf8")));
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
} finally {
  await db.close();
}
