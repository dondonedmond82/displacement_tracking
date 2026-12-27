export interface SiteProps {
  code: string; name: string; type: string; town: string; admin1: string; round: number; assessed_on: string; households: number;
  individuals: number; cause: string; priority_need: string; submission_id: string; source_file: string; source_row: number;
}
/** People by round, prefecture, cause and site type: enough to draw every chart over time. */
export interface Breakdown { round: number; admin1: string; cause: string; type: string; individuals: number }

/** Survey text is always inserted as text, never as HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", ...children: Node[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); e.textContent = text; e.append(...children); return e;
}
export const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
