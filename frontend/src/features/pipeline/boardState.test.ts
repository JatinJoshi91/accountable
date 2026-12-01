import type { Deal } from "../../api/types";
import { expectedCents } from "../../lib/money";
import { STAGES, type Stage } from "../../lib/stages";
import examples from "./board-examples.json";
import { columnFigures, dropIndex, isVisible, moveCard, NO_FILTERS, openTotals, type Board } from "./boardState";

const today = examples.today;

function deal(id: number, name: string, stage: Stage, value_cents: number, probability: number, close_date: string): Deal {
  return {
    id, name, stage, value_cents, probability, close_date,
    organization_id: 1, organization_name: "Org", former_organization_name: null,
    contact_id: null, contact_name: null, position: 0,
    expected_cents: expectedCents(value_cents, probability),
    late: !["won", "lost"].includes(stage) && close_date < today,
    created_at: "", updated_at: "",
  };
}

/** The board the server builds from the shared deals: each new deal goes to the top of its column. */
function exampleBoard(): Board {
  const deals = examples.deals.map((d, i) => deal(i + 1, d.name, d.stage as Stage, d.value_cents, d.probability, d.close_date));
  const columns = STAGES.map((s) => {
    const inColumn = deals.filter((d) => d.stage === s.key).reverse();
    return { stage: s.key, label: s.label, probability: s.probability, ...columnFigures(inColumn), deals: inColumn };
  });
  return { columns, totals: openTotals(columns, today) };
}

const idOf = (name: string) => examples.deals.findIndex((d) => d.name === name) + 1;

describe.each(examples.examples)("shared example: $move.deal to $move.stage", (example) => {
  test("columns, card and totals match the server", () => {
    const board = moveCard(exampleBoard(), idOf(example.move.deal), example.move.stage as Stage, example.move.index, today);
    for (const [stage, expected] of Object.entries(example.columns)) {
      const col = board.columns.find((c) => c.stage === stage)!;
      expect(col.deals.map((d) => d.name)).toEqual(expected.names);
      expect({ count: col.count, value_cents: col.value_cents, expected_cents: col.expected_cents }).toEqual({
        count: expected.count, value_cents: expected.value_cents, expected_cents: expected.expected_cents,
      });
      expect(col.deals.map((d) => d.position)).toEqual(col.deals.map((_, i) => i));
    }
    const moved = board.columns.flatMap((c) => c.deals).find((d) => d.name === example.move.deal)!;
    expect({ probability: moved.probability, close_date: moved.close_date, late: moved.late }).toEqual(example.deal);
    expect(board.totals).toEqual(example.totals);
  });
});

test("rollback: the original board is untouched", () => {
  const before = exampleBoard();
  const copy = JSON.parse(JSON.stringify(before));
  moveCard(before, idOf("B"), "won", 0, today);
  expect(before).toEqual(copy);
});

test("moving within a column keeps probability and adds nothing", () => {
  const board = exampleBoard();
  board.columns[0].deals[0] = { ...board.columns[0].deals[0], probability: 42 };
  const moved = moveCard(board, board.columns[0].deals[0].id, "new", 1, today);
  expect(moved.columns[0].deals[1].probability).toBe(42);
});

test("an index past the end lands at the end", () => {
  const board = moveCard(exampleBoard(), idOf("A"), "proposal", 99, today);
  expect(board.columns.find((c) => c.stage === "proposal")!.deals.map((d) => d.name)).toEqual(["C", "A"]);
});

describe("filters", () => {
  const d = (close: string, stage: Stage = "new") => deal(1, "X", stage, 100, 10, close);
  test("late only", () => {
    expect(isVisible(d("2026-11-29"), { lateOnly: true, close: "any" }, today)).toBe(true);
    expect(isVisible(d("2026-11-30"), { lateOnly: true, close: "any" }, today)).toBe(false);
    expect(isVisible(d("2026-01-01", "won"), { lateOnly: true, close: "any" }, today)).toBe(false);
  });
  test("close date ranges", () => {
    expect(isVisible(d("2026-11-01"), { lateOnly: false, close: "this_month" }, today)).toBe(true);
    expect(isVisible(d("2026-12-01"), { lateOnly: false, close: "this_month" }, today)).toBe(false);
    expect(isVisible(d("2026-12-31"), { lateOnly: false, close: "next_month" }, today)).toBe(true);
    expect(isVisible(d("2027-01-01"), { lateOnly: false, close: "next_month" }, today)).toBe(false);
    expect(isVisible(d("2027-02-28"), { lateOnly: false, close: "next_90" }, today)).toBe(true);
    expect(isVisible(d("2027-03-01"), { lateOnly: false, close: "next_90" }, today)).toBe(false);
    expect(isVisible(d("2026-11-29"), { lateOnly: false, close: "next_90" }, today)).toBe(false);
    expect(isVisible(d("2020-01-01"), NO_FILTERS, today)).toBe(true);
  });
  test("next month across the year", () => {
    expect(isVisible(d("2027-01-15"), { lateOnly: false, close: "next_month" }, "2026-12-31")).toBe(true);
  });
});

describe("where a filtered drop lands (D3)", () => {
  // Whole column top to bottom: 1, 2, 3, 4, 5. Visible: 2 and 4. Card 9 comes from elsewhere.
  const column = [1, 2, 3, 4, 5].map((id) => deal(id, String(id), "new", 100, 10, "2027-01-01"));
  test("just before the visible card below the drop point", () => {
    expect(dropIndex(column, 9, [2, 9, 4])).toBe(3); // before 4: 1, 2, 3, [9], 4, 5
    expect(dropIndex(column, 9, [9, 2, 4])).toBe(1); // before 2: 1, [9], 2, ...
  });
  test("just after the last visible card when dropped at the end", () => {
    expect(dropIndex(column, 9, [2, 4, 9])).toBe(4); // 1, 2, 3, 4, [9], 5
  });
  test("to the top of a column with no visible cards", () => {
    expect(dropIndex(column, 9, [9])).toBe(0);
    expect(dropIndex([], 9, [9])).toBe(0);
  });
  test("moving within the column", () => {
    // Card 2 dropped after 4 (visible 4, 2): lands after 4 in 1, 3, 4, 5.
    expect(dropIndex(column, 2, [4, 2])).toBe(3);
    // With no filter, the visible order is the whole column.
    expect(dropIndex(column, 5, [1, 5, 2, 3, 4])).toBe(1);
  });
});
