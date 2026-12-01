import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { Activity, OpenTotals } from "../../api/types";
import type { Stage } from "../../lib/stages";

export type MonthFigures = { month: string; won_cents: number; won_count: number; lost_count: number };
export type FunnelStage = {
  stage: Stage;
  label: string;
  count: number;
  value_cents: number;
  open_value_cents: number | null;
  open_expected_cents: number | null;
};

export type Dashboard = {
  today: string;
  period_start: string;
  months: MonthFigures[];
  won_this_month_cents: number;
  won_last_month_cents: number;
  won_change_pct: number | null;
  won_this_month_count: number;
  lost_this_month_count: number;
  won_12m_cents: number;
  won_12m_count: number;
  lost_12m_count: number;
  win_rate: number | null;
  open: OpenTotals;
  funnel: FunnelStage[];
  follow_ups: { overdue_count: number; upcoming_count: number; items: Activity[] };
  recent_activity: Activity[];
};

/** Everything the dashboard shows, in one call; refetched after any change (UI-DSH-7). */
export function useDashboard() {
  return useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/dashboard") });
}
