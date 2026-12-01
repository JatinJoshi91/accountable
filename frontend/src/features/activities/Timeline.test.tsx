import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import type { Activity } from "../../api/types";
import { mockFetch, renderWithProviders } from "../../test/render";
import { Timeline } from "./Timeline";

afterEach(() => vi.unstubAllGlobals());

const base: Activity = {
  id: 1,
  type: "call",
  description: "Walked through pricing tiers",
  occurred_at: "2026-11-28T11:30:00",
  follow_up_date: null,
  follow_up_done: false,
  from_stage: null,
  to_stage: null,
  contact_id: 4,
  contact_name: "Sofia Rossi",
  deal_id: 9,
  deal_name: "Enterprise licence",
  deal_stage: "proposal",
  overdue: false,
  upcoming: false,
  created_at: "2026-11-28T11:30:00",
  updated_at: "2026-11-28T11:30:00",
};

function show(items: Activity[], hide?: "contact" | "deal") {
  mockFetch((_url, init) => (init?.method === "PATCH" ? { body: { ...items[0], follow_up_done: true } } : undefined));
  renderWithProviders(<Timeline items={items} total={items.length} loading={false} onShowMore={() => {}} hide={hide} emptyText="Nothing" />);
}

test("an entry shows its type, links and time", () => {
  show([base]);
  const entry = screen.getByTestId("timeline-entry");
  expect(entry).toHaveTextContent("Walked through pricing tiers");
  expect(within(entry).getByRole("link", { name: "Sofia Rossi" })).toHaveAttribute("href", "/contacts/4");
  expect(within(entry).getByRole("link", { name: "Enterprise licence" })).toHaveAttribute("href", "/deals/9");
  expect(entry).toHaveTextContent("Call");
});

test("the record being viewed isn't linked again", () => {
  show([base], "deal");
  expect(screen.queryByRole("link", { name: "Enterprise licence" })).toBeNull();
  expect(screen.getByRole("link", { name: "Sofia Rossi" })).toBeInTheDocument();
});

test("a stage change shows both stages and can only be deleted", async () => {
  show([{ ...base, type: "stage_change", description: "Moved from Proposal to Negotiation", from_stage: "proposal", to_stage: "negotiation" }]);
  const entry = screen.getByTestId("timeline-entry");
  expect(entry).toHaveTextContent("Moved from Proposal to Negotiation");
  expect(entry).toHaveTextContent("Stage change");
  await userEvent.setup().click(screen.getByRole("button", { name: "Actions for stage change" }));
  expect(screen.queryByRole("menuitem", { name: "Edit" })).toBeNull();
  expect(screen.getByRole("menuitem", { name: "Delete" })).toBeInTheDocument();
});

test("an overdue follow-up is marked, and Mark done saves", async () => {
  show([{ ...base, follow_up_date: "2026-11-21", overdue: true }]);
  expect(screen.getByText(/Overdue/)).toHaveClass("bg-raspberry");
  await userEvent.setup().click(screen.getByRole("checkbox", { name: "Mark done" }));
  await waitFor(() =>
    expect(vi.mocked(fetch)).toHaveBeenCalledWith(
      "/api/activities/1",
      expect.objectContaining({ method: "PATCH", body: JSON.stringify({ follow_up_done: true }) }),
    ),
  );
});

test("orphaned activities say so", () => {
  show([{ ...base, contact_id: null, contact_name: null, deal_id: null, deal_name: null }]);
  expect(screen.getByTestId("timeline-entry")).toHaveTextContent("No longer linked");
});

test("show more appears while there are more", () => {
  mockFetch();
  renderWithProviders(<Timeline items={[base]} total={30} loading={false} onShowMore={() => {}} emptyText="Nothing" />);
  expect(screen.getByRole("button", { name: "Show more" })).toBeInTheDocument();
});
