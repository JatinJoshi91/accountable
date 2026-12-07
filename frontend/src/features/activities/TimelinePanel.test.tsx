import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import type { Activity } from "../../api/types";
import { mockFetch, renderWithProviders } from "../../test/render";
import { TimelinePanel } from "./TimelinePanel";

afterEach(() => vi.unstubAllGlobals());

const TOTAL = 130;

function entry(id: number): Activity {
  return {
    id,
    type: "note",
    description: `Entry ${id}`,
    occurred_at: "2026-11-28T11:30:00",
    follow_up_date: null,
    follow_up_done: false,
    from_stage: null,
    to_stage: null,
    contact_id: null,
    contact_name: null,
    deal_id: 9,
    deal_name: "Enterprise licence",
    deal_stage: "proposal",
    overdue: false,
    upcoming: false,
    created_at: "2026-11-28T11:30:00",
    updated_at: "2026-11-28T11:30:00",
  };
}

test("show more reads past 100 entries, 20 at a time (UI-REC-4)", async () => {
  // Like the API: pages of at most 100, newest (highest id) first.
  const fetch = mockFetch((url) => {
    const params = new URL(url, "http://x").searchParams;
    const page = Number(params.get("page") ?? 1);
    const size = Number(params.get("page_size") ?? 20);
    if (size > 100) return { status: 422, body: { detail: [] } };
    const ids = Array.from({ length: TOTAL }, (_, i) => TOTAL - i).slice((page - 1) * size, page * size);
    return { body: { items: ids.map(entry), total: TOTAL, page, page_size: size } };
  });
  renderWithProviders(<TimelinePanel kind="deals" id={9} hide="deal" />);
  const user = userEvent.setup();

  expect(await screen.findAllByTestId("timeline-entry")).toHaveLength(20);
  for (let shown = 40; shown <= 140; shown += 20) {
    await user.click(await screen.findByRole("button", { name: "Show more" }));
    await waitFor(() => expect(screen.getAllByTestId("timeline-entry")).toHaveLength(Math.min(shown, TOTAL)));
  }
  expect(screen.getByText("Entry 1")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  for (const [url] of fetch.mock.calls) expect(String(url)).toMatch(/^\/api\/deals\/9\/timeline\?page=\d+&page_size=20$/);
});
