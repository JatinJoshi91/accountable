import { Panel } from "../../components/ui/Panel";
import { formatMonth } from "../../lib/dates";
import { useDashboard } from "./api";
import { FigureTiles, FollowUpsPanel, FunnelPanel, RecentActivityPanel } from "./Panels";
import { RevenueChart } from "./RevenueChart";
import { WonLostChart } from "./WonLostChart";

/** How sales are going at a glance. No greeting: the chart, the figures, then the detail. */
export function DashboardPage() {
  const { data: d } = useDashboard();
  if (!d) return <h1 className="sr-only">Dashboard</h1>;
  const first = d.months[0].month;
  const last = d.months[d.months.length - 1].month;
  return (
    <>
      <h1 className="sr-only">Dashboard</h1>
      <section className="grid gap-5" style={{ gridTemplateColumns: "1.85fr 1fr" }}>
        <Panel className="min-w-0 px-7 pt-[22px] pb-[18px]">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-[15px]">Revenue won by month</h2>
            <span className="text-xs text-muted">
              {formatMonth(first, "long").replace(/^(\w{3})\w*/, "$1")} to {formatMonth(last, "long").replace(/^(\w{3})\w*/, "$1")}
            </span>
          </div>
          <RevenueChart months={d.months} />
        </Panel>
        <FollowUpsPanel followUps={d.follow_ups} />
      </section>
      <FigureTiles d={d} />
      <section className="grid gap-5" style={{ gridTemplateColumns: "1.2fr 1fr 1fr" }}>
        <FunnelPanel d={d} />
        <Panel className="min-w-0 px-6 py-5">
          <div className="mb-3.5 flex items-baseline justify-between">
            <h2 className="text-[15px]">Won and lost</h2>
            <div className="flex gap-3.5 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2 w-2 rounded-full bg-sea-green" />
                Won
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2 w-2 rounded-full bg-lost" />
                Lost
              </span>
            </div>
          </div>
          <WonLostChart months={d.months} />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-[10px] bg-tint px-7 py-6">
              <div className="mb-4 text-xs text-muted">Won this month</div>
              <div className="num text-lg font-semibold" data-testid="won-this-month-count">
                {d.won_this_month_count}
              </div>
            </div>
            <div className="rounded-[10px] bg-tint px-7 py-6">
              <div className="mb-4 text-xs text-muted">Lost this month</div>
              <div className="num text-lg font-semibold" data-testid="lost-this-month-count">
                {d.lost_this_month_count}
              </div>
            </div>
          </div>
        </Panel>
        <RecentActivityPanel items={d.recent_activity} />
      </section>
    </>
  );
}
