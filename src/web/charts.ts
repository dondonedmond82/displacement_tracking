import * as echarts from "echarts/core";
import { BarChart, BoxplotChart, HeatmapChart, LineChart, PieChart, ScatterChart } from "echarts/charts";
import { AriaComponent, GridComponent, LegendComponent, TooltipComponent, VisualMapComponent } from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import { boxStats, histogram, sumBy } from "./stats";
import { el, fmt, label, type Breakdown, type SiteProps } from "./types";

echarts.use([BarChart, BoxplotChart, HeatmapChart, LineChart, PieChart, ScatterChart,
  AriaComponent, GridComponent, LegendComponent, TooltipComponent, VisualMapComponent, SVGRenderer]);

// Colour belongs to the category: filtering never repaints it. Both sets pass colour-blind checks.
const CAUSES = { conflict: "#257de0", flood: "#f47230", other: "#00b894" } as const;
const TYPES = { camp: "#6a4ce2", host_community: "#ee7fac", collective_centre: "#008a17" } as const;
const ONE = "#0b6e8a", INK = "#1c2b33", MUTED = "#5b6b73", LINE = "#e3e9eb";
const RAMP = ["#e6f1fe", "#9dc8f7", "#519ced", "#2370cd", "#0e3d7e"];

const esc = echarts.format.encodeHTML;
const short = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n));
const grid = { left: 8, right: 18, top: 34, bottom: 8, outerBoundsMode: "same", outerBoundsContain: "all" };
const nameStyle = { color: MUTED, fontSize: 12 };
const value = (name: string, horizontal = false) => ({ type: "value" as const, name, nameLocation: "middle" as const, nameGap: horizontal ? 28 : 46,
  nameTextStyle: nameStyle, axisLabel: { color: MUTED, formatter: short }, splitLine: { lineStyle: { color: LINE } } });
const category = (data: string[], name = "") => ({ type: "category" as const, data, name, nameLocation: "middle" as const, nameGap: 28, nameTextStyle: nameStyle,
  axisLabel: { color: MUTED }, axisTick: { show: false }, axisLine: { lineStyle: { color: "#b9c5c9" } } });
const legend = { top: 0, left: 0, icon: "roundRect", itemWidth: 12, itemHeight: 12, textStyle: { color: INK } };
const people = (v: unknown) => `${fmt.format(Number(v))} people`;

const instances = new Map<string, echarts.ECharts>();
function draw(id: string, description: string, option: echarts.EChartsCoreOption | null) {
  const box = document.getElementById(id)!;
  if (!box.offsetParent) return; // hidden tab: drawn when it is opened
  let chart = instances.get(id);
  if (!option) {
    chart?.dispose(); instances.delete(id);
    box.replaceChildren(el("p", "No data matches these filters."));
    return;
  }
  if (!chart) {
    box.replaceChildren();
    chart = echarts.init(box, undefined, { renderer: "svg" });
    instances.set(id, chart);
  } else chart.resize();
  chart.setOption({ animation: false, textStyle: { fontFamily: "system-ui, sans-serif" }, aria: { enabled: true, label: { description } }, ...option }, true);
}
new ResizeObserver(() => instances.forEach((c) => { if (c.getDom().offsetParent) c.resize(); })).observe(document.getElementById("views")!);

const present = <K extends string>(all: Record<K, string>, rows: { [k: string]: any }[], key: string) =>
  (Object.keys(all) as K[]).filter((k) => rows.some((r) => r[key] === k));

let last: Parameters<typeof drawCharts> | null = null;

/** Side menu: click, or the arrow, Home and End keys. The view is kept in the address, so it can be linked. */
const tabs = [...document.querySelectorAll<HTMLButtonElement>("[role=tab]")];
function openTab(tab: HTMLButtonElement) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")!)!.hidden = !on;
  }
  const view = tab.id.slice(2);
  document.querySelectorAll<HTMLElement>(".about").forEach((a) => { a.hidden = a.dataset.view !== view; });
  history.replaceState(null, "", `#${view}`);
  tab.scrollIntoView({ block: "nearest", inline: "nearest" });
  if (last) drawCharts(...last);
  document.dispatchEvent(new Event("viewchange"));
}
export function startViews() {
  const fromAddress = () => tabs.find((t) => t.id === `t-${location.hash.slice(1)}`);
  openTab(fromAddress() ?? tabs[0]!);
  addEventListener("hashchange", () => { const t = fromAddress(); if (t) openTab(t); });
}
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => openTab(tab));
  tab.addEventListener("keydown", (e) => {
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length]!;
    openTab(next); next.focus();
  });
});

/** One sentence per graph, worked out from the filtered data. */
function writeFindings(sites: SiteProps[], rows: Breakdown[]) {
  const set = (id: string, text: string | null) => { document.getElementById(`f-${id}`)!.textContent = text ?? "No data matches these filters."; };
  const total = sites.reduce((n, s) => n + s.individuals, 0), pct = (n: number) => `${((100 * n) / (total || 1)).toFixed(1)}%`;
  const most = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1])[0];
  const lead = (key: "cause" | "type" | "admin1" | "priority_need", text: (k: string, n: number) => string) => {
    const m = most(sumBy(sites, (s) => s[key], (s) => s.individuals));
    return m ? text(key === "admin1" ? m[0] : label(m[0]), m[1]) : null;
  };
  const perRound = [...sumBy(rows, (r) => String(r.round), (r) => r.individuals)].sort((a, b) => Number(a[0]) - Number(b[0]));
  const first = perRound[0], end = perRound.at(-1), causePeak = most(sumBy(rows, (r) => `${label(r.cause)}|${r.round}`, (r) => r.individuals));
  set("line", causePeak ? `The highest point is ${causePeak[0].split("|")[0]!.toLowerCase()} in round ${causePeak[0].split("|")[1]}, with ${people(causePeak[1])}.` : null);
  set("area", first && end ? `The total went from ${people(first[1])} in round ${first[0]} to ${fmt.format(end[1])} in round ${end[0]}.` : null);
  set("bar", lead("priority_need", (k, n) => `${k} is the leading need, at sites with ${people(n)} (${pct(n)}).`));
  set("barh", lead("admin1", (k, n) => `${k} has the most displaced people: ${fmt.format(n)} (${pct(n)}).`));
  const sizes = sites.map((s) => s.individuals).sort((a, b) => a - b);
  set("hist", sizes.length ? `${sizes.length} sites, from ${fmt.format(sizes[0]!)} to ${people(sizes.at(-1))}.` : null);
  const households = sites.reduce((n, s) => n + s.households, 0);
  set("scatter", households ? `The average household has ${(total / households).toFixed(1)} people.` : null);
  const medians = [...new Set(sites.map((s) => s.type))].map((t) => [t, boxStats(sites.filter((s) => s.type === t).map((s) => s.individuals))!.median] as const).sort((a, b) => b[1] - a[1]);
  set("box", medians[0] ? `${label(medians[0][0])} sites have the highest median: ${people(Math.round(medians[0][1]))}.` : null);
  set("pie", lead("cause", (k, n) => `${k} accounts for ${pct(n)} of displaced people (${fmt.format(n)}).`));
  const cell = most(sumBy(rows, (r) => `${r.admin1}|${r.round}`, (r) => r.individuals));
  set("heat", cell ? `The highest figure is ${cell[0].split("|")[0]} in round ${cell[0].split("|")[1]}, with ${people(cell[1])}.` : null);
  set("table", sites.length ? `${sites.length} sites with ${people(total)} in ${fmt.format(households)} households.` : null);
}

export function drawCharts(sites: SiteProps[], rows: Breakdown[], round: number) {
  last = [sites, rows, round];
  writeFindings(sites, rows);
  const rounds = [...new Set(rows.map((r) => r.round))].sort((a, b) => a - b);
  const some = sites.length > 0, any = rows.length > 0;
  const byRound = (key: "cause" | "type", k: string) => {
    const m = sumBy(rows.filter((r) => r[key] === k), (r) => String(r.round), (r) => r.individuals);
    return rounds.map((r) => m.get(String(r)) ?? 0);
  };
  const axisTip = { trigger: "axis" as const, valueFormatter: people };

  const causes = present(CAUSES, rows, "cause");
  draw("c-line", "Line chart of displaced people by round and cause", any ? {
    legend, grid, tooltip: axisTip, xAxis: category(rounds.map(String), "Round"), yAxis: value("People"),
    series: causes.map((c) => ({ type: "line", name: label(c), data: byRound("cause", c), color: CAUSES[c], lineStyle: { width: 2 }, symbol: "circle", symbolSize: 8 })),
  } : null);

  const types = present(TYPES, rows, "type");
  draw("c-area", "Stacked area chart of displaced people by round and site type", any ? {
    legend, grid, tooltip: axisTip, xAxis: { ...category(rounds.map(String), "Round"), boundaryGap: false }, yAxis: value("People"),
    series: types.map((t) => ({ type: "line", name: label(t), stack: "all", data: byRound("type", t), color: TYPES[t], symbol: "circle", showSymbol: rounds.length === 1,
      lineStyle: { width: 2, color: "#fff" }, areaStyle: { color: TYPES[t], opacity: 0.85 } })),
  } : null);

  const needs = [...sumBy(sites, (s) => label(s.priority_need), (s) => s.individuals)].sort((a, b) => b[1] - a[1]);
  draw("c-bar", "Bar chart of displaced people by priority need", some ? {
    grid: { ...grid, top: 24 }, tooltip: { trigger: "item", formatter: (p: any) => `${esc(p.name)}: ${people(p.value)}` }, xAxis: category(needs.map((n) => n[0])), yAxis: value("People"),
    series: [{ type: "bar", data: needs.map((n) => n[1]), color: ONE, barMaxWidth: 44, itemStyle: { borderRadius: [4, 4, 0, 0] },
      label: { show: true, position: "top", color: INK, formatter: (p: any) => short(p.value) } }],
  } : null);

  const areas = [...sumBy(sites, (s) => s.admin1, (s) => s.individuals)].sort((a, b) => a[1] - b[1]);
  draw("c-barh", "Horizontal bar chart of displaced people by prefecture", some ? {
    grid: { ...grid, top: 6, right: 44 }, tooltip: { trigger: "item", formatter: (p: any) => `${esc(p.name)}: ${people(p.value)}` }, yAxis: category(areas.map((a) => a[0])), xAxis: value("People", true),
    series: [{ type: "bar", data: areas.map((a) => a[1]), color: ONE, barMaxWidth: 20, itemStyle: { borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: "right", color: INK, formatter: (p: any) => short(p.value) } }],
  } : null);

  const bins = histogram(sites.map((s) => s.individuals));
  draw("c-hist", "Histogram of the number of people per site", some ? {
    grid: { ...grid, top: 24 }, xAxis: { ...category(bins.map((b) => short(b.from)), "People per site (start of each range)") }, yAxis: { ...value("Sites"), minInterval: 1 },
    tooltip: { trigger: "item", formatter: (p: any) => { const b = bins[p.dataIndex]!; return `${fmt.format(b.from)} to ${fmt.format(b.to - 1)} people: ${b.count} sites`; } },
    series: [{ type: "bar", data: bins.map((b) => b.count), color: ONE, barCategoryGap: "3%" }],
  } : null);

  const siteCauses = present(CAUSES, sites, "cause");
  draw("c-scatter", "Scatter plot of households against people for each site, by cause", some ? {
    legend, grid, xAxis: { ...value("Households", true), scale: false }, yAxis: value("People"),
    tooltip: { trigger: "item", formatter: (p: any) => { const s = p.data.site as SiteProps;
      return `<b>${esc(s.name)}</b><br>${fmt.format(s.households)} households, ${people(s.individuals)}<br>${esc(label(s.cause))}`; } },
    series: siteCauses.map((c) => ({ type: "scatter", name: label(c), color: CAUSES[c], symbolSize: 11, itemStyle: { borderColor: "#fff", borderWidth: 1.5, opacity: 0.9 },
      data: sites.filter((s) => s.cause === c).map((site) => ({ value: [site.households, site.individuals], site })) })),
  } : null);

  const siteTypes = present(TYPES, sites, "type");
  const boxes = siteTypes.map((t) => boxStats(sites.filter((s) => s.type === t).map((s) => s.individuals))!);
  draw("c-box", "Box plot of people per site for each site type", some ? {
    grid: { ...grid, top: 16 }, xAxis: category(siteTypes.map(label)), yAxis: value("People per site"),
    tooltip: { trigger: "item", formatter: (p: any) => {
      if (p.seriesType === "scatter") return `Outlier: ${people(p.value[1])}`;
      const b = boxes[p.dataIndex]!, n = (v: number) => fmt.format(Math.round(v));
      return `<b>${esc(p.name)}</b><br>Highest: ${n(b.high)}<br>Upper quartile: ${n(b.q3)}<br>Median: ${n(b.median)}<br>Lower quartile: ${n(b.q1)}<br>Lowest: ${n(b.low)}`; } },
    series: [{ type: "boxplot", boxWidth: [20, 60], data: boxes.map((b) => [b.low, b.q1, b.median, b.q3, b.high]), itemStyle: { color: "#cfe4ea", borderColor: ONE, borderWidth: 2 } },
      { type: "scatter", symbolSize: 8, color: ONE, data: boxes.flatMap((b, i) => b.outliers.map((v) => [i, v])) }],
  } : null);

  const shares = siteCauses.map((c) => ({ name: label(c), value: sites.reduce((n, s) => n + (s.cause === c ? s.individuals : 0), 0), itemStyle: { color: CAUSES[c] } }));
  draw("c-pie", "Pie chart of displaced people by cause", some ? {
    tooltip: { trigger: "item", formatter: (p: any) => `${esc(p.name)}: ${people(p.value)} (${p.percent.toFixed(1)}%)` },
    series: [{ type: "pie", radius: innerWidth < 600 ? "56%" : "72%", data: shares, itemStyle: { borderColor: "#fff", borderWidth: 2 }, labelLine: { length: 8, length2: 4 }, label: { overflow: "none", color: INK, fontSize: 13, formatter: (p: any) => `${p.name}\n${p.percent.toFixed(1)}%` } }],
  } : null);

  const heatAreas = [...new Set(rows.map((r) => r.admin1))].sort().reverse();
  const cells = [...sumBy(rows, (r) => `${rounds.indexOf(r.round)}|${heatAreas.indexOf(r.admin1)}`, (r) => r.individuals)].map(([k, v]) => [...k.split("|").map(Number), v]);
  draw("c-heat", "Heatmap of displaced people by prefecture and round", any ? {
    grid: { ...grid, top: 6, bottom: 48 }, xAxis: category(rounds.map(String), "Round"), yAxis: category(heatAreas),
    tooltip: { trigger: "item", formatter: (p: any) => `${esc(heatAreas[p.value[1]]!)}, round ${rounds[p.value[0]]}: ${people(p.value[2])}` },
    visualMap: { min: 0, max: Math.max(...cells.map((c) => c[2]!), 1), orient: "horizontal", left: "center", bottom: 0, itemHeight: 160, itemWidth: 12, inRange: { color: RAMP },
      text: ["More people", "Fewer"], textStyle: { color: MUTED }, formatter: (v: unknown) => short(Math.round(Number(v))) },
    series: [{ type: "heatmap", data: cells, itemStyle: { borderColor: "#fff", borderWidth: 2 } }],
  } : null);

  document.querySelectorAll(".round-name").forEach((n) => { n.textContent = `Round ${round}`; });
  drawTable(sites);
}

const COLUMNS: [keyof SiteProps, string][] = [["name", "Site"], ["admin1", "Prefecture"], ["type", "Type"], ["cause", "Cause"],
  ["priority_need", "Priority need"], ["households", "Households"], ["individuals", "People"], ["assessed_on", "Assessed"]];
let sort: { key: keyof SiteProps; dir: 1 | -1 } = { key: "individuals", dir: -1 };

function drawTable(sites: SiteProps[]) {
  const box = document.getElementById("c-table")!;
  if (!sites.length) { box.replaceChildren(el("p", "No data matches these filters.")); return; }
  const rows = [...sites].sort((a, b) => {
    const x = a[sort.key], y = b[sort.key];
    return sort.dir * (typeof x === "number" ? x - (y as number) : x.localeCompare(y as string, "en"));
  });
  const head = el("tr", "", ...COLUMNS.map(([key, text]) => {
    const on = sort.key === key, button = el("button", text + (on ? (sort.dir > 0 ? " ▲" : " ▼") : "")) as HTMLButtonElement;
    button.type = "button"; button.dataset.key = key;
    button.onclick = () => {
      sort = { key, dir: on ? (sort.dir === 1 ? -1 : 1) : typeof sites[0]![key] === "number" ? -1 : 1 };
      drawTable(sites);
      box.querySelector<HTMLButtonElement>(`[data-key=${key}]`)?.focus();
    };
    const th = el("th", "", button);
    if (on) th.setAttribute("aria-sort", sort.dir > 0 ? "ascending" : "descending");
    if (typeof sites[0]![key] === "number") th.className = "num";
    return th;
  }));
  const body = rows.map((s) => el("tr", "", ...COLUMNS.map(([key]) => {
    const v = s[key], td = el("td", typeof v === "number" ? fmt.format(v) : ["type", "cause", "priority_need"].includes(key) ? label(v) : v);
    if (typeof v === "number") td.className = "num";
    return td;
  })));
  const top = box.scrollTop;
  box.replaceChildren(el("table", "", el("thead", "", head), el("tbody", "", ...body)));
  box.scrollTop = top;
}
