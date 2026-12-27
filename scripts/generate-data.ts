/** Writes data/synthetic_survey.csv: invented sites and figures, with deliberate errors for the quality checks. */
import { writeFileSync } from "node:fs";
import { TOWNS } from "../src/server/reference";

let seed = 2023;
const rnd = () => { // mulberry32: same file on every run
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]!;
const header = "_uuid,round,date,site_code,site_name,site_type,town_code,latitude,longitude,households,individuals,cause,priority_need";
type R = Record<string, string | number>;
const rows: R[] = [];
let id = 0;

for (const town of TOWNS) {
  const count = 3 + Math.floor(rnd() * 3);
  for (let s = 1; s <= count; s++) {
    const angle = rnd() * 2 * Math.PI, dist = 0.02 + rnd() * 0.12;
    const site = {
      site_code: `${town.code}-${String(s).padStart(2, "0")}`, site_name: `Demo site ${town.name} ${s}`,
      site_type: pick(["camp", "host_community", "collective_centre"] as const), town_code: town.code,
      latitude: +(town.lat + Math.sin(angle) * dist).toFixed(5), longitude: +(town.lon + Math.cos(angle) * dist).toFixed(5),
    };
    const cause = rnd() < 0.7 ? "conflict" : rnd() < 0.75 ? "flood" : "other";
    let households = 60 + Math.floor(rnd() * 900);
    const size = 4.3 + rnd() * 1.4;
    for (let round = 1; round <= 12; round++) {
      const rainy = cause === "flood" && round >= 7 && round <= 10 ? 1.18 : 1;
      households = Math.max(15, Math.round(households * (0.9 + rnd() * 0.19) * rainy));
      rows.push({
        _uuid: `demo-${String(++id).padStart(5, "0")}`, round,
        date: `2023-${String(round).padStart(2, "0")}-${String(5 + Math.floor(rnd() * 15)).padStart(2, "0")}`,
        ...site, households, individuals: Math.round(households * size), cause,
        priority_need: pick(["water", "food", "shelter", "health", "protection"]),
      });
    }
  }
}
rows.sort((a, b) => Number(a.round) - Number(b.round) || String(a.site_code).localeCompare(String(b.site_code)));

// Deliberate errors
const at = (i: number) => rows[i]!;
[at(60).latitude, at(60).longitude] = [at(60).longitude!, at(60).latitude!];
at(110).households = "";
at(150).date = "2023-13-02";
at(200).individuals = Number(at(200).individuals) * 10;
at(260).latitude = +(Number(at(260).latitude) + 0.6).toFixed(5);
at(310).individuals = Math.floor(Number(at(310).households) / 2);
rows.splice(341, 0, { ...at(340) });
rows.splice(401, 0, { ...at(400), _uuid: "demo-repeat-1" });

writeFileSync(new URL("../data/synthetic_survey.csv", import.meta.url),
  [header, ...rows.map((r) => header.split(",").map((c) => r[c]).join(","))].join("\n") + "\n");
console.log(`${rows.length} rows written`);
