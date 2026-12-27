import { fileURLToPath } from "node:url";
import express, { type ErrorRequestHandler } from "express";
import { z } from "zod";
import { AppError, createAuth, createUser, deleteUser, listUsers, updateUser } from "./auth";
import type { Db } from "./db";
import { importCsv } from "./importer";
import * as q from "./queries";
import { changes, deleteAssessment, updateAssessment } from "./records";

const base = z.object({
  cause: z.enum(["conflict", "flood", "other"]).optional(),
  type: z.enum(["camp", "host_community", "collective_centre"]).optional(),
  admin1: z.string().max(100).optional(),
});
const round = z.coerce.number().int().min(1).max(10_000);
const withRound = base.extend({ round });
const km = z.coerce.number().positive().max(500);
const near = z.object({ lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180), km, round });
const userId = z.coerce.number().int().positive().max(2 ** 31 - 1);

export function createApp(db: Db) {
  const app = express(), auth = createAuth(db), { requires } = auth;
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({ "X-Content-Type-Options": "nosniff", "Content-Security-Policy":
      "default-src 'self'; img-src 'self' data: https://tile.openstreetmap.org; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" });
    next();
  });
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    // Another website must not be able to act with the visitor's session.
    const origin = req.get("origin");
    if (req.method !== "GET" && origin && URL.parse(origin)?.host !== req.get("host")) throw new AppError(403, "bad_origin", "Request refused.");
    next();
  });
  const json = express.json({ limit: "20kb" });

  app.post("/api/login", json, auth.login);
  app.post("/api/logout", auth.logout);
  app.get("/api/me", requires(), (_req, res) => { res.json(res.locals.user); });
  app.post("/api/me/password", requires(), json, auth.changeOwnPassword);

  app.get("/api/users", requires("is_admin"), async (_req, res) => { res.json(await listUsers(db)); });
  app.post("/api/users", requires("is_admin"), json, async (req, res) => { res.status(201).json(await createUser(db, req.body)); });
  app.put("/api/users/:id", requires("is_admin"), json, async (req, res) => {
    await updateUser(db, res.locals.user, userId.parse(req.params.id), req.body); res.status(204).end();
  });
  app.delete("/api/users/:id", requires("is_admin"), async (req, res) => {
    await deleteUser(db, res.locals.user, userId.parse(req.params.id)); res.status(204).end();
  });

  const read = requires("can_read");
  app.get("/api/options", read, async (_req, res) => { res.json(await q.options(db)); });
  app.get("/api/sites", read, async (req, res) => { res.json(await q.sitesGeoJson(db, withRound.parse(req.query))); });
  app.get("/api/trend", read, async (req, res) => { res.json(await q.trend(db, base.parse(req.query))); });
  app.get("/api/breakdown", read, async (req, res) => { res.json(await q.breakdown(db, base.parse(req.query))); });
  app.get("/api/panel", read, async (req, res) => { res.json(await q.panel(db, base.parse(req.query))); });
  app.get("/api/issues", read, async (_req, res) => { res.json(await q.issues(db)); });
  app.get("/api/changes", read, async (_req, res) => { res.json(await changes(db)); });
  app.get("/api/nearby", read, async (req, res) => {
    const p = near.parse(req.query);
    res.json(await q.nearby(db, p.lat, p.lon, p.km, p.round));
  });
  app.get("/api/clusters", read, async (req, res) => {
    const p = withRound.extend({ km: km.default(25) }).parse(req.query);
    res.json(await q.clusters(db, p, p.km));
  });
  app.get("/api/export.csv", read, async (req, res) => {
    const f = withRound.parse(req.query);
    res.type("text/csv").attachment(`displacement_round_${f.round}.csv`).send("\uFEFF" + q.toCsv(await q.siteRows(db, f)));
  });

  app.post("/api/imports", requires("can_write"), express.text({ type: "text/csv", limit: "20mb" }), async (req, res) => {
    if (typeof req.body !== "string") throw new AppError(415, "not_csv", "Send the file as text/csv.");
    const name = z.string().min(1).max(200).parse(req.query.filename);
    res.status(201).json(await importCsv(db, name, req.body, res.locals.user.username));
  });
  app.put("/api/assessments/:id", requires("can_update"), json, async (req, res) => {
    await updateAssessment(db, res.locals.user.username, String(req.params.id), req.body); res.status(204).end();
  });
  app.delete("/api/assessments/:id", requires("can_delete"), async (req, res) => {
    await deleteAssessment(db, res.locals.user.username, String(req.params.id)); res.status(204).end();
  });
  app.use("/api", () => { throw new AppError(404, "not_found", "Not found."); });

  app.use(express.static(fileURLToPath(new URL("../../public", import.meta.url))));

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof AppError) res.status(err.status).json({ error: err.message, code: err.code, params: err.params });
    else if (err instanceof z.ZodError) res.status(400).json({ error: "Invalid values", code: "invalid", params: { fields: err.issues.map((i) => i.path.join(".")).join(", ") } });
    else if (err?.status >= 400 && err?.status < 500) res.status(err.status).json({ error: err.message, code: "invalid", params: { fields: "" } });
    else { console.error(err); res.status(500).json({ error: "Internal error", code: "internal", params: {} }); }
  };
  app.use(onError);
  return app;
}
