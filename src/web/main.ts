import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { drawCharts, startViews } from "./charts";
import type { PanelRow } from "./models";
import { api, ApiError, can, explain, session, type User } from "./api";
import { openDialog, toast } from "./dialog";
import { date, dec, has, label, lang, month, num, pct, setLang, t, type Key, type Lang } from "./i18n";
import { $, el, type Breakdown, type SiteProps } from "./types";
import { drawUserForm, drawUsers } from "./users";

interface SiteCollection { features: { geometry: { coordinates: [number, number] }; properties: SiteProps }[] }
interface Trend { round: number; start: string; individuals: number; sites: number }
interface Cluster { cluster: number; sites: number; individuals: number; lat: number; lon: number }
interface Near { name: string; individuals: number; km: number }
interface Issue { rule: string; severity: string; message: string; params: Record<string, any> | null; site_code: string | null; source_row: number; source_file: string }
interface Change { changed_at: string; username: string; action: "import" | "update" | "delete"; subject: string; round: number | null; before: Record<string, any> | null; after: Record<string, any> | null }
interface Options { rounds: { round: number; start: string }[]; admin1: string[]; towns: { name: string; lat: number; lon: number }[] }

function showError(e?: unknown) {
  $("#error").hidden = !e;
  if (e) $("#error").textContent = explain(e);
}

const form = $<HTMLFormElement>("#filters");
const map = L.map("map").setView([6.7, 20.6], 6);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "© OpenStreetMap contributors" }).addTo(map);
const clusterLayer = L.layerGroup().addTo(map), siteLayer = L.layerGroup().addTo(map), nearLayer = L.layerGroup().addTo(map);
/** Set until the map has been fitted once; a hidden map has no size to fit. */
let fitMap: (() => void) | null = null;
let point: L.LatLng | null = null;

const params = () => {
  const p = new URLSearchParams();
  for (const [k, v] of new FormData(form)) if (v) p.set(k, String(v));
  return p;
};

function popup(s: SiteProps) {
  const facts: [Key, string][] = [["displaced", num(s.individuals)], ["households", num(s.households)], ["town", `${s.town}, ${s.admin1}`],
    ["type", label(s.type)], ["cause", label(s.cause)], ["need", label(s.priority_need)], ["assessed", s.assessed_on],
    ["source", `${t("source.line", { file: s.source_file, row: s.source_row })} (${s.submission_id})`]];
  return el("div", "", el("strong", s.name), ...facts.map(([k, v]) => el("div", `${t(k)}: ${v}`)));
}

function drawSites(data: SiteCollection) {
  siteLayer.clearLayers();
  for (const { geometry: { coordinates: [lon, lat] }, properties: s } of data.features) {
    // Circle area is proportional to the number of people.
    L.circleMarker([lat, lon], { radius: Math.max(4, Math.sqrt(s.individuals) / 7), bubblingMouseEvents: false, color: "#fff", weight: 1, fillColor: "#0b6e8a", fillOpacity: 0.7 })
      .bindPopup(popup(s)).addTo(siteLayer);
  }
}

function drawTiles(sites: SiteProps[], trend: Trend[], round: number) {
  const total = (k: "individuals" | "households") => sites.reduce((n, s) => n + s[k], 0);
  const people = total("individuals"), before = trend.filter((t) => t.round < round).at(-1);
  const diff = before?.individuals ? (people - before.individuals) / before.individuals : null;
  const tiles: [string, string][] = [[t("displaced"), num(people)],
    [before ? t("change.since", { n: before.round }) : t("change"), diff === null ? t("na") : `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${pct(Math.abs(diff))}`],
    [t("households"), num(total("households"))], [t("sites"), num(sites.length)]];
  $("#tiles").replaceChildren(...tiles.map(([k, v]) => el("div", "", el("dt", k), el("dd", v))));
  $("#f-map").textContent = sites.length
    ? t("f.map", { sites: sites.length, areas: new Set(sites.map((s) => s.admin1)).size, name: sites[0]!.name, n: num(sites[0]!.individuals) }) : t("none");
}

function drawClusters(rows: Cluster[]) {
  clusterLayer.clearLayers();
  for (const c of rows) L.circle([c.lat, c.lon], { radius: 25_000, color: "#8a4b00", weight: 2, dashArray: "5 5", fillOpacity: 0.06 })
    .bindTooltip(t("cluster.tip", { sites: c.sites, n: num(c.individuals) })).addTo(clusterLayer).bringToBack();
}

async function drawNearby() {
  if (!point) { $("#nearby").replaceChildren(el("p", t("nearby.pick"))); return; }
  const km = $<HTMLSelectElement>("#radius").value;
  const rows = await api<Near[]>(`/api/nearby?lat=${point.lat}&lon=${point.wrap().lng}&km=${km}&round=${params().get("round")}`);
  nearLayer.clearLayers();
  L.circle(point, { radius: Number(km) * 1000, color: "#1c2b33", weight: 1, fillOpacity: 0.05, interactive: false }).addTo(nearLayer);
  $("#nearby").replaceChildren(rows.length
    ? el("ul", "", ...rows.map((r) => el("li", t("nearby.row", { name: r.name, n: num(r.individuals), km: dec(r.km) }))))
    : el("p", t("nearby.none", { km })));
}

let latest = 0;
async function refresh() {
  const ticket = ++latest, p = params();
  if (!p.has("round")) return;
  $<HTMLAnchorElement>("#export").href = `/api/export.csv?${p}`;
  try {
    const [sites, trend, breakdown, panel, clusters] = await Promise.all([
      api<SiteCollection>(`/api/sites?${p}`), api<Trend[]>(`/api/trend?${p}`), api<Breakdown[]>(`/api/breakdown?${p}`), api<PanelRow[]>(`/api/panel?${p}`),
      $<HTMLInputElement>("#showClusters").checked ? api<Cluster[]>(`/api/clusters?${p}`) : [],
    ]);
    if (ticket !== latest) return; // a newer filter choice is already loading
    drawSites(sites); drawTiles(sites.features.map((f) => f.properties), trend, Number(p.get("round"))); drawClusters(clusters);
    drawCharts(sites.features.map((f) => f.properties), breakdown, Number(p.get("round")), panel);
    await drawNearby();
    showError();
  } catch (e) { showError(e); }
}

const row = (tag: "td" | "th", cells: string[]) => el("tr", "", ...cells.map((c) => el(tag, c)));
const table = (head: Key[], rows: string[][]) => el("table", "", el("thead", "", row("th", head.map((h) => t(h)))), el("tbody", "", ...rows.map((r) => row("td", r))));

function describe(i: Issue): string {
  const p = i.params, key = i.rule === "HOUSEHOLD_SIZE" && p && p.size === undefined ? "detail.HOUSEHOLD_SIZE.none" : `detail.${i.rule}`;
  if (!p || !has(key)) return i.message;
  const show = (k: string, v: any) => (typeof v !== "number" || ["lat", "lon", "round"].includes(k) ? v : k === "size" || k === "km" ? dec(v) : num(v));
  return t(key, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, show(k, v)])));
}
const NAMES: Record<string, Key> = { assessed_on: "assessed", households: "households", individuals: "people", cause: "cause", priority_need: "need" };
function describeChange(c: Change): string {
  if (c.action === "import") return t("log.imported", { accepted: c.after!.accepted, rejected: c.after!.rejected });
  if (c.action === "delete") return t("log.removed", { households: num(c.before!.households), people: num(c.before!.individuals) });
  const show = (k: string, v: any) => (typeof v === "number" ? num(v) : k === "cause" || k === "priority_need" ? label(v) : v);
  return Object.keys(NAMES).filter((k) => c.before![k] !== c.after![k]).map((k) => `${t(NAMES[k]!)}: ${show(k, c.before![k])} → ${show(k, c.after![k])}`).join("; ");
}
async function drawQuality() {
  const [rows, log] = await Promise.all([api<Issue[]>("/api/issues"), api<Change[]>("/api/changes")]);
  const rejected = rows.filter((i) => i.severity === "error").length;
  $("#f-quality").textContent = t("f.quality", { rejected, review: rows.length - rejected });
  $("#issues").replaceChildren(rows.length
    ? table(["q.result", "q.rule", "site", "q.detail", "source"], rows.map((i) => [t(i.severity === "error" ? "q.rejected" : "q.review"),
        has(`rule.${i.rule}`) ? t(`rule.${i.rule}` as Key) : i.rule, i.site_code ?? t("q.unknown"), describe(i), t("source.line", { file: i.source_file, row: i.source_row })]))
    : el("p", t("q.none")),
    el("h3", t("log.title")), log.length
    ? table(["log.when", "log.who", "log.what", "log.on", "q.detail"], log.map((c) => [date(c.changed_at, { dateStyle: "short", timeStyle: "short" }), c.username, t(`log.${c.action}`),
        c.round === null ? c.subject : `${c.subject}, ${t("round.n", { n: c.round })}`, describeChange(c)]))
    : el("p", t("log.none")));
}

const pick = (name: string) => form.elements.namedItem(name) as HTMLSelectElement;
/** Fills the round and prefecture lists. The choice is kept, unless the newest round is asked for. */
async function loadOptions(newest = false) {
  const o = await api<Options>("/api/options"), round = pick("round"), area = pick("admin1"), old = newest ? "" : round.value, oldArea = area.value;
  round.replaceChildren(...o.rounds.map((r) => new Option(`${r.round} (${month(r.start)})`, String(r.round))));
  area.replaceChildren(area.options[0]!, ...o.admin1.map((a) => new Option(a, a)));
  if (o.admin1.includes(oldArea)) area.value = oldArea;
  if (!o.rounds.length) throw new ApiError(0, "no_data");
  round.options[o.rounds.length - 1]!.defaultSelected = true;
  round.value = o.rounds.some((r) => String(r.round) === old) ? old : String(o.rounds.at(-1)!.round);
  return o;
}
let mapReady = false;
/** Loads everything again: after login, an import, an edit, a deletion or a change of language. */
async function reload(newest = false) {
  if (!can("can_read")) return;
  try {
    const o = await loadOptions(newest);
    if (!mapReady) {
      mapReady = true;
      fitMap = () => { map.invalidateSize(); map.fitBounds(L.latLngBounds(o.towns.map((x) => [x.lat, x.lon])).pad(0.08), { animate: false }); };
      for (const x of o.towns) L.tooltip({ permanent: true, direction: "bottom", className: "town", offset: [0, 6] }).setLatLng([x.lat, x.lon]).setContent(el("span", x.name)).addTo(map);
      showMap();
    }
    await Promise.all([drawQuality(), refresh()]);
  } catch (e) { showError(e); }
}
function showMap() {
  if (!$("#map").offsetParent) return;
  if (fitMap) { fitMap(); fitMap = null; } else map.invalidateSize();
}

/* Edit, delete and import */
document.addEventListener("record", (e) => {
  const { kind, site: s } = (e as CustomEvent<{ kind: "edit" | "delete"; site: SiteProps }>).detail, path = `/api/assessments/${encodeURIComponent(s.submission_id)}`;
  if (kind === "delete") return openDialog({ title: t("delete.title"), text: t("delete.ask", { name: s.name, round: s.round, n: num(s.individuals) }), button: t("delete"), danger: true,
    submit: async () => { await api(path, "DELETE"); await reload(); } });
  const whole = { min: "0", max: "2000000", step: "1" };
  const needs = ["water", "food", "shelter", "health", "protection"];
  if (!needs.includes(s.priority_need)) needs.push(s.priority_need);
  openDialog({ title: t("edit.title", { name: s.name, round: s.round }), button: t("save"), fields: [
    { name: "assessed_on", label: t("assessed"), type: "date", value: s.assessed_on },
    { name: "households", label: t("households"), type: "number", value: s.households, attrs: whole },
    { name: "individuals", label: t("people"), type: "number", value: s.individuals, attrs: whole },
    { name: "cause", label: t("cause"), value: s.cause, options: ["conflict", "flood", "other"].map((c) => [c, label(c)]) },
    { name: "priority_need", label: t("need"), value: s.priority_need, options: needs.map((c) => [c, label(c)]) }],
    submit: async (d) => {
      const v = Object.fromEntries(d);
      await api(path, "PUT", { ...v, households: Number(v.households), individuals: Number(v.individuals) });
      await reload();
    } });
});
$("#import").onclick = () => openDialog({ title: t("import.title"), text: t("import.help"), button: t("import.button"),
  fields: [{ name: "file", label: t("import.file"), type: "file", attrs: { accept: ".csv,text/csv,.xlsx" } }],
  submit: async (d) => {
    const file = d.get("file") as File, bytes = await file.arrayBuffer();
    if (/\.xlsx?$/i.test(file.name)) throw new ApiError(0, "excel");
    let text: string;
    // Older Excel "CSV" files are not UTF-8: without this, their accents would be lost.
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { text = new TextDecoder("windows-1252").decode(bytes); }
    if (!text.trim()) throw new ApiError(0, "empty_file");
    const r = await api<{ accepted: number; rejected: number; warnings: number }>(`/api/imports?filename=${encodeURIComponent(file.name)}`, "POST", text);
    toast(t("import.done", { accepted: r.accepted, rejected: r.rejected, warnings: r.warnings }));
    await reload(true);
  } });

/* Account */
function applySession() {
  const u = session.user;
  $("#login").hidden = !!u; $("#app").hidden = !u;
  document.querySelectorAll<HTMLElement>(".admin-only").forEach((e) => { e.hidden = !can("is_admin"); });
  $("#import").hidden = !can("can_write"); $("#weak").hidden = !u?.default_password; $("#who").textContent = u?.username ?? "";
  document.body.classList.toggle("no-read", !!u && !can("can_read"));
  showError(u && !can("can_read") ? new ApiError(403, "no_read") : undefined);
}
async function enter(user: User) {
  session.user = user; applySession(); startViews();
  if (user.is_admin) { drawUserForm(); await drawUsers().catch(showError); }
  await reload();
}
function leave(reason?: ApiError) {
  session.user = null;
  document.querySelectorAll("dialog").forEach((d) => d.close());
  if (!reason) { location.reload(); return; } // clears everything that was on the page
  applySession(); $("#loginError").textContent = explain(reason); $("#loginError").hidden = false;
}
document.addEventListener("signedout", () => leave(new ApiError(401, "signed_out")));
$<HTMLFormElement>("#loginForm").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target as HTMLFormElement, d = new FormData(f), error = $("#loginError"); error.hidden = true;
  try { const user = await api<User>("/api/login", "POST", { username: String(d.get("username")).trim(), password: d.get("password") }); f.reset(); await enter(user); }
  catch (x) { error.textContent = explain(x); error.hidden = false; (f.elements.namedItem("password") as HTMLInputElement).select(); }
};
$("#logout").onclick = () => api("/api/logout", "POST").then(() => leave(), showError);
$("#changePassword").onclick = () => openDialog({ title: t("password.change"), button: t("save"), fields: [
  { name: "current", label: t("password.current"), type: "password", attrs: { autocomplete: "current-password" } },
  { name: "next", label: t("password.new"), type: "password", attrs: { autocomplete: "new-password", minlength: "8" } }],
  submit: async (d) => { await api("/api/me/password", "POST", Object.fromEntries(d)); session.user!.default_password = false; $("#weak").hidden = true; toast(t("password.done")); } });

/* Language: the last choice, or else the language of the browser */
function useLang(to: Lang) {
  setLang(to); document.documentElement.lang = to; document.title = t("app.title");
  try { localStorage.setItem("lang", to); } catch { /* storage may be blocked */ }
  document.querySelectorAll<HTMLElement>("[data-t]").forEach((e) => { e.textContent = t(e.dataset.t as Key); });
  document.querySelectorAll<HTMLElement>("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === to)));
  $("#loginError").hidden = true;
}
document.querySelectorAll<HTMLElement>("[data-lang]").forEach((b) => { b.onclick = async () => {
  if (b.dataset.lang === lang) return;
  useLang(b.dataset.lang as Lang);
  if (!session.user) return;
  applySession();
  if (can("is_admin")) { drawUserForm(); await drawUsers().catch(showError); }
  await reload();
}; });

form.addEventListener("change", refresh);
form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("reset", () => setTimeout(refresh));
$("#radius").addEventListener("change", () => drawNearby().catch(showError));
map.on("click", (e) => { point = e.latlng; drawNearby().catch(showError); });
document.addEventListener("viewchange", showMap);
new ResizeObserver(() => { if ($("#map").offsetParent) map.invalidateSize(); }).observe($("#map"));

let saved: string | null = null;
try { saved = localStorage.getItem("lang"); } catch { /* storage may be blocked */ }
useLang(saved === "fr" || saved === "en" ? saved : navigator.language.startsWith("fr") ? "fr" : "en");
api<User>("/api/me").then(enter, (e) => {
  applySession();
  if (!(e instanceof ApiError && e.status === 401)) { $("#loginError").textContent = explain(e); $("#loginError").hidden = false; }
});
