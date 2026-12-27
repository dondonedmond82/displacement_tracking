import { timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import express, { type ErrorRequestHandler } from "express";
import { z } from "zod";
import type { Db } from "./db";
import { ImportError, importCsv } from "./importer";
import * as q from "./queries";

const base = z.object({
  cause: z.enum(["conflict", "flood", "other"]).optional(),
  type: z.enum(["camp", "host_community", "collective_centre"]).optional(),
  admin1: z.string().max(100).optional(),
});
const round = z.coerce.number().int().min(1).max(10_000);
const withRound = base.extend({ round });
const km = z.coerce.number().positive().max(500);
const near = z.object({ lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180), km, round });

export function createApp(db: Db, importToken = process.env.IMPORT_TOKEN) {
  const app = express();
  app.disable("x-powered-by");

  app.get("/api/options", async (_req, res) => { res.json(await q.options(db)); });
  app.get("/api/sites", async (req, res) => { res.json(await q.sitesGeoJson(db, withRound.parse(req.query))); });
  app.get("/api/trend", async (req, res) => { res.json(await q.trend(db, base.parse(req.query))); });
  app.get("/api/breakdown", async (req, res) => { res.json(await q.breakdown(db, base.parse(req.query))); });
  app.get("/api/panel", async (req, res) => { res.json(await q.panel(db, base.parse(req.query))); });
  app.get("/api/issues", async (_req, res) => { res.json(await q.issues(db)); });
  app.get("/api/nearby", async (req, res) => {
    const p = near.parse(req.query);
    res.json(await q.nearby(db, p.lat, p.lon, p.km, p.round));
  });
  app.get("/api/clusters", async (req, res) => {
    const p = withRound.extend({ km: km.default(25) }).parse(req.query);
    res.json(await q.clusters(db, p, p.km));
  });
  app.get("/api/export.csv", async (req, res) => {
    const f = withRound.parse(req.query);
    res.type("text/csv").attachment(`displacement_round_${f.round}.csv`).send("\uFEFF" + q.toCsv(await q.siteRows(db, f)));
  });

  // Uploading over HTTP stays off until IMPORT_TOKEN is set; the command line import is always available.
  app.post("/api/imports", (req, res, next) => {
    const given = Buffer.from(req.get("authorization") ?? "");
    const expected = Buffer.from(`Bearer ${importToken}`);
    if (!importToken) res.status(403).json({ error: "Imports over HTTP are disabled" });
    else if (given.length !== expected.length || !timingSafeEqual(given, expected)) res.status(401).json({ error: "Invalid token" });
    else next();
  }, express.text({ type: "text/csv", limit: "20mb" }), async (req, res) => {
    if (typeof req.body !== "string") { res.status(415).json({ error: "Send the file as text/csv" }); return; }
    const name = z.string().min(1).max(200).parse(req.query.filename);
    res.status(201).json(await importCsv(db, name, req.body));
  });

  app.use(express.static(fileURLToPath(new URL("../../public", import.meta.url))));

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof z.ZodError) res.status(400).json({ error: "Invalid parameters", details: err.issues });
    else if (err instanceof ImportError) res.status(422).json({ error: err.message });
    else if (err?.status >= 400 && err?.status < 500) res.status(err.status).json({ error: err.message });
    else { console.error(err); res.status(500).json({ error: "Internal error" }); }
  };
  app.use(onError);
  return app;
}
