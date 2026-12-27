export interface SiteProps {
  code: string; name: string; type: string; town: string; admin1: string; assessed_on: string; households: number;
  individuals: number; cause: string; priority_need: string; submission_id: string; source_file: string; source_row: number;
}
/** People by round, prefecture, cause and site type: enough to draw every chart over time. */
export interface Breakdown { round: number; admin1: string; cause: string; type: string; individuals: number }

export const fmt = new Intl.NumberFormat("en-GB");
export const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase().replaceAll("_", " ");
/** Survey text is always inserted as text, never as HTML. */
export function el(tag: string, text = "", ...children: Node[]) {
  const e = document.createElement(tag); e.textContent = text; e.append(...children); return e;
}
