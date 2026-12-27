import type { Db } from "./db";

export interface Filters { round: number; cause?: string; type?: string; admin1?: string }

const FROM = `FROM assessment a JOIN site s ON s.code = a.site_code JOIN town t ON t.code = s.town_code
              JOIN import_batch b ON b.id = a.batch_id`;
// $1 round is applied separately; a null filter matches everything.
const MATCH = `($1::text IS NULL OR a.cause = $1) AND ($2::text IS NULL OR s.type = $2)
               AND ($3::text IS NULL OR t.admin1 = $3)`;
const args = (f: Omit<Filters, "round">) => [f.cause ?? null, f.type ?? null, f.admin1 ?? null];

export async function options(db: Db) {
  const rounds = await db.query(
    `SELECT round, to_char(min(assessed_on), 'YYYY-MM-DD') AS start FROM assessment GROUP BY round ORDER BY round`);
  const admin1 = await db.query(
    `SELECT DISTINCT t.admin1 FROM site s JOIN town t ON t.code = s.town_code ORDER BY 1`);
  const towns = await db.query("SELECT name, ST_Y(geom) AS lat, ST_X(geom) AS lon FROM town ORDER BY name");
  return { rounds, admin1: admin1.map((r) => r.admin1), towns };
}

export async function siteRows(db: Db, f: Filters) {
  return db.query(
    `SELECT s.code, s.name, s.type, t.name AS town, t.admin1, a.round,
            to_char(a.assessed_on, 'YYYY-MM-DD') AS assessed_on, a.households, a.individuals, a.cause,
            a.priority_need, ST_Y(s.geom) AS latitude, ST_X(s.geom) AS longitude,
            a.submission_id, b.source_file, a.source_row
     ${FROM} WHERE ${MATCH} AND a.round = $4 ORDER BY a.individuals DESC, s.code`,
    [...args(f), f.round]);
}

export async function sitesGeoJson(db: Db, f: Filters) {
  const rows = await siteRows(db, f);
  return {
    type: "FeatureCollection" as const,
    features: rows.map(({ latitude, longitude, ...properties }) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [longitude, latitude] },
      properties,
    })),
  };
}

export async function trend(db: Db, f: Omit<Filters, "round">) {
  return db.query(
    `SELECT a.round, to_char(min(a.assessed_on), 'YYYY-MM-DD') AS start,
            sum(a.individuals)::int AS individuals, sum(a.households)::int AS households, count(*)::int AS sites
     ${FROM} WHERE ${MATCH} GROUP BY a.round ORDER BY a.round`, args(f));
}

/** People by round, prefecture, cause and site type, for the charts over time. */
export async function breakdown(db: Db, f: Omit<Filters, "round">) {
  return db.query(
    `SELECT a.round, t.admin1, a.cause, s.type, sum(a.individuals)::int AS individuals
     ${FROM} WHERE ${MATCH} GROUP BY 1, 2, 3, 4 ORDER BY 1, 2, 3, 4`, args(f));
}

/** One row per site and round, for the models. "flagged" marks figures that the quality checks want reviewed. */
export async function panel(db: Db, f: Omit<Filters, "round">) {
  return db.query(
    `SELECT s.code, s.name, a.round, to_char(a.assessed_on, 'YYYY-MM-DD') AS assessed_on, s.type, a.cause, a.households, a.individuals,
            EXISTS (SELECT 1 FROM quality_issue q WHERE q.batch_id = a.batch_id AND q.source_row = a.source_row
                    AND q.rule IN ('HOUSEHOLD_SIZE', 'SUDDEN_CHANGE')) AS flagged
     ${FROM} WHERE ${MATCH} ORDER BY s.code, a.round`, args(f));
}

/** Sites within a radius of a point, nearest first. */
export async function nearby(db: Db, lat: number, lon: number, km: number, round: number) {
  return db.query(
    `WITH p AS (SELECT ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography AS g)
     SELECT s.code, s.name, a.individuals, round((ST_Distance(s.geom::geography, p.g) / 1000)::numeric, 1)::float AS km
     FROM p, site s JOIN assessment a ON a.site_code = s.code AND a.round = $4
     WHERE ST_DWithin(s.geom::geography, p.g, $3 * 1000) ORDER BY km, s.code`, [lon, lat, km, round]);
}

/** Concentrations: at least 3 sites chained within the given distance (DBSCAN, in metres). */
export async function clusters(db: Db, f: Filters, km: number) {
  return db.query(
    `WITH pts AS (
       SELECT s.geom, a.individuals,
              ST_ClusterDBSCAN(ST_Transform(s.geom, 32634), $5::float8 * 1000, 3) OVER () AS cid
       ${FROM} WHERE ${MATCH} AND a.round = $4)
     SELECT cid + 1 AS cluster, count(*)::int AS sites, sum(individuals)::int AS individuals,
            ST_Y(ST_Centroid(ST_Collect(geom))) AS lat, ST_X(ST_Centroid(ST_Collect(geom))) AS lon
     FROM pts WHERE cid IS NOT NULL GROUP BY cid ORDER BY individuals DESC`, [...args(f), f.round, km]);
}

export async function issues(db: Db) {
  return db.query(
    `SELECT q.rule, q.severity, q.message, q.params, q.site_code, q.source_row, b.source_file
     FROM quality_issue q JOIN import_batch b ON b.id = q.batch_id
     ORDER BY q.severity, q.batch_id, q.source_row LIMIT 500`);
}

/** CSV text. Cells that a spreadsheet would run as a formula are neutralised. */
export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const cell = (v: unknown) => {
    let s = String(v ?? "");
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const cols = Object.keys(rows[0]!);
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n") + "\r\n";
}
