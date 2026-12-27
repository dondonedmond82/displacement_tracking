import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { drawCharts, startViews } from "./charts";
import type { PanelRow } from "./models";
import { el, fmt, label, type Breakdown, type SiteProps } from "./types";

interface SiteCollection { features: { geometry: { coordinates: [number, number] }; properties: SiteProps }[] }
interface Trend { round: number; start: string; individuals: number; sites: number }
interface Cluster { cluster: number; sites: number; individuals: number; lat: number; lon: number }
interface Near { name: string; individuals: number; km: number }
interface Issue { rule: string; severity: string; message: string; site_code: string | null; source_row: number; source_file: string }
interface Options { rounds: { round: number; start: string }[]; admin1: string[]; towns: { name: string; lat: number; lon: number }[] }

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const month = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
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
/** Set until the map has been fitted once; a hidden map has no size to fit. */
let fitMap: (() => void) | null = null;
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
}

function drawTiles(sites: SiteProps[], trend: Trend[], round: number) {
  const total = (k: "individuals" | "households") => sites.reduce((n, s) => n + s[k], 0);
  const people = total("individuals"), before = trend.filter((t) => t.round < round).at(-1);
  const diff = before?.individuals ? (100 * (people - before.individuals)) / before.individuals : null;
  const tiles: [string, string][] = [["Displaced people", fmt.format(people)],
    [before ? `Change since round ${before.round}` : "Change", diff === null ? "Not available" : `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${Math.abs(diff).toFixed(1)}%`],
    ["Households", fmt.format(total("households"))], ["Sites", fmt.format(sites.length)]];
  $("#tiles").replaceChildren(...tiles.map(([k, v]) => el("div", "", el("dt", k), el("dd", v))));
  $("#f-map").textContent = sites.length
    ? `${sites.length} sites in ${new Set(sites.map((s) => s.admin1)).size} prefectures. The largest is ${sites[0]!.name}, with ${fmt.format(sites[0]!.individuals)} people.`
    : "No data matches these filters.";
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

function drawIssues(rows: Issue[]) {
  const line = (tag: string, cells: string[]) => el("tr", "", ...cells.map((c) => el(tag, c)));
  const rejected = rows.filter((i) => i.severity === "error").length;
  $("#f-quality").textContent = `${rejected} problems led to a rejected row, and ${rows.length - rejected} need a review.`;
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
    round.options[o.rounds.length - 1]!.defaultSelected = true;
    round.selectedIndex = o.rounds.length - 1;
    (form.elements.namedItem("admin1") as HTMLSelectElement).append(...o.admin1.map((a) => option(a, a)));
    fitMap = () => { map.invalidateSize(); map.fitBounds(L.latLngBounds(o.towns.map((t) => [t.lat, t.lon])).pad(0.08), { animate: false }); };
    if ($("#map").offsetParent) { fitMap(); fitMap = null; }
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
form.addEventListener("reset", () => setTimeout(refresh));
document.addEventListener("viewchange", () => {
  if (!$("#map").offsetParent) return;
  if (fitMap) { fitMap(); fitMap = null; } else map.invalidateSize();
});
new ResizeObserver(() => { if ($("#map").offsetParent) map.invalidateSize(); }).observe($("#map"));
startViews();
start();
