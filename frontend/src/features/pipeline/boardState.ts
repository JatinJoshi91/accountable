/**
 * Pure board logic for the pipeline: moves, column figures and totals, filters and
 * where a dropped card lands. The optimistic board uses it, so it follows the same
 * rules as the server (tested against the shared examples in board-examples.json).
 */
import type { ColumnStats, Deal, OpenTotals } from "../../api/types";
import { isLate } from "../../lib/attention";
import { addDaysIso, parseDate, toIsoDate } from "../../lib/dates";
import { expectedCents } from "../../lib/money";
import { isClosed, STAGES, type Stage } from "../../lib/stages";

export type Column = ColumnStats & { deals: Deal[] };
export type Board = { columns: Column[]; totals: OpenTotals };

export function columnFigures(deals: Deal[]) {
  return {
    count: deals.length,
    value_cents: deals.reduce((sum, d) => sum + d.value_cents, 0),
    expected_cents: deals.reduce((sum, d) => sum + d.expected_cents, 0),
  };
}

export function openTotals(columns: Column[], today: string): OpenTotals {
  const open = columns.filter((c) => !isClosed(c.stage));
  const deals = open.flatMap((c) => c.deals);
  return { ...columnFigures(deals), late: deals.filter((d) => isLate(d, today)).length };
}

/** The deal as the server will leave it after moving to `stage` (business rule 1). */
export function withStage(deal: Deal, stage: Stage, today: string): Deal {
  if (stage === deal.stage) return deal;
  const probability = STAGES.find((s) => s.key === stage)!.probability;
  const close_date = isClosed(stage) ? today : deal.close_date;
  const next = { ...deal, stage, probability, close_date, expected_cents: expectedCents(deal.value_cents, probability) };
  return { ...next, late: isLate(next, today) };
}

/** Moves a deal to `index` in the `stage` column, then recounts every figure. */
export function moveCard(board: Board, dealId: number, stage: Stage, index: number, today: string): Board {
  const from = board.columns.find((c) => c.deals.some((d) => d.id === dealId));
  if (!from) return board;
  const deal = withStage(from.deals.find((d) => d.id === dealId)!, stage, today);
  const columns = board.columns.map((c) => {
    let deals = c.deals.filter((d) => d.id !== dealId);
    if (c.stage === stage) {
      const at = Math.max(0, Math.min(index, deals.length));
      deals = [...deals.slice(0, at), deal, ...deals.slice(at)];
    }
    if (deals === c.deals) return c;
    return { ...c, ...columnFigures(deals), deals: deals.map((d, i) => (d.position === i ? d : { ...d, position: i })) };
  });
  return { columns, totals: openTotals(columns, today) };
}

export type CloseFilter = "any" | "this_month" | "next_month" | "next_90";
export type Filters = { lateOnly: boolean; close: CloseFilter };
export const NO_FILTERS: Filters = { lateOnly: false, close: "any" };

export const CLOSE_LABELS: Record<CloseFilter, string> = {
  any: "any",
  this_month: "this month",
  next_month: "next month",
  next_90: "next 90 days",
};

/** Filters change which cards show, never the totals (UI-PIP-1). */
export function isVisible(deal: Deal, filters: Filters, today: string): boolean {
  if (filters.lateOnly && !isLate(deal, today)) return false;
  if (filters.close === "any") return true;
  const t = parseDate(today);
  if (filters.close === "this_month") return deal.close_date.slice(0, 7) === today.slice(0, 7);
  if (filters.close === "next_month") {
    const next = toIsoDate(new Date(t.getFullYear(), t.getMonth() + 1, 1));
    return deal.close_date.slice(0, 7) === next.slice(0, 7);
  }
  return deal.close_date >= today && deal.close_date <= addDaysIso(today, 90);
}

/**
 * Where a card dropped among the visible cards lands in the whole column (D3).
 * `visibleAfter` is the visible order of the target column once the card is placed in it.
 * It goes just before the visible card below it, or just after the last visible card when
 * dropped at the end. In a column with no other visible cards it goes to the top.
 */
export function dropIndex(column: Deal[], dealId: number, visibleAfter: number[]): number {
  const rest = column.filter((d) => d.id !== dealId).map((d) => d.id);
  const at = visibleAfter.indexOf(dealId);
  const below = visibleAfter.slice(at + 1).find((id) => id !== dealId);
  if (below !== undefined) return rest.indexOf(below);
  const above = [...visibleAfter.slice(0, at)].reverse().find((id) => id !== dealId);
  if (above !== undefined) return rest.indexOf(above) + 1;
  return 0;
}
