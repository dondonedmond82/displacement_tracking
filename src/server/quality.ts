import { z } from "zod";
import { COUNTRY_BOX } from "./reference";

const int = (min: number) => z.string().trim().regex(/^\d+$/, "must be a whole number")
  .transform(Number).pipe(z.number().int().min(min).max(2_000_000));
const decimal = z.string().trim().regex(/^-?\d+(\.\d+)?$/, "must be a decimal number").transform(Number);
const text = z.string().trim().min(1, "is missing").max(200);

/** Shape of one line of a KoboToolbox/ODK-style CSV export. */
export const recordSchema = z.object({
  _uuid: text,
  round: int(1),
  date: z.iso.date("must be a valid YYYY-MM-DD date"),
  site_code: text,
  site_name: text,
  site_type: z.enum(["camp", "host_community", "collective_centre"]),
  town_code: text,
  latitude: decimal,
  longitude: decimal,
  households: int(0),
  individuals: int(0),
  cause: z.enum(["conflict", "flood", "other"]),
  priority_need: text,
});
export type SurveyRecord = z.infer<typeof recordSchema>;

export type Severity = "error" | "warning"; // error: row rejected; warning: kept, to be reviewed
export interface Issue { rule: string; severity: Severity; message: string; params: Record<string, unknown> }

export const LIMITS = { minHouseholdSize: 2, maxHouseholdSize: 10, townKm: 40, movedKm: 2, changeFactor: 3 };

/** Rules that need only the record itself. */
export function checkRecord(r: SurveyRecord): Issue[] {
  const issues: Issue[] = [];
  const b = COUNTRY_BOX;
  if (r.latitude < b.minLat || r.latitude > b.maxLat || r.longitude < b.minLon || r.longitude > b.maxLon) {
    issues.push({ rule: "OUTSIDE_COUNTRY", severity: "error",
      message: `GPS point ${r.latitude}, ${r.longitude} is outside the country area`, params: { lat: r.latitude, lon: r.longitude } });
  }
  return [...issues, ...checkPopulation(r.households, r.individuals)];
}

export function checkPopulation(households: number, individuals: number): Issue[] {
  const issues: Issue[] = [];
  if (individuals < households) {
    issues.push({ rule: "FEWER_PEOPLE_THAN_HOUSEHOLDS", severity: "error",
      message: `${individuals} people for ${households} households`, params: { people: individuals, households } });
  } else if (households > 0) {
    const size = individuals / households;
    if (size < LIMITS.minHouseholdSize || size > LIMITS.maxHouseholdSize) {
      issues.push({ rule: "HOUSEHOLD_SIZE", severity: "warning",
        message: `Average household size is ${size.toFixed(1)}`, params: { size } });
    }
  } else if (individuals > 0) {
    issues.push({ rule: "HOUSEHOLD_SIZE", severity: "warning", message: "People recorded with no household", params: {} });
  }
  return issues;
}

/** Flags a population that rose or fell sharply since the previous assessment of the site. */
export function checkChange(previous: number, current: number): Issue | null {
  const high = Math.max(previous, current), low = Math.max(1, Math.min(previous, current));
  if (high < 100 || high / low < LIMITS.changeFactor) return null;
  return { rule: "SUDDEN_CHANGE", severity: "warning", message: `Population went from ${previous} to ${current}`, params: { from: previous, to: current } };
}
