/** Statistical models behind the "Models" views. No drawing here, so that they can be tested. */
export interface PanelRow {
  code: string; name: string; round: number; assessed_on: string; type: string; cause: string;
  households: number; individuals: number; flagged: boolean;
}

/** Solves A·x = b by Gaussian elimination with pivoting. */
export function solve(A: number[][], b: number[]): number[] {
  const n = b.length, m = A.map((r, i) => [...r, b[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[p]![c]!)) p = r;
    [m[c], m[p]] = [m[p]!, m[c]!];
    for (let r = c + 1; r < n; r++) {
      const f = m[r]![c]! / m[c]![c]!;
      for (let k = c; k <= n; k++) m[r]![k]! -= f * m[c]![k]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = m[r]![n]!;
    for (let k = r + 1; k < n; k++) s -= m[r]![k]! * x[k]!;
    x[r] = s / m[r]![r]!;
  }
  return x;
}
const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i]!, 0);
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

/** Weighted least squares. A very small ridge keeps it solvable when a filter leaves a predictor constant. */
function leastSquares(X: number[][], y: number[], w: number[] = y.map(() => 1), ridge = 1e-6): number[] {
  const n = X[0]!.length;
  const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => X.reduce((s, r, k) => s + w[k]! * r[i]! * r[j]!, i === j ? ridge : 0)));
  return solve(A, Array.from({ length: n }, (_, i) => X.reduce((s, r, k) => s + w[k]! * r[i]! * y[k]!, 0)));
}
function rSquared(actual: number[], predicted: number[]): number | null {
  const m = mean(actual), all = actual.reduce((s, v) => s + (v - m) ** 2, 0);
  return all === 0 ? null : 1 - actual.reduce((s, v, i) => s + (v - predicted[i]!) ** 2, 0) / all;
}
const meanError = (a: number[], b: number[]) => mean(a.map((v, i) => Math.abs(v - b[i]!)));

/** Straight line through (x, y), or null if there is too little data. */
export function linearFit(x: number[], y: number[]) {
  if (new Set(x).size < 3) return null;
  const mx = mean(x), my = mean(y);
  const slope = x.reduce((s, v, i) => s + (v - mx) * (y[i]! - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0);
  const intercept = my - slope * mx;
  return { slope, intercept, r2: rSquared(y, x.map((v) => intercept + slope * v)) };
}

interface Step { name: string; type: string; cause: string; round: number; before: number; now: number; floodRains: number }
/** Pairs each assessment with the previous round of the same site. Figures flagged for review are left out. */
export function steps(rows: PanelRow[]): Step[] {
  const known = new Map(rows.filter((r) => !r.flagged).map((r) => [`${r.code}|${r.round}`, r]));
  return [...known.values()].flatMap((r) => {
    const b = known.get(`${r.code}|${r.round - 1}`), month = Number(r.assessed_on.slice(5, 7));
    return b && b.individuals > 0 ? [{ name: r.name, type: r.type, cause: r.cause, round: r.round, before: b.individuals, now: r.individuals,
      floodRains: r.cause === "flood" && month >= 7 && month <= 10 ? 1 : 0 }] : [];
  });
}
const flags = (s: Step) => [+(s.type === "camp"), +(s.type === "host_community"), +(s.cause === "conflict"), +(s.cause === "flood")];

/** Multiple regression: learns from the rounds before `round`, then predicts `round`. */
export function predictRound(rows: PanelRow[], round: number) {
  const all = steps(rows), train = all.filter((s) => s.round < round), test = all.filter((s) => s.round === round);
  if (new Set(train.map((s) => s.round)).size < 2 || train.length < 20 || !test.length) return null;
  const x = (s: Step) => [1, s.before / 1000, (s.floodRains * s.before) / 1000, ...flags(s)];
  const beta = leastSquares(train.map(x), train.map((s) => s.now / 1000));
  const points = test.map((s) => ({ name: s.name, actual: s.now, predicted: Math.max(0, 1000 * dot(beta, x(s))) }));
  const actual = points.map((p) => p.actual);
  return { points, trained: train.length, r2: points.length > 2 ? rSquared(actual, points.map((p) => p.predicted)) : null,
    error: meanError(actual, points.map((p) => p.predicted)), naiveError: meanError(actual, test.map((s) => s.before)) };
}

export const GROWTH = 0.05;
/** Logistic regression: does a site grow by more than 5% in a round? Learns from the earlier rounds, tested on the last ones. */
export function classifyGrowth(rows: PanelRow[]) {
  const all = steps(rows), rounds = [...new Set(all.map((s) => s.round))].sort((a, b) => a - b);
  if (rounds.length < 5) return null;
  const testRounds = rounds.slice(-Math.max(2, Math.round(rounds.length * 0.35)));
  const train = all.filter((s) => s.round < testRounds[0]!), test = all.filter((s) => s.round >= testRounds[0]!);
  const x = (s: Step) => [1, Math.log(Math.max(1, s.before)) - 7.5, s.floodRains, ...flags(s)], y = (s: Step) => +(s.now / s.before > 1 + GROWTH);
  const positives = train.reduce((n, s) => n + y(s), 0);
  if (train.length < 30 || positives < 5 || train.length - positives < 5) return null;
  // Newton steps (IRLS), with a ridge so that a perfect predictor does not grow without limit.
  const X = train.map(x);
  let beta = new Array<number>(X[0]!.length).fill(0);
  for (let i = 0; i < 25; i++) {
    const eta = X.map((r) => dot(r, beta)), p = eta.map((e) => 1 / (1 + Math.exp(-e))), w = p.map((v) => Math.max(v * (1 - v), 1e-6));
    beta = leastSquares(X, eta.map((e, k) => e + (y(train[k]!) - p[k]!) / w[k]!), w, 0.5);
  }
  const m = { hit: 0, missed: 0, falseAlarm: 0, correctNo: 0 };
  for (const s of test) {
    const said = dot(x(s), beta) > 0;
    if (y(s)) said ? m.hit++ : m.missed++; else said ? m.falseAlarm++ : m.correctNo++;
  }
  const n = test.length, grew = m.hit + m.missed;
  return { ...m, n, trained: train.length, from: testRounds[0]!, to: testRounds.at(-1)!, accuracy: (m.hit + m.correctNo) / n, baseline: Math.max(grew, n - grew) / n };
}

/** Total by round. A gap inside a site's history is filled on a straight line; a site not yet reassessed keeps its last figure. */
export function totals(rows: PanelRow[]): { round: number; total: number }[] {
  const rounds = [...new Set(rows.map((r) => r.round))].sort((a, b) => a - b), sum = new Map(rounds.map((r) => [r, 0]));
  const sites = Map.groupBy(rows.filter((r) => !r.flagged), (r) => r.code);
  for (const list of sites.values()) {
    const known = [...list].sort((a, b) => a.round - b.round);
    for (const r of rounds) {
      const before = known.findLast((k) => k.round <= r), after = known.find((k) => k.round >= r);
      if (!before) continue;
      const v = !after || after.round === before.round ? before.individuals
        : before.individuals + ((after.individuals - before.individuals) * (r - before.round)) / (after.round - before.round);
      sum.set(r, sum.get(r)! + v);
    }
  }
  return rounds.map((round) => ({ round, total: Math.round(sum.get(round)!) }));
}

/** Holt's linear trend. Alpha and beta are those with the smallest one-step error on the series. */
export function holt(y: number[], ahead: number) {
  let best = { sse: Infinity, level: 0, slope: 0, alpha: 0, beta: 0 };
  for (let alpha = 0.1; alpha < 1; alpha += 0.1) for (let beta = 0; beta < 1; beta += 0.1) {
    let level = y[0]!, slope = (y[2]! - y[0]!) / 2, sse = 0;
    for (const v of y.slice(1)) {
      const e = v - (level + slope); sse += e * e;
      level += slope + alpha * e; slope += alpha * beta * e;
    }
    if (sse < best.sse) best = { sse, level, slope, alpha, beta };
  }
  const { level, slope, alpha, beta } = best, sd = Math.sqrt(best.sse / Math.max(1, y.length - 3));
  let spread = 1;
  return Array.from({ length: ahead }, (_, i) => {
    if (i > 0) spread += (alpha * (1 + i * beta)) ** 2;
    const value = Math.max(0, level + slope * (i + 1)), half = 1.2816 * sd * Math.sqrt(spread); // 80% range
    return { value, low: Math.max(0, value - half), high: value + half };
  });
}

export function forecast(rows: PanelRow[], ahead = 3) {
  const history = totals(rows), y = history.map((h) => h.total);
  if (y.length < 8 || y.some((v) => v <= 0)) return null;
  // Check: forecast each of the last 4 rounds using only the rounds before it.
  const tests = [4, 3, 2, 1].map((k) => y.length - k), pct = (guess: number, i: number) => Math.abs(guess - y[i]!) / y[i]!;
  return { history, next: holt(y, ahead).map((f, i) => ({ round: history.at(-1)!.round + i + 1, ...f })),
    error: mean(tests.map((i) => pct(holt(y.slice(0, i), 1)[0]!.value, i))), naiveError: mean(tests.map((i) => pct(y[i - 1]!, i))) };
}
