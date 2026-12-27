import { readFile } from "node:fs/promises";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";
import { TOWNS } from "./reference";

export type Row = Record<string, any>;
export interface Queryable {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
}
export interface Db extends Queryable {
  /** Runs fn in a transaction: everything is saved, or nothing is. */
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** PostgreSQL/PostGIS server, used when DATABASE_URL is set. */
function openServer(url: string): Db {
  const pool = new pg.Pool({ connectionString: url });
  return {
    query: async (sql, params) => (await pool.query(sql, params)).rows as any,
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn({ query: async (s, p) => (await client.query(s, p)).rows as any });
        await client.query("COMMIT");
        return result;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

/** Embedded PostGIS: kept in a folder, or in memory for the tests. */
async function openEmbedded(folder?: string): Promise<Db> {
  const lite = await PGlite.create({ ...(folder ? { dataDir: folder } : {}), extensions: { postgis } });
  return {
    query: async (sql, params) => (await lite.query(sql, params as any[])).rows as any,
    transaction: (fn) =>
      lite.transaction((tx) =>
        fn({ query: async (s, p) => (await tx.query(s, p as any[])).rows as any }),
      ) as any,
    close: () => lite.close(),
  };
}

export async function openDb(url = process.env.DATABASE_URL, folder?: string): Promise<Db> {
  const db = url ? openServer(url) : await openEmbedded(folder);
  const schema = await readFile(new URL("../../db/schema.sql", import.meta.url), "utf8");
  const statements = schema.replace(/--.*$/gm, "").split(";").map((s) => s.trim()).filter(Boolean);
  for (const s of statements) await db.query(s);
  for (const t of TOWNS) {
    await db.query(
      `INSERT INTO town VALUES ($1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326))
       ON CONFLICT (code) DO NOTHING`,
      [t.code, t.name, t.admin1, t.lon, t.lat],
    );
  }
  return db;
}
