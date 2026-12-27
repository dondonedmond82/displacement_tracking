import * as echarts from "echarts/core";
import { BarChart, BoxplotChart, HeatmapChart, LineChart, PieChart, ScatterChart } from "echarts/charts";
import { AriaComponent, GridComponent, LegendComponent, TooltipComponent, VisualMapComponent } from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import { can } from "./api";
import { classifyGrowth, forecast, linearFit, predictRound, type PanelRow } from "./models";
import { boxStats, histogram, sumBy } from "./stats";
import { dec, label, lang, num, pct, short, t, type Key } from "./i18n";
import { el, type Breakdown, type SiteProps } from "./types";

echarts.use([BarChart, BoxplotChart, HeatmapChart, LineChart, PieChart, ScatterChart,
  AriaComponent, GridComponent, LegendComponent, TooltipComponent, VisualMapComponent, SVGRenderer]);

// Colour belongs to the category: filtering never repaints it. Both sets pass colour-blind checks.
const CAUSES = { conflict: "#257de0", flood: "#f47230", other: "#00b894" } as const;
const TYPES = { camp: "#6a4ce2", host_community: "#ee7fac", collective_centre: "#008a17" } as const;
const ONE = "#0b6e8a", INK = "#1c2b33", MUTED = "#5b6b73", LINE = "#e3e9eb";
const RAMP = ["#e6f1fe", "#9dc8f7", "#519ced", "#2370cd", "#0e3d7e"];

const esc = echarts.format.encodeHTML;
const grid = { left: 8, right: 18, top: 34, bottom: 8, outerBoundsMode: "same", outerBoundsContain: "all" };
const nameStyle = { color: MUTED, fontSize: 12 };
const value = (name: string, horizontal = false) => ({ type: "value" as const, name, nameLocation: "middle" as const, nameGap: horizontal ? 28 : 46,
  nameTextStyle: nameStyle, axisLabel: { color: MUTED, formatter: short }, splitLine: { lineStyle: { color: LINE } } });
const category = (data: string[], name = "") => ({ type: "category" as const, data, name, nameLocation: "middle" as const, nameGap: 28, nameTextStyle: nameStyle,
  axisLabel: { color: MUTED }, axisTick: { show: false }, axisLine: { lineStyle: { color: "#b9c5c9" } } });
const legend = { top: 0, left: 0, icon: "roundRect", itemWidth: 12, itemHeight: 12, textStyle: { color: INK } };
const people = (v: unknown) => t("n.people", { n: num(Number(v)) });

const instances = new Map<string, echarts.ECharts>();
function draw(id: string, option: echarts.EChartsCoreOption | null, emptyText = t("none")) {
  const description = t(`${id.slice(2)}.title` as Key);
  const box = document.getElementById(id)!;
  if (!box.offsetParent) return; // hidden tab: drawn when it is opened
  let chart = instances.get(id);
  if (!option) {
    chart?.dispose(); instances.delete(id);
    box.replaceChildren(el("p", emptyText));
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
const allTabs = [...document.querySelectorAll<HTMLButtonElement>("[role=tab]")], tabs = () => allTabs.filter((b) => !b.hidden);
function openTab(tab: HTMLButtonElement) {
  for (const b of allTabs) {
    const on = b === tab;
    b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1;
    document.getElementById(b.getAttribute("aria-controls")!)!.hidden = !on;
  }
  history.replaceState(null, "", `#${tab.id.slice(2)}`);
  document.body.dataset.view = tab.id.slice(2);
  tab.scrollIntoView({ block: "nearest", inline: "nearest" });
  if (last) drawCharts(...last);
  document.dispatchEvent(new Event("viewchange"));
}
const fromAddress = () => tabs().find((b) => b.id === `t-${location.hash.slice(1)}`);
export const startViews = () => openTab(fromAddress() ?? tabs()[0]!);
addEventListener("hashchange", () => { const b = fromAddress(); if (b) openTab(b); });
allTabs.forEach((tab) => {
  tab.addEventListener("click", () => openTab(tab));
  tab.addEventListener("keydown", (e) => {
    const list = tabs(), i = list.indexOf(tab), to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = list[(to + list.length) % list.length]!;
    openTab(next); next.focus();
  });
});

/** One sentence per graph, worked out from the filtered data. */
function writeFindings(sites: SiteProps[], rows: Breakdown[]) {
  const set = (id: string, text: string | null) => { document.getElementById(`f-${id}`)!.textContent = text ?? t("none"); };
  const total = sites.reduce((n, s) => n + s.individuals, 0), share = (n: number) => pct(n / (total || 1));
  const most = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1])[0];
  const lead = (key: "cause" | "admin1" | "priority_need") => most(sumBy(sites, (s) => s[key], (s) => s.individuals));
  const perRound = [...sumBy(rows, (r) => String(r.round), (r) => r.individuals)].sort((a, b) => Number(a[0]) - Number(b[0]));
  const first = perRound[0], end = perRound.at(-1), low = (text: string) => text.toLowerCase();
  const peak = most(sumBy(rows, (r) => `${r.cause}|${r.round}`, (r) => r.individuals)), [cause, at] = peak?.[0].split("|") ?? [];
  set("line", peak ? t("f.line", { cause: low(label(cause!)), round: at!, n: num(peak[1]) }) : null);
  set("area", first && end ? t("f.area", { a: num(first[1]), ra: first[0], b: num(end[1]), rb: end[0] }) : null);
  const need = lead("priority_need"), area = lead("admin1"), main = lead("cause"), inline = (code: string) => (lang === "fr" ? low(label(code)) : label(code));
  set("bar", need ? t("f.bar", { need: inline(need[0]), n: num(need[1]), pct: share(need[1]) }) : null);
  set("barh", area ? t("f.barh", { area: area[0], n: num(area[1]), pct: share(area[1]) }) : null);
  set("pie", main ? t("f.pie", { cause: inline(main[0]), n: num(main[1]), pct: share(main[1]) }) : null);
  const sizes = sites.map((s) => s.individuals).sort((a, b) => a - b), households = sites.reduce((n, s) => n + s.households, 0);
  set("hist", sizes.length ? t("f.hist", { sites: sizes.length, a: num(sizes[0]!), b: num(sizes.at(-1)!) }) : null);
  set("scatter", households ? t("f.scatter", { n: dec(total / households) }) : null);
  const medians = [...new Set(sites.map((s) => s.type))].map((k) => [k, boxStats(sites.filter((s) => s.type === k).map((s) => s.individuals))!.median] as const).sort((a, b) => b[1] - a[1]);
  set("box", medians[0] ? t("f.box", { type: low(label(medians[0][0])), n: num(medians[0][1]) }) : null);
  const cell = most(sumBy(rows, (r) => `${r.admin1}|${r.round}`, (r) => r.individuals)), [place, when] = cell?.[0].split("|") ?? [];
  set("heat", cell ? t("f.heat", { area: place!, round: when!, n: num(cell[1]) }) : null);
  set("table", sites.length ? t("f.table", { sites: sites.length, n: num(total), households: num(households) }) : null);
}

export function drawCharts(sites: SiteProps[], rows: Breakdown[], round: number, panel: PanelRow[]) {
  last = [sites, rows, round, panel];
  writeFindings(sites, rows);
  const rounds = [...new Set(rows.map((r) => r.round))].sort((a, b) => a - b);
  const some = sites.length > 0, any = rows.length > 0;
  const byRound = (key: "cause" | "type", k: string) => {
    const m = sumBy(rows.filter((r) => r[key] === k), (r) => String(r.round), (r) => r.individuals);
    return rounds.map((r) => m.get(String(r)) ?? 0);
  };
  const axisTip = { trigger: "axis" as const, valueFormatter: people };

  const causes = present(CAUSES, rows, "cause");
  draw("c-line", any ? {
    legend, grid, tooltip: axisTip, xAxis: category(rounds.map(String), t("round")), yAxis: value(t("people")),
    series: causes.map((c) => ({ type: "line", name: label(c), data: byRound("cause", c), color: CAUSES[c], lineStyle: { width: 2 }, symbol: "circle", symbolSize: 8 })),
  } : null);

  const types = present(TYPES, rows, "type");
  draw("c-area", any ? {
    legend, grid, tooltip: axisTip, xAxis: { ...category(rounds.map(String), t("round")), boundaryGap: false }, yAxis: value(t("people")),
    series: types.map((t) => ({ type: "line", name: label(t), stack: "all", data: byRound("type", t), color: TYPES[t], symbol: "circle", showSymbol: rounds.length === 1,
      lineStyle: { width: 2, color: "#fff" }, areaStyle: { color: TYPES[t], opacity: 0.85 } })),
  } : null);

  const needs = [...sumBy(sites, (s) => label(s.priority_need), (s) => s.individuals)].sort((a, b) => b[1] - a[1]);
  draw("c-bar", some ? {
    grid: { ...grid, top: 24 }, tooltip: { trigger: "item", formatter: (p: any) => `${esc(p.name)}: ${people(p.value)}` }, xAxis: category(needs.map((n) => n[0])), yAxis: value(t("people")),
    series: [{ type: "bar", data: needs.map((n) => n[1]), color: ONE, barMaxWidth: 44, itemStyle: { borderRadius: [4, 4, 0, 0] },
      label: { show: true, position: "top", color: INK, formatter: (p: any) => short(p.value) } }],
  } : null);

  const areas = [...sumBy(sites, (s) => s.admin1, (s) => s.individuals)].sort((a, b) => a[1] - b[1]);
  draw("c-barh", some ? {
    grid: { ...grid, top: 6, right: 44 }, tooltip: { trigger: "item", formatter: (p: any) => `${esc(p.name)}: ${people(p.value)}` }, yAxis: category(areas.map((a) => a[0])), xAxis: value(t("people"), true),
    series: [{ type: "bar", data: areas.map((a) => a[1]), color: ONE, barMaxWidth: 20, itemStyle: { borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: "right", color: INK, formatter: (p: any) => short(p.value) } }],
  } : null);

  const bins = histogram(sites.map((s) => s.individuals));
  draw("c-hist", some ? {
    grid: { ...grid, top: 24 }, xAxis: { ...category(bins.map((b) => short(b.from)), t("ax.hist")) }, yAxis: { ...value(t("sites")), minInterval: 1 },
    tooltip: { trigger: "item", formatter: (p: any) => { const b = bins[p.dataIndex]!; return t("tip.range", { a: num(b.from), b: num(b.to - 1), n: b.count }); } },
    series: [{ type: "bar", data: bins.map((b) => b.count), color: ONE, barCategoryGap: "3%" }],
  } : null);

  const siteCauses = present(CAUSES, sites, "cause");
  draw("c-scatter", some ? {
    legend, grid, xAxis: { ...value(t("households"), true), scale: false }, yAxis: value(t("people")),
    tooltip: { trigger: "item", formatter: (p: any) => { const s = p.data.site as SiteProps;
      return `<b>${esc(s.name)}</b><br>${t("tip.site", { households: num(s.households), n: num(s.individuals) })}<br>${esc(label(s.cause))}`; } },
    series: siteCauses.map((c) => ({ type: "scatter", name: label(c), color: CAUSES[c], symbolSize: 11, itemStyle: { borderColor: "#fff", borderWidth: 1.5, opacity: 0.9 },
      data: sites.filter((s) => s.cause === c).map((site) => ({ value: [site.households, site.individuals], site })) })),
  } : null);

  const siteTypes = present(TYPES, sites, "type");
  const boxes = siteTypes.map((t) => boxStats(sites.filter((s) => s.type === t).map((s) => s.individuals))!);
  draw("c-box", some ? {
    grid: { ...grid, top: 16 }, xAxis: category(siteTypes.map(label)), yAxis: value(t("ax.box")),
    tooltip: { trigger: "item", formatter: (p: any) => {
      if (p.seriesType === "scatter") return t("tip.outlier", { n: num(p.value[1]) });
      const b = boxes[p.dataIndex]!, line = (k: Key, v: number) => `${t(k)}: ${num(v)}`;
      return [`<b>${esc(p.name)}</b>`, line("tip.high", b.high), line("tip.q3", b.q3), line("tip.median", b.median), line("tip.q1", b.q1), line("tip.low", b.low)].join("<br>"); } },
    series: [{ type: "boxplot", boxWidth: [20, 60], data: boxes.map((b) => [b.low, b.q1, b.median, b.q3, b.high]), itemStyle: { color: "#cfe4ea", borderColor: ONE, borderWidth: 2 } },
      { type: "scatter", symbolSize: 8, color: ONE, data: boxes.flatMap((b, i) => b.outliers.map((v) => [i, v])) }],
  } : null);

  const shares = siteCauses.map((c) => ({ name: label(c), value: sites.reduce((n, s) => n + (s.cause === c ? s.individuals : 0), 0), itemStyle: { color: CAUSES[c] } }));
  const all = shares.reduce((n, x) => n + x.value, 0) || 1;
  draw("c-pie", some ? {
    tooltip: { trigger: "item", formatter: (p: any) => `${esc(p.name)}: ${people(p.value)} (${pct(p.value / all)})` },
    series: [{ type: "pie", radius: innerWidth < 600 ? "56%" : "72%", data: shares, itemStyle: { borderColor: "#fff", borderWidth: 2 }, labelLine: { length: 8, length2: 4 }, label: { overflow: "none", color: INK, fontSize: 13, formatter: (p: any) => `${p.name}\n${pct(p.value / all)}` } }],
  } : null);

  const heatAreas = [...new Set(rows.map((r) => r.admin1))].sort().reverse();
  const cells = [...sumBy(rows, (r) => `${rounds.indexOf(r.round)}|${heatAreas.indexOf(r.admin1)}`, (r) => r.individuals)].map(([k, v]) => [...k.split("|").map(Number), v]);
  draw("c-heat", any ? {
    grid: { ...grid, top: 6, bottom: 48 }, xAxis: category(rounds.map(String), t("round")), yAxis: category(heatAreas),
    tooltip: { trigger: "item", formatter: (p: any) => t("tip.heat", { area: esc(heatAreas[p.value[1]]!), round: rounds[p.value[0]]!, n: num(p.value[2]) }) },
    visualMap: { min: 0, max: Math.max(...cells.map((c) => c[2]!), 1), orient: "horizontal", left: "center", bottom: 0, itemHeight: 160, itemWidth: 12, inRange: { color: RAMP },
      text: [t("heat.more"), t("heat.fewer")], textStyle: { color: MUTED }, formatter: (v: unknown) => short(Math.round(Number(v))) },
    series: [{ type: "heatmap", data: cells, itemStyle: { borderColor: "#fff", borderWidth: 2 } }],
  } : null);

  drawModels(panel, round);
  document.querySelectorAll(".round-name").forEach((n) => { n.textContent = t("round.n", { n: round }); });
  drawTable(sites);
}

const say = (id: string, finding: string, check = "") => {
  document.getElementById(`f-${id}`)!.textContent = finding;
  document.getElementById(`k-${id}`)!.textContent = check;
};
const versus = (model: number, simple: number, show: (n: number) => string) =>
  `${t("versus", { a: show(model), b: show(simple) })} ${t(model < simple * 0.95 ? "versus.better" : model > simple * 1.05 ? "versus.worse" : "versus.same")}`;

function drawModels(panel: PanelRow[], round: number) {
  const point = { symbolSize: 11, itemStyle: { borderColor: "#fff", borderWidth: 1.5, opacity: 0.9 } };
  const rule = { type: "line" as const, showSymbol: false, silent: true, tooltip: { show: false } };

  // Linear regression
  const now = panel.filter((r) => r.round === round && !r.flagged);
  const fit = linearFit(now.map((r) => r.households), now.map((r) => r.individuals));
  const few = t("few.sites");
  if (!fit) { draw("c-linreg", null, few); say("linreg", few); }
  else {
    const xs = now.map((r) => r.households), ends = [Math.min(...xs), Math.max(...xs)];
    draw("c-linreg", {
      legend, grid, xAxis: value(t("households"), true), yAxis: value(t("people")),
      tooltip: { trigger: "item", formatter: (p: any) => { const r = p.data.row as PanelRow;
        return `<b>${esc(r.name)}</b><br>${t("tip.site", { households: num(r.households), n: num(r.individuals) })}<br>${t("tip.line", { n: num(fit.intercept + fit.slope * r.households) })}`; } },
      series: [{ type: "scatter", name: t("sites"), color: CAUSES.conflict, ...point, data: now.map((row) => ({ value: [row.households, row.individuals], row })) },
        { ...rule, name: t("fitted"), color: CAUSES.flood, lineStyle: { width: 2.5 }, data: ends.map((x) => [x, fit.intercept + fit.slope * x]) }],
    });
    say("linreg", t("f.linreg", { n: dec(fit.slope) }),
      fit.r2 === null ? "" : t("k.linreg", { r2: dec(fit.r2, 2), pct: pct(fit.r2, 0) }));
  }

  // Multiple regression
  const reg = predictRound(panel, round), early = t("few.history");
  if (!reg) { draw("c-regression", null, early); say("regression", early); }
  else {
    const top = Math.max(...reg.points.flatMap((p) => [p.actual, p.predicted]));
    draw("c-regression", {
      legend, grid, xAxis: value(t("ax.predicted"), true), yAxis: value(t("ax.actual")),
      tooltip: { trigger: "item", formatter: (p: any) => `<b>${esc(p.data.name)}</b><br>${t("tip.predicted", { n: num(p.value[0]) })}<br>${t("tip.actual", { n: num(p.value[1]) })}` },
      series: [{ type: "scatter", name: t("sites"), color: CAUSES.conflict, ...point, data: reg.points.map((p) => ({ name: p.name, value: [p.predicted, p.actual] })) },
        { ...rule, name: t("perfect"), color: MUTED, lineStyle: { width: 2, type: "dashed" }, data: [[0, 0], [top, top]] }],
    });
    const worst = [...reg.points].sort((a, b) => Math.abs(b.actual - b.predicted) - Math.abs(a.actual - a.predicted))[0]!;
    say("regression", t("f.regression", { round, name: worst.name, a: num(worst.actual), b: num(worst.predicted) }),
      versus(reg.error, reg.naiveError, (n) => t("per.site", { n: num(n) })));
  }

  // Classification
  const cls = classifyGrowth(panel), rare = t("few.growth");
  if (!cls) { draw("c-classification", null, rare); say("classification", rare); }
  else {
    const cells = [[0, 1, cls.hit, t("correct")], [1, 1, cls.missed, t("missed")], [0, 0, cls.falseAlarm, t("false.alarm")], [1, 0, cls.correctNo, t("correct")]] as const;
    const high = Math.max(...cells.map((c) => c[2]), 1);
    draw("c-classification", {
      grid: { ...grid, top: 6 }, xAxis: { ...category([t("growth"), t("no.growth")], t("ax.prediction")), splitArea: { show: false } }, yAxis: { ...category([t("no.growth"), t("growth")], t("ax.happened")), nameGap: lang === "fr" ? 96 : 76 },
      tooltip: { trigger: "item", formatter: (p: any) => t("tip.cases", { n: p.value[2], what: cells[p.dataIndex]![3] }) },
      visualMap: { show: false, min: 0, max: high, inRange: { color: RAMP } },
      series: [{ type: "heatmap", itemStyle: { borderColor: "#fff", borderWidth: 3 },
        data: cells.map(([x, y, n]) => ({ value: [x, y, n], label: { color: n / high > 0.45 ? "#fff" : INK } })),
        label: { show: true, fontSize: 18, lineHeight: 24, formatter: (p: any) => `${p.value[2]}\n${cells[p.dataIndex]![3]}` } }],
    });
    say("classification", t("f.classification", { hit: cls.hit, all: cls.hit + cls.missed, false: cls.falseAlarm }),
      t("k.classification", { from: cls.from, to: cls.to, pct: pct(cls.accuracy), n: cls.n, base: pct(cls.baseline) }));
  }

  // Forecasting
  const fc = forecast(panel), short8 = t("few.rounds");
  if (!fc) { draw("c-forecast", null, short8); say("forecast", short8); }
  else {
    const h = fc.history, end = h.at(-1)!, gap = h.slice(0, -1).map(() => null);
    const next = [{ round: end.round, value: end.total, low: end.total, high: end.total }, ...fc.next];
    draw("c-forecast", {
      legend: { ...legend, data: [t("recorded"), t("forecasted"), t("range80")] }, grid, xAxis: category([...h.map((x) => String(x.round)), ...fc.next.map((x) => String(x.round))], t("round")),
      yAxis: { ...value(t("people")), scale: true },
      tooltip: { trigger: "axis", formatter: (ps: any) => { const i = ps[0].dataIndex, f = fc.next[i - h.length];
        return f ? `${t("tip.forecast", { n: f.round })}<br>${people(f.value)}<br>${t("tip.80", { low: num(f.low), high: num(f.high) })}` : `${t("round.n", { n: h[i]!.round })}<br>${people(h[i]!.total)}`; } },
      series: [
        { type: "line", name: "low", stack: "range", stackStrategy: "all", data: [...gap, ...next.map((n) => n.low)], symbol: "none", lineStyle: { opacity: 0 }, silent: true },
        { type: "line", name: t("range80"), stack: "range", stackStrategy: "all", data: [...gap, ...next.map((n) => n.high - n.low)], symbol: "none", lineStyle: { opacity: 0 }, areaStyle: { color: "#fbd3bd", opacity: 0.8 }, color: "#fbd3bd", silent: true },
        { type: "line", name: t("recorded"), data: h.map((x) => x.total), color: CAUSES.conflict, lineStyle: { width: 2 }, symbol: "circle", symbolSize: 8 },
        { type: "line", name: t("forecasted"), data: [...gap, ...next.map((n) => n.value)], color: CAUSES.flood, lineStyle: { width: 2, type: "dashed" }, symbol: "circle", symbolSize: 8 }],
    });
    const f = fc.next.at(-1)!;
    say("forecast", t("f.forecast", { n: num(f.value), round: f.round, low: num(f.low), high: num(f.high) }), versus(fc.error, fc.naiveError, pct));
  }
}

const ICONS = {
  edit: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16l1-4 8.500-8.500 3 3L8 15z"/></svg>',
  delete: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11"/></svg>',
};
const COLUMNS: [keyof SiteProps, Key][] = [["name", "site"], ["admin1", "prefecture"], ["type", "type"], ["cause", "cause"],
  ["priority_need", "need"], ["households", "households"], ["individuals", "people"], ["assessed_on", "assessed"]];
let sort: { key: keyof SiteProps; dir: 1 | -1 } = { key: "individuals", dir: -1 };

function drawTable(sites: SiteProps[]) {
  const box = document.getElementById("c-table")!;
  if (!sites.length) { box.replaceChildren(el("p", t("none"))); return; }
  const rows = [...sites].sort((a, b) => {
    const x = a[sort.key], y = b[sort.key];
    return sort.dir * (typeof x === "number" ? x - (y as number) : x.localeCompare(y as string, lang));
  });
  const head = el("tr", "", ...COLUMNS.map(([key, text]) => {
    const on = sort.key === key, button = el("button", t(text) + (on ? (sort.dir > 0 ? " ▲" : " ▼") : "")) as HTMLButtonElement;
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
  // Only the actions that the account may use are shown. The server checks them again.
  const actions = can("can_update") || can("can_delete");
  if (actions) head.append(Object.assign(el("th", t("actions")), { className: "row-actions" }));
  const act = (s: SiteProps, kind: "edit" | "delete") => {
    const b = el("button"); if (kind === "delete") b.className = "danger";
    b.innerHTML = ICONS[kind]; b.title = t(kind); b.setAttribute("aria-label", `${t(kind)}: ${s.name}`);
    b.onclick = () => document.dispatchEvent(new CustomEvent("record", { detail: { kind, site: s } }));
    return b;
  };
  const body = rows.map((s) => el("tr", "", ...COLUMNS.map(([key]) => {
    const v = s[key], td = el("td", typeof v === "number" ? num(v) : ["type", "cause", "priority_need"].includes(key) ? label(v) : v);
    if (typeof v === "number") td.className = "num";
    return td;
  }), ...(actions ? [Object.assign(el("td", "", ...(can("can_update") ? [act(s, "edit")] : []), ...(can("can_delete") ? [act(s, "delete")] : [])), { className: "row-actions" })] : [])));
  const top = box.scrollTop;
  box.replaceChildren(el("table", "", el("thead", "", head), el("tbody", "", ...body)));
  box.scrollTop = top;
}
