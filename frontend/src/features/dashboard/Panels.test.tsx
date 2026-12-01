import { screen } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { mockFetch, renderWithProviders } from "../../test/render";
import type { Dashboard } from "./api";
import { FigureTiles, FollowUpsPanel, FunnelPanel, RecentActivityPanel } from "./Panels";

afterEach(() => vi.unstubAllGlobals());

const months = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, "0")}`,
  won_cents: 0,
  won_count: 0,
  lost_count: 0,
}));

const empty: Dashboard = {
  today: "2026-12-15",
  period_start: "2026-01-01",
  months,
  won_this_month_cents: 0,
  won_last_month_cents: 0,
  won_change_pct: null,
  won_this_month_count: 0,
  lost_this_month_count: 0,
  won_12m_cents: 0,
  won_12m_count: 0,
  lost_12m_count: 0,
  win_rate: null,
  open: { count: 0, value_cents: 0, expected_cents: 0, late: 0 },
  funnel: (["new", "qualified", "proposal", "negotiation", "won"] as const).map((stage) => ({
    stage,
    label: stage,
    count: 0,
    value_cents: 0,
    open_value_cents: stage === "won" ? null : 0,
    open_expected_cents: stage === "won" ? null : 0,
  })),
  follow_ups: { overdue_count: 0, upcoming_count: 0, items: [] },
  recent_activity: [],
};

test("empty follow-ups and activity say so", () => {
  mockFetch();
  renderWithProviders(
    <>
      <FollowUpsPanel followUps={empty.follow_ups} />
      <RecentActivityPanel items={[]} />
    </>,
  );
  expect(screen.getByText("Nothing due. Follow-ups you set will show here.")).toBeInTheDocument();
  expect(screen.getByText("0 overdue")).toBeInTheDocument();
  expect(screen.getByText("No activity yet.")).toBeInTheDocument();
});

test("figures with nothing won or closed", () => {
  mockFetch();
  renderWithProviders(<FigureTiles d={empty} />);
  expect(screen.getByTestId("tile-won-month")).toHaveTextContent("US$0");
  expect(screen.getByTestId("tile-won-month")).toHaveTextContent("Nothing won in November");
  expect(screen.getByTestId("tile-win-rate")).toHaveTextContent("No deals closed");
  expect(screen.getByTestId("tile-won-12m")).toHaveTextContent("0 deals won");
});

test("figures with data", () => {
  mockFetch();
  renderWithProviders(
    <FigureTiles
      d={{ ...empty, won_this_month_cents: 12_460_000, won_change_pct: -5.3, win_rate: 0.7547, won_12m_count: 1, lost_12m_count: 2, open: { count: 2, value_cents: 100_880_000, expected_cents: 43_677_500, late: 0 } }}
    />,
  );
  expect(screen.getByTestId("tile-won-month")).toHaveTextContent("US$124,600");
  expect(screen.getByTestId("tile-won-month")).toHaveTextContent("5.3% on November");
  expect(screen.getByTestId("tile-win-rate")).toHaveTextContent("75%");
  expect(screen.getByTestId("tile-won-12m")).toHaveTextContent("1 deal won");
  expect(screen.getByTestId("tile-expected")).toHaveTextContent("US$436,775");
  expect(screen.getByTestId("tile-expected")).toHaveTextContent("of US$1,008,800 open");
});

test("an empty funnel draws without dividing by zero", () => {
  mockFetch();
  renderWithProviders(<FunnelPanel d={empty} />);
  expect(screen.getAllByText("US$0").length).toBeGreaterThan(0);
  expect(screen.getByTestId("funnel")).not.toHaveTextContent("NaN");
});
