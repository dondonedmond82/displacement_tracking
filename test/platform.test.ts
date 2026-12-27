import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ensureAdmin } from "../src/server/auth";
import { createApp } from "../src/server/app";
import { openDb, type Db } from "../src/server/db";
import { importCsv } from "../src/server/importer";
import { checkChange } from "../src/server/quality";
import { toCsv } from "../src/server/queries";
import { classifyGrowth, forecast, holt, linearFit, predictRound, totals, type PanelRow } from "../src/web/models";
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

describe("models", () => {
  const p = (code: string, round: number, individuals: number, more: Partial<PanelRow> = {}): PanelRow =>
    ({ code, name: code, round, assessed_on: "2023-02-01", type: "camp", cause: "conflict", households: 10, individuals, flagged: false, ...more });
  it("fits a known straight line", () => {
    const f = linearFit([1, 2, 3, 4], [7, 9, 11, 13])!;
    expect(f.slope).toBeCloseTo(2); expect(f.intercept).toBeCloseTo(5); expect(f.r2).toBeCloseTo(1);
    expect(linearFit([1, 1, 1], [1, 2, 3])).toBeNull();
  });
  it("fills gaps and leaves out flagged figures", () => {
    const rows = [p("A", 1, 100), p("A", 2, 9999, { flagged: true }), p("A", 3, 200), p("B", 1, 10), p("B", 2, 20)];
    expect(totals(rows).map((t) => t.total)).toEqual([110, 170, 220]);
  });
  it("continues a steady trend", () => {
    const f = holt([10, 20, 30, 40, 50, 60, 70, 80], 2);
    expect(f[0]!.value).toBeCloseTo(90); expect(f[1]!.value).toBeCloseTo(100);
  });
  it("predicts a round without looking at it", () => {
    const rows = Array.from({ length: 12 }, (_, s) => Array.from({ length: 6 }, (_, r) => p(`S${s}`, r + 1, Math.round((500 + 100 * s) * 1.1 ** r)))).flat();
    const r = predictRound(rows, 6)!;
    expect(r.trained).toBe(48);
    expect(r.error).toBeLessThan(5);
    expect(r.naiveError).toBeGreaterThan(100);
    expect(predictRound(rows, 2)).toBeNull();
  });
});

describe("API", () => {
  let db: Db, server: Server, base: string, admin: string;
  const send = (cookie: string, method: string, path: string, body?: unknown, type = "application/json") => fetch(base + path, { method,
    headers: { cookie, ...(body === undefined ? {} : { "content-type": type }) }, body: body === undefined ? undefined : type === "text/csv" ? (body as string) : JSON.stringify(body) });
  const login = async (username: string, password: string) => {
    const res = await send("", "POST", "/api/login", { username, password });
    return { status: res.status, cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "", header: res.headers.get("set-cookie") ?? "" };
  };
  beforeAll(async () => {
    db = await openDb("");
    await importCsv(db, "demo.csv", readFileSync("data/synthetic_survey.csv", "utf8"));
    await ensureAdmin(db, "");
    server = createApp(db).listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    admin = (await login("admin", "admin")).cookie;
  });
  afterAll(async () => { server.close(); await db.close(); });
  const get = async (p: string) => (await send(admin, "GET", p)).json() as Promise<any>;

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
  it("gives the models a usable panel", async () => {
    const rows: PanelRow[] = await get("/api/panel");
    expect(rows.filter((r) => r.flagged).map((r) => `${r.code} ${r.round}`)).toEqual(["BRI-04 5", "BRI-04 6"]);
    const c = classifyGrowth(rows)!, f = forecast(rows)!;
    expect(c.hit + c.missed + c.falseAlarm + c.correctNo).toBe(c.n);
    expect(f.next.map((n) => n.round)).toEqual([13, 14, 15]);
    expect(f.next.every((n) => n.low <= n.value && n.value <= n.high)).toBe(true);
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
  it("shows nothing before login", async () => {
    for (const p of ["me", "options", "sites?round=6", "trend", "breakdown", "panel", "issues", "changes", "clusters?round=6", "export.csv?round=6", "users",
      "nearby?lat=4&lon=18&km=5&round=6"]) expect((await send("", "GET", `/api/${p}`)).status, p).toBe(401);
    expect((await send("displacement_session=wrong", "GET", "/api/options")).status).toBe(401);
    expect((await login("admin", "wrong")).status).toBe(401);
    expect((await login("nobody", "admin")).status).toBe(401);
    const good = await login("ADMIN", "admin");
    expect(good.header).toMatch(/HttpOnly/); expect(good.header).toMatch(/SameSite=Strict/);
    expect((await send(admin, "GET", "/api/sites?round=abc")).status).toBe(400);
  });
  it("applies each privilege on the server", async () => {
    const add = (username: string, more = {}) => send(admin, "POST", "/api/users",
      { username, password: "a-long-one", can_read: true, can_write: false, can_update: false, can_delete: false, is_admin: false, ...more });
    expect((await add("reader")).status).toBe(201);
    expect((await add("Reader")).status).toBe(409);
    expect((await add("x")).status).toBe(422);
    expect((await add("short", { password: "1234567" })).status).toBe(422);
    expect((await add("blind", { can_read: false, can_write: true })).status).toBe(422);
    await add("writer", { can_write: true }); await add("editor", { can_update: true }); await add("remover", { can_delete: true });

    const values = { assessed_on: "2023-06-10", households: 100, individuals: 500, cause: "flood", priority_need: "water" };
    const target = (await get("/api/sites?round=6")).features[0].properties.submission_id;
    const file = (n: string) => csv(row({ round: 99, _uuid: n, site_code: n }));
    const tries = async (name: string) => {
      const { cookie } = await login(name, "a-long-one");
      return [(await send(cookie, "GET", "/api/options")).status, (await send(cookie, "POST", `/api/imports?filename=${name}.csv`, file(name), "text/csv")).status,
        (await send(cookie, "PUT", `/api/assessments/${target}`, values)).status, (await send(cookie, "DELETE", `/api/assessments/missing`)).status,
        (await send(cookie, "GET", "/api/users")).status];
    };
    expect(await tries("reader")).toEqual([200, 403, 403, 403, 403]);
    expect(await tries("writer")).toEqual([200, 201, 403, 403, 403]);
    expect(await tries("editor")).toEqual([200, 403, 204, 403, 403]);
    expect(await tries("remover")).toEqual([200, 403, 403, 404, 403]);
    const log = await get("/api/changes");
    expect(log.map((c: any) => `${c.username} ${c.action}`)).toEqual(["editor update", "writer import"]);
    expect(log[0].after.households).toBe(100);
  });
  it("applies a change of privileges or password at once", async () => {
    const users = await get("/api/users"), id = users.find((u: any) => u.username === "reader").id, me = users.find((u: any) => u.username === "admin").id;
    const { cookie } = await login("reader", "a-long-one");
    await send(admin, "PUT", `/api/users/${id}`, { can_read: false });
    expect((await send(cookie, "GET", "/api/options")).status).toBe(403);
    await send(admin, "PUT", `/api/users/${id}`, { can_read: true, password: "another-one" });
    expect((await send(cookie, "GET", "/api/options")).status).toBe(401);
    expect((await login("reader", "another-one")).status).toBe(200);
    expect((await send(admin, "PUT", `/api/users/${me}`, { is_admin: false })).status).toBe(422);
    expect((await send(admin, "DELETE", `/api/users/${me}`)).status).toBe(422);
    expect((await send(admin, "DELETE", `/api/users/${id}`)).status).toBe(204);
    expect((await login("reader", "another-one")).status).toBe(401);
    expect(JSON.stringify(users)).not.toContain("hash");
  });
  it("works out the quality checks again after a correction or a deletion", async () => {
    const flagged = async () => (await get("/api/panel")).filter((r: any) => r.flagged && r.code === "BRI-04").map((r: any) => r.round);
    const at = async (n: number) => (await get(`/api/sites?round=${n}`)).features.map((f: any) => f.properties).find((p: any) => p.code === "BRI-04");
    expect(await flagged()).toEqual([5, 6]);
    const { submission_id, individuals, ...p } = await at(5);
    const values = { assessed_on: p.assessed_on, households: p.households, cause: p.cause, priority_need: p.priority_need };
    expect((await send(admin, "PUT", `/api/assessments/${submission_id}`, { ...values, individuals: 1 })).status).toBe(422);
    expect((await send(admin, "PUT", `/api/assessments/${submission_id}`, { ...values, individuals: individuals / 10 })).status).toBe(204);
    expect(await flagged()).toEqual([]);
    await send(admin, "PUT", `/api/assessments/${submission_id}`, { ...values, individuals });
    expect(await flagged()).toEqual([5, 6]);
    expect((await send(admin, "DELETE", `/api/assessments/${submission_id}`)).status).toBe(204);
    expect(await flagged()).toEqual([]);
    expect(await at(5)).toBeUndefined();
  });
  it("refuses other websites and repeated wrong passwords, and logs out", async () => {
    const other = await fetch(`${base}/api/logout`, { method: "POST", headers: { cookie: admin, origin: "https://example.org" } });
    expect(other.status).toBe(403);
    for (let i = 0; i < 10; i++) await login("target", "wrong");
    expect((await login("target", "wrong")).status).toBe(429);
    const { cookie } = await login("admin", "admin");
    await send(cookie, "POST", "/api/logout");
    expect((await send(cookie, "GET", "/api/me")).status).toBe(401);
    expect((await send(admin, "POST", "/api/me/password", { current: "wrong", next: "long-enough" })).status).toBe(422);
    expect((await send(admin, "POST", "/api/me/password", { current: "admin", next: "long-enough" })).status).toBe(204);
    expect((await get("/api/me")).default_password).toBe(false);
  });
  it("exports safe CSV", () => {
    expect(toCsv([{ a: "=1+1", b: 'x,"y"', c: -5 }])).toBe('a,b,c\r\n\'=1+1,"x,""y""",-5\r\n');
  });
});
