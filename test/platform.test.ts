import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/server/app";
import { openDb, type Db } from "../src/server/db";
import { importCsv } from "../src/server/importer";
import { checkChange } from "../src/server/quality";
import { toCsv } from "../src/server/queries";
import { boxStats, histogram } from "../src/web/stats";

const header = "_uuid,round,date,site_code,site_name,site_type,town_code,latitude,longitude,households,individuals,cause,priority_need";
const row = (o: Record<string, string | number> = {}) => {
  const r: Record<string, string | number> = { _uuid: "u1", round: 1, date: "2023-01-10", site_code: "S1", site_name: "Site 1", site_type: "camp",
    town_code: "BGF", latitude: 4.4, longitude: 18.56, households: 100, individuals: 500, cause: "conflict", priority_need: "water", ...o };
  return header.split(",").map((c) => r[c]).join(",");
};
const csv = (...rows: string[]) => [header, ...rows].join("\n");
const rules = async (db: Db) => (await db.query("SELECT rule FROM quality_issue ORDER BY id")).map((r) => r.rule);

describe("import and quality checks", () => {
  let db: Db;
  beforeAll(async () => { db = await openDb(""); });
  afterAll(() => db.close());

  it("stores valid rows with a link to the source line, and logs each problem", async () => {
    const r = await importCsv(db, "a.csv", csv(
      row(),
      row(),                                                                   // same submission
      row({ _uuid: "u2" }),                                                    // same site and round
      row({ _uuid: "u3", site_code: "S2", latitude: 18.56, longitude: 4.4 }),  // swapped GPS
      row({ _uuid: "u4", site_code: "S3", households: "" }),
      row({ _uuid: "u5", site_code: "S4", town_code: "XXX" }),
      row({ _uuid: "u6", site_code: "S5", latitude: 5.2 }),                    // about 90 km from Bangui
      row({ _uuid: "u7", site_code: "S6", individuals: 50 }),
      row({ _uuid: "u8", round: 2, individuals: 2000, households: 400, latitude: 4.5 }),
    ));
    expect(r).toMatchObject({ total: 9, accepted: 3, rejected: 6, warnings: 3 });
    expect((await rules(db)).sort()).toEqual(["DUPLICATE_SITE_ROUND", "DUPLICATE_SUBMISSION", "FAR_FROM_TOWN",
      "FEWER_PEOPLE_THAN_HOUSEHOLDS", "INVALID_FIELD", "OUTSIDE_COUNTRY", "SITE_MOVED", "SUDDEN_CHANGE", "UNKNOWN_TOWN"]);
    const [a] = await db.query("SELECT source_row FROM assessment WHERE submission_id = 'u8'");
    expect(a!.source_row).toBe(10);
  });
  it("refuses the same file twice and saves nothing from a bad file", async () => {
    const text = csv(row({ _uuid: "x1", site_code: "S9" }));
    await importCsv(db, "b.csv", text);
    await expect(importCsv(db, "copy.csv", text)).rejects.toThrow("already been imported");
    await expect(importCsv(db, "c.csv", "a,b\n1,2")).rejects.toThrow("Missing columns");
    expect(await db.query("SELECT id FROM import_batch")).toHaveLength(2);
  });
  it("reads the semicolon CSV that French Excel saves", async () => {
    const text = "\uFEFF" + csv(row({ _uuid: "fr1", site_code: "S10" })).replaceAll(",", ";").replaceAll("\n", "\r\n");
    expect(await importCsv(db, "fr.csv", text)).toMatchObject({ accepted: 1, rejected: 0 });
  });
  it("flags sharp changes only", () => {
    expect(checkChange(500, 1600)?.rule).toBe("SUDDEN_CHANGE");
    expect(checkChange(500, 700)).toBeNull();
    expect(checkChange(10, 40)).toBeNull();
  });
});

describe("chart calculations", () => {
  it("computes quartiles, whiskers and outliers", () => {
    expect(boxStats([1, 2, 3, 4, 100])).toEqual({ low: 1, q1: 2, median: 3, q3: 4, high: 4, outliers: [100] });
    expect(boxStats([])).toBeNull();
  });
  it("puts every value in one histogram bin", () => {
    const values = [100, 199, 200, 999, 1000], bins = histogram(values, 5);
    expect(bins.map((b) => b.count)).toEqual([2, 1, 0, 0, 1, 1]);
    expect(bins[0]).toMatchObject({ from: 0, to: 200 });
    expect(histogram([7, 7]).map((b) => b.count)).toEqual([2]);
  });
});

describe("API", () => {
  let db: Db, server: Server, base: string;
  beforeAll(async () => {
    db = await openDb("");
    await importCsv(db, "demo.csv", readFileSync("data/synthetic_survey.csv", "utf8"));
    server = createApp(db, "secret").listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => { server.close(); await db.close(); });
  const get = async (p: string) => (await fetch(base + p)).json() as Promise<any>;

  it("returns GeoJSON whose total matches the trend", async () => {
    const sites = await get("/api/sites?round=6"), trend = await get("/api/trend");
    const total = sites.features.reduce((n: number, f: any) => n + f.properties.individuals, 0);
    expect(total).toBeGreaterThan(0);
    expect(trend).toHaveLength(12);
    expect(trend[5].individuals).toBe(total);
    const parts = (await get("/api/breakdown")).filter((r: any) => r.round === 6);
    expect(parts.reduce((n: number, r: any) => n + r.individuals, 0)).toBe(total);
    expect(sites.features[0].geometry.coordinates[0]).toBeGreaterThan(14); // longitude first
  });
  it("applies filters", async () => {
    const r = await get("/api/sites?round=6&cause=flood");
    expect(r.features.length).toBeGreaterThan(0);
    expect(r.features.every((f: any) => f.properties.cause === "flood")).toBe(true);
  });
  it("lists nearby sites by distance and finds concentrations", async () => {
    const near = await get("/api/nearby?lat=4.395&lon=18.558&km=25&round=6");
    expect(near.length).toBeGreaterThan(0);
    expect(near.every((n: any) => n.km <= 25)).toBe(true);
    expect(near.map((n: any) => n.km)).toEqual(near.map((n: any) => n.km).toSorted((a: number, b: number) => a - b));
    const c = await get("/api/clusters?round=6");
    expect(c.length).toBeGreaterThan(0);
    expect(c.every((x: any) => x.sites >= 3)).toBe(true);
  });
  it("rejects bad parameters and unauthorised uploads", async () => {
    expect((await fetch(`${base}/api/sites?round=abc`)).status).toBe(400);
    const post = (token: string) => fetch(`${base}/api/imports?filename=n.csv`, { method: "POST",
      headers: { "content-type": "text/csv", authorization: `Bearer ${token}` }, body: csv(row({ round: 99, _uuid: "new", site_code: "NEW" })) });
    expect((await post("wrong")).status).toBe(401);
    expect((await post("secret")).status).toBe(201);
  });
  it("exports safe CSV", () => {
    expect(toCsv([{ a: "=1+1", b: 'x,"y"', c: -5 }])).toBe('a,b,c\r\n\'=1+1,"x,""y""",-5\r\n');
  });
});
