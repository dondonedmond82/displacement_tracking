/** Pure calculations behind the charts, kept apart from drawing so that they can be tested. */
export function quantile(sorted: number[], p: number): number {
  const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (i - lo);
}

/** Tukey box plot: whiskers stop at the last value within 1.5 IQR; anything beyond is an outlier. */
export function boxStats(values: number[]) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const q1 = quantile(s, 0.25), median = quantile(s, 0.5), q3 = quantile(s, 0.75), reach = 1.5 * (q3 - q1);
  const inside = s.filter((v) => v >= q1 - reach && v <= q3 + reach);
  return { low: inside[0]!, q1, median, q3, high: inside.at(-1)!, outliers: s.filter((v) => v < q1 - reach || v > q3 + reach) };
}

/** Equal bins on round limits (1, 2 or 5 × 10ⁿ). Each bin includes its lower limit. */
export function histogram(values: number[], target = 10) {
  if (!values.length) return [];
  const max = Math.max(...values), min = Math.min(...values);
  const rough = Math.max(1, (max - min) / target), mag = 10 ** Math.floor(Math.log10(rough));
  const width = [1, 2, 5, 10].map((m) => m * mag).find((w) => w >= rough)!;
  const start = Math.floor(min / width) * width;
  const bins = Array.from({ length: Math.floor((max - start) / width) + 1 }, (_, i) => ({ from: start + i * width, to: start + (i + 1) * width, count: 0 }));
  for (const v of values) bins[Math.floor((v - start) / width)]!.count++;
  return bins;
}

/** Sums a value by key. */
export function sumBy<T>(rows: T[], key: (r: T) => string, value: (r: T) => number): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + value(r));
  return m;
}
