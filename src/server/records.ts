import { z } from "zod";
import { AppError } from "./auth";
import type { Db, Queryable } from "./db";
import { checkChange, checkPopulation } from "./quality";

const POPULATION_RULES = "('HOUSEHOLD_SIZE', 'SUDDEN_CHANGE')";
const count = z.number().int().min(0).max(2_000_000);
const edit = z.object({ assessed_on: z.iso.date(), households: count, individuals: count, cause: z.enum(["conflict", "flood", "other"]),
  priority_need: z.string().trim().min(1).max(200) });
const COLUMNS = `site_code, round, batch_id, source_row, to_char(assessed_on, 'YYYY-MM-DD') AS assessed_on, households, individuals, cause, priority_need`;

/** After an edit, the population checks of the whole site are worked out again. */
async function recheck(tx: Queryable, site: string) {
  await tx.query(`DELETE FROM quality_issue q USING assessment a WHERE a.site_code = $1 AND q.batch_id = a.batch_id
                  AND q.source_row = a.source_row AND q.rule IN ${POPULATION_RULES}`, [site]);
  const rows = await tx.query("SELECT * FROM assessment WHERE site_code = $1 ORDER BY round", [site]);
  for (const [i, r] of rows.entries()) {
    const change = i ? checkChange(rows[i - 1]!.individuals, r.individuals) : null;
    for (const q of [...checkPopulation(r.households, r.individuals), ...(change ? [change] : [])]) await tx.query(
      `INSERT INTO quality_issue (batch_id, source_row, submission_id, site_code, rule, severity, message, params) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
      [r.batch_id, r.source_row, r.submission_id, site, q.rule, q.severity, q.message, JSON.stringify(q.params)]);
  }
}

export async function logChange(tx: Queryable, user: string, action: "import" | "update" | "delete", subject: string, round: number | null, before: unknown, after: unknown) {
  await tx.query("INSERT INTO change_log (username, action, subject, round, before, after) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)",
    [user, action, subject, round, before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null]);
}
const figures = (r: any) => ({ assessed_on: r.assessed_on, households: r.households, individuals: r.individuals, cause: r.cause, priority_need: r.priority_need });

async function find(tx: Queryable, id: string) {
  const [row] = await tx.query(`SELECT ${COLUMNS} FROM assessment WHERE submission_id = $1 FOR UPDATE`, [id]);
  if (!row) throw new AppError(404, "not_found", "Not found.");
  return row;
}

export async function updateAssessment(db: Db, user: string, id: string, body: unknown) {
  const v = edit.parse(body);
  if (v.individuals < v.households) throw new AppError(422, "fewer_people", "There cannot be fewer people than households.");
  await db.transaction(async (tx) => {
    const old = await find(tx, id);
    await tx.query("UPDATE assessment SET assessed_on = $2, households = $3, individuals = $4, cause = $5, priority_need = $6 WHERE submission_id = $1",
      [id, v.assessed_on, v.households, v.individuals, v.cause, v.priority_need]);
    await recheck(tx, old.site_code);
    await logChange(tx, user, "update", old.site_code, old.round, figures(old), v);
  });
}

export async function deleteAssessment(db: Db, user: string, id: string) {
  await db.transaction(async (tx) => {
    const old = await find(tx, id);
    await tx.query("DELETE FROM quality_issue WHERE batch_id = $1 AND source_row = $2", [old.batch_id, old.source_row]);
    await tx.query("DELETE FROM assessment WHERE submission_id = $1", [id]);
    await recheck(tx, old.site_code);
    await logChange(tx, user, "delete", old.site_code, old.round, figures(old), null);
  });
}

export const changes = (db: Db) => db.query(
  "SELECT changed_at, username, action, subject, round, before, after FROM change_log ORDER BY id DESC LIMIT 200");
