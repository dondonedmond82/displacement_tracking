import { createHash } from "node:crypto";
import { parse } from "csv-parse/sync";
import { AppError } from "./auth";
import type { Db } from "./db";
import { logChange } from "./records";
import { checkChange, checkRecord, LIMITS, recordSchema, type Issue, type SurveyRecord } from "./quality";

export interface ImportResult { batchId: number; total: number; accepted: number; rejected: number; warnings: number }
const fail = (code: string, message: string, params = {}) => new AppError(422, code, message, params);

export async function importCsv(db: Db, sourceFile: string, content: string, user?: string): Promise<ImportResult> {
  const sha256 = createHash("sha256").update(content).digest("hex");
  let raw: { record: Record<string, string>; info: { lines: number } }[];
  try {
    // Excel uses ";" instead of "," in many countries, France included.
    const firstLine = content.split(/\r?\n/, 1)[0]!;
    const delimiter = firstLine.includes(";") ? ";" : ",";
    raw = parse(content, { delimiter, columns: true, bom: true, skip_empty_lines: true, info: true }) as any;
  } catch (e) {
    throw fail("not_csv", `The file is not a valid CSV: ${(e as Error).message}`);
  }
  if (!raw.length) throw fail("empty_file", "The file has no data rows");
  const missing = Object.keys(recordSchema.shape).filter((c) => !(c in raw[0]!.record));
  if (missing.length) throw fail("missing_columns", `Missing columns: ${missing.join(", ")}`, { columns: missing.join(", ") });

  return db.transaction(async (tx) => {
    const [batch] = await tx.query<{ id: number }>(
      `INSERT INTO import_batch (source_file, sha256, rows_total) VALUES ($1, $2, $3)
       ON CONFLICT (sha256) DO NOTHING RETURNING id`, [sourceFile, sha256, raw.length]);
    if (!batch) throw fail("already_imported", "This file has already been imported");

    let accepted = 0, warnings = 0;
    const log = async (row: number, id: string | undefined, site: string | undefined, i: Issue) => {
      if (i.severity === "warning") warnings++;
      await tx.query(
        `INSERT INTO quality_issue (batch_id, source_row, submission_id, site_code, rule, severity, message, params)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
        [batch.id, row, id || null, site || null, i.rule, i.severity, i.message, JSON.stringify(i.params)]);
    };

    // Rounds are processed in order so that each one is compared with the round before it.
    const rows = raw.map((r) => ({ line: r.info.lines, raw: r.record, parsed: recordSchema.safeParse(r.record) }));
    rows.sort((a, b) => (a.parsed.data?.round ?? 0) - (b.parsed.data?.round ?? 0) || a.line - b.line);

    for (const { line, raw: source, parsed } of rows) {
      if (!parsed.success) {
        const message = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
        await log(line, source._uuid, source.site_code, { rule: "INVALID_FIELD", severity: "error", message,
          params: { fields: [...new Set(parsed.error.issues.map((i) => i.path.join(".")))].join(", ") } });
        continue;
      }
      const r = parsed.data;
      const issues = [...checkRecord(r), ...(await checkAgainstDatabase(tx, r))];
      const errors = issues.filter((i) => i.severity === "error");
      // A rejected row is logged with its errors only; warnings on it would be noise.
      for (const i of errors.length ? errors : issues) await log(line, r._uuid, r.site_code, i);
      if (errors.length) continue;

      // The first recorded position is kept; a later move is reported as a warning.
      await tx.query(
        `INSERT INTO site (code, name, type, town_code, geom)
         VALUES ($1, $2, $3, $4, ST_SetSRID(ST_MakePoint($5, $6), 4326)) ON CONFLICT (code) DO NOTHING`,
        [r.site_code, r.site_name, r.site_type, r.town_code, r.longitude, r.latitude]);
      await tx.query(
        `INSERT INTO assessment (submission_id, site_code, round, assessed_on, households, individuals,
                                 cause, priority_need, batch_id, source_row)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [r._uuid, r.site_code, r.round, r.date, r.households, r.individuals, r.cause, r.priority_need, batch.id, line]);
      accepted++;
    }
    const rejected = raw.length - accepted;
    await tx.query("UPDATE import_batch SET rows_accepted = $1, rows_rejected = $2 WHERE id = $3",
      [accepted, rejected, batch.id]);
    if (user) await logChange(tx, user, "import", sourceFile, null, null, { accepted, rejected });
    return { batchId: batch.id, total: raw.length, accepted, rejected, warnings };
  });
}

/** Rules that compare the record with stored data, including the PostGIS distance checks. */
async function checkAgainstDatabase(tx: { query: Db["query"] }, r: SurveyRecord): Promise<Issue[]> {
  const issues: Issue[] = [];
  const [c] = await tx.query<any>(
    `WITH p AS (SELECT ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography AS g)
     SELECT
       EXISTS (SELECT 1 FROM assessment WHERE submission_id = $3) AS dup_id,
       EXISTS (SELECT 1 FROM assessment WHERE site_code = $4 AND round = $5) AS dup_round,
       (SELECT ST_Distance(t.geom::geography, p.g) / 1000 FROM town t WHERE t.code = $6) AS town_km,
       (SELECT ST_Distance(s.geom::geography, p.g) / 1000 FROM site s WHERE s.code = $4) AS moved_km,
       (SELECT individuals FROM assessment WHERE site_code = $4 AND round < $5 ORDER BY round DESC LIMIT 1) AS previous
     FROM p`,
    [r.longitude, r.latitude, r._uuid, r.site_code, r.round, r.town_code]);
  if (c.dup_id) issues.push({ rule: "DUPLICATE_SUBMISSION", severity: "error", message: "Submission already recorded", params: {} });
  else if (c.dup_round) issues.push({ rule: "DUPLICATE_SITE_ROUND", severity: "error",
    message: `Site already assessed in round ${r.round}`, params: { round: r.round } });
  if (c.town_km === null) issues.push({ rule: "UNKNOWN_TOWN", severity: "error", message: `Unknown town code ${r.town_code}`, params: { town: r.town_code } });
  else if (c.town_km > LIMITS.townKm) issues.push({ rule: "FAR_FROM_TOWN", severity: "warning",
    message: `Point is ${Math.round(c.town_km)} km from the declared town`, params: { km: c.town_km } });
  if (c.moved_km !== null && c.moved_km > LIMITS.movedKm) issues.push({ rule: "SITE_MOVED", severity: "warning",
    message: `Point is ${c.moved_km.toFixed(1)} km from the site's recorded position`, params: { km: c.moved_km } });
  if (c.previous !== null) {
    const change = checkChange(c.previous, r.individuals);
    if (change) issues.push(change);
  }
  return issues;
}
