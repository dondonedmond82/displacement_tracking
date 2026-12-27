import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface SiteProps {
  code: string; name: string; type: string; town: string; admin1: string; assessed_on: string; households: number;
  individuals: number; cause: string; priority_need: string; submission_id: string; source_file: string; source_row: number;
}
interface SiteCollection { features: { geometry: { coordinates: [number, number] }; properties: SiteProps }[] }
interface Trend { round: number; start: string; individuals: number; sites: number }
interface Cluster { cluster: number; sites: number; individuals: number; lat: number; lon: number }
interface Near { name: string; individuals: number; km: number }
interface Issue { rule: string; severity: string; message: string; site_code: string | null; source_row: number; source_file: string }
interface Options { rounds: { round: number; start: string }[]; admin1: string[]; towns: { name: string; lat: number; lon: number }[] }

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const fmt = new Intl.NumberFormat("en-GB");
const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase().replaceAll("_", " ");
const month = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
/** Survey text is always inserted as text, never as HTML. */
function el(tag: string, text = "", ...children: Node[]) {
  const e = document.createElement(tag); e.textContent = text; e.append(...children); return e;
}
async function api<T>(path: string): Promise<T> {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`The server answered ${r.status}`);
  return r.json();
}
function showError(e?: unknown) {
  $("#error").hidden = !e;
  if (e) $("#error").textContent = `Could not load the data. ${(e as Error).message}`;
}

const form = $<HTMLFormElement>("#filters");
const map = L.map("map").setView([6.7, 20.6], 6);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "© OpenStreetMap contributors" }).addTo(map);
const clusterLayer = L.layerGroup().addTo(map), siteLayer = L.layerGroup().addTo(map), nearLayer = L.layerGroup().addTo(map);
let point: L.LatLng | null = null;

const params = () => {
  const p = new URLSearchParams();
  for (const [k, v] of new FormData(form)) if (v) p.set(k, String(v));
  return p;
};

function popup(s: SiteProps) {
  const facts: [string, string][] = [
    ["Displaced people", fmt.format(s.individuals)], ["Households", fmt.format(s.households)], ["Town", `${s.town}, ${s.admin1}`],
    ["Type", label(s.type)], ["Cause", label(s.cause)], ["Priority need", label(s.priority_need)], ["Assessed", s.assessed_on],
    ["Source", `${s.source_file}, line ${s.source_row} (${s.submission_id})`]];
  return el("div", "", el("strong", s.name), ...facts.map(([k, v]) => el("div", `${k}: ${v}`)));
}

function drawSites(data: SiteCollection) {
  siteLayer.clearLayers();
  for (const { geometry: { coordinates: [lon, lat] }, properties: s } of data.features) {
    // Circle area is proportional to the number of people.
    L.circleMarker([lat, lon], { radius: Math.max(4, Math.sqrt(s.individuals) / 7), bubblingMouseEvents: false, color: "#fff", weight: 1, fillColor: "#0b6e8a", fillOpacity: 0.7 })
      .bindPopup(popup(s)).addTo(siteLayer);
  }
  const total = (k: "individuals" | "households") => data.features.reduce((n, f) => n + f.properties[k], 0);
  $("#tiles").replaceChildren(...([["People", total("individuals")], ["Households", total("households")], ["Sites", data.features.length]] as const)
    .map(([k, v]) => el("div", "", el("dt", k), el("dd", fmt.format(v)))));
}

function drawTrend(rows: Trend[], current: number) {
  const box = $("#trend");
  if (!rows.length) { box.replaceChildren(el("p", "No assessments match these filters.")); return; }
  const W = 330, H = 150, top = 18, base = 128, max = Math.max(...rows.map((r) => r.individuals), 1), step = W / rows.length;
  const NS = "http://www.w3.org/2000/svg";
  const node = (t: string, a: Record<string, string | number>, text = "") => {
    const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, String(a[k])); n.textContent = text; return n;
  };
  const svg = node("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Displaced people by round" });
  rows.forEach((r, i) => {
    const h = (r.individuals / max) * (base - top), on = r.round === current;
    const bar = node("rect", { x: i * step + 2, y: base - h, width: Math.max(1, step - 4), height: h, rx: 2, fill: on ? "#0b6e8a" : "#a9c9d2" });
    bar.append(node("title", {}, `Round ${r.round}, ${month(r.start)}: ${fmt.format(r.individuals)} people, ${r.sites} sites`));
    const x = i * step + step / 2;
    svg.append(bar, node("text", { x, y: 143, "text-anchor": "middle" }, String(r.round)));
    if (on) svg.append(node("text", { x: Math.min(W - 22, Math.max(22, x)), y: base - h - 5, "text-anchor": "middle" }, fmt.format(r.individuals)));
  });
  box.replaceChildren(svg);
}

function drawClusters(rows: Cluster[]) {
  clusterLayer.clearLayers();
  for (const c of rows) L.circle([c.lat, c.lon], { radius: 25_000, color: "#8a4b00", weight: 2, dashArray: "5 5", fillOpacity: 0.06 })
    .bindTooltip(`${c.sites} sites, ${fmt.format(c.individuals)} people`).addTo(clusterLayer).bringToBack();
}

async function drawNearby() {
  if (!point) return;
  const km = $<HTMLSelectElement>("#radius").value;
  const rows = await api<Near[]>(`/api/nearby?lat=${point.lat}&lon=${point.wrap().lng}&km=${km}&round=${params().get("round")}`);
  nearLayer.clearLayers();
  L.circle(point, { radius: Number(km) * 1000, color: "#1c2b33", weight: 1, fillOpacity: 0.05, interactive: false }).addTo(nearLayer);
  $("#nearby").replaceChildren(rows.length
    ? el("ul", "", ...rows.map((r) => el("li", `${r.name}: ${fmt.format(r.individuals)} people, ${r.km} km`)))
    : el("p", `No site within ${km} km of this point.`));
}

let latest = 0;
async function refresh() {
  const ticket = ++latest, p = params();
  $<HTMLAnchorElement>("#export").href = `/api/export.csv?${p}`;
  try {
    const [sites, trend, clusters] = await Promise.all([
      api<SiteCollection>(`/api/sites?${p}`), api<Trend[]>(`/api/trend?${p}`),
      $<HTMLInputElement>("#showClusters").checked ? api<Cluster[]>(`/api/clusters?${p}`) : [],
    ]);
    if (ticket !== latest) return; // a newer filter choice is already loading
    drawSites(sites); drawTrend(trend, Number(p.get("round"))); drawClusters(clusters);
    await drawNearby();
    showError();
  } catch (e) { showError(e); }
}

function drawIssues(rows: Issue[]) {
  const line = (tag: string, cells: string[]) => el("tr", "", ...cells.map((c) => el(tag, c)));
  $("#issues").replaceChildren(rows.length
    ? el("table", "", el("thead", "", line("th", ["Result", "Rule", "Site", "Detail", "Source"])),
        el("tbody", "", ...rows.map((i) => line("td", [i.severity === "error" ? "Rejected" : "To review", label(i.rule), i.site_code ?? "Unknown",
          i.message, `${i.source_file}, line ${i.source_row}`]))))
    : el("p", "No issues recorded."));
}

async function start() {
  try {
    const o = await api<Options>("/api/options");
    const option = (v: string, t: string) => new Option(t, v);
    const round = form.elements.namedItem("round") as HTMLSelectElement;
    round.append(...o.rounds.map((r) => option(String(r.round), `${r.round} (${month(r.start)})`)));
    if (!o.rounds.length) throw new Error("No survey file has been imported yet.");
    round.selectedIndex = o.rounds.length - 1;
    (form.elements.namedItem("admin1") as HTMLSelectElement).append(...o.admin1.map((a) => option(a, a)));
    for (const t of o.towns) L.tooltip({ permanent: true, direction: "bottom", className: "town", offset: [0, 6] })
      .setLatLng([t.lat, t.lon]).setContent(el("span", t.name)).addTo(map);
    drawIssues(await api<Issue[]>("/api/issues"));
    await refresh();
  } catch (e) { showError(e); }
}
form.addEventListener("change", refresh);
form.addEventListener("submit", (e) => e.preventDefault());
$("#radius").addEventListener("change", () => drawNearby().catch(showError));
map.on("click", (e) => { point = e.latlng; drawNearby().catch(showError); });
start();
