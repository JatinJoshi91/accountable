import { ArrowDown, ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Activity } from "../../api/types";
import { Panel, PanelHeader } from "../../components/ui/Panel";
import { Tag } from "../../components/ui/Tag";
import { notify } from "../../components/ui/Toaster";
import { formatMonth, formatWhen, parseDate } from "../../lib/dates";
import { usd, usdShort } from "../../lib/money";
import { stageInfo } from "../../lib/stages";
import { useMarkDone } from "../activities/api";
import { ActivityLinks, typeLabel } from "../activities/Timeline";
import type { Dashboard, FunnelStage } from "./api";

function FollowUpRow({ activity }: { activity: Activity }) {
  const markDone = useMarkDone();
  const [done, setDone] = useState(activity.follow_up_done);
  useEffect(() => setDone(activity.follow_up_done), [activity.follow_up_done]);
  const date = parseDate(activity.follow_up_date!);
  return (
    <li className="grid grid-cols-[52px_1fr_18px] items-center gap-3 py-[9px]" data-testid="follow-up">
      <div
        className={`num rounded-[10px] py-1.5 text-center ${activity.overdue ? "bg-raspberry text-white" : "bg-tint"}`}
        aria-label={activity.overdue ? "Overdue" : undefined}
      >
        <div className="text-[17px] leading-tight font-semibold">{date.getDate()}</div>
        <div className={`text-[10px] uppercase ${activity.overdue ? "text-white" : "text-muted"}`}>
          {date.toLocaleString("en-US", { month: "short" })}
        </div>
      </div>
      <div className="min-w-0">
        <div className={`truncate font-medium ${done ? "text-muted line-through" : ""}`}>{activity.description}</div>
        <div className="truncate text-[12px] text-muted [&_a]:font-normal [&_a]:text-muted [&_a:hover]:text-ink">
          <ActivityLinks activity={activity} />
        </div>
      </div>
      <label className="flex cursor-pointer items-center">
        <input
          type="checkbox"
          aria-label={`Done: ${activity.description}`}
          className="h-4 w-4 accent-[var(--sea-green-text)]"
          checked={done}
          onChange={async (e) => {
            const next = e.target.checked;
            setDone(next);
            try {
              await markDone.mutateAsync({ id: activity.id, done: next });
              notify.success(next ? "Follow-up marked done" : "Follow-up reopened");
            } catch (err) {
              setDone(!next);
              notify.error(err instanceof Error ? err.message : "Couldn't save that");
            }
          }}
        />
      </label>
    </li>
  );
}

/** Overdue first (oldest first), then the next 7 days (soonest first) (UI-DSH-2). */
export function FollowUpsPanel({ followUps }: { followUps: Dashboard["follow_ups"] }) {
  return (
    // The list scrolls inside the panel, so the chart beside it sets the row's height.
    <div className="relative min-h-[300px]">
      <Panel className="absolute inset-0 flex flex-col px-6 py-5">
        <PanelHeader title="Follow-ups" aside="Overdue and next 7 days" />
        <div className="-mt-1 mb-2 flex gap-2">
          <Tag tone={followUps.overdue_count ? "alert" : "plain"}>{followUps.overdue_count} overdue</Tag>
          <Tag>{followUps.upcoming_count} due this week</Tag>
        </div>
        {followUps.items.length === 0 ? (
          <p className="py-8 text-center font-serif text-[19px] text-muted">Nothing due. Follow-ups you set will show here.</p>
        ) : (
          <ul className="-mr-2 min-h-0 flex-1 divide-y divide-hairline overflow-y-auto pr-2" aria-label="Follow-ups">
            {followUps.items.map((a) => (
              <FollowUpRow key={a.id} activity={a} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function Tile({ color, light, label, value, sub, testId }: { color: string; light?: boolean; label: string; value: string; sub: React.ReactNode; testId: string }) {
  return (
    <div className={`rounded-xl px-[22px] py-[18px] shadow-panel ${light ? "text-white" : "text-ink"}`} style={{ background: color }} data-testid={testId}>
      <div className="text-[13px] font-semibold opacity-85">{label}</div>
      <div className="num mt-1.5 mb-0.5 text-[28px] font-semibold tracking-tight" data-testid={`${testId}-value`}>
        {value}
      </div>
      <div className="flex items-center gap-1 text-[12px] font-medium opacity-85">{sub}</div>
    </div>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Four figures in the funnel's stage colors (UI-DSH-3). */
export function FigureTiles({ d }: { d: Dashboard }) {
  const lastMonth = formatMonth(d.months[d.months.length - 2].month, "long").split(" ")[0];
  const change = d.won_change_pct;
  return (
    <section className="grid grid-cols-4 gap-5" aria-label="Figures">
      <Tile
        testId="tile-won-month"
        color="var(--stage-new)"
        label="Won this month"
        value={usd(d.won_this_month_cents)}
        sub={
          change === null ? (
            `Nothing won in ${lastMonth}`
          ) : (
            <>
              <span className="inline-flex items-center font-bold">
                {change >= 0 ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                {Math.abs(change).toFixed(1)}%
              </span>{" "}
              on {lastMonth}
            </>
          )
        }
      />
      <Tile
        testId="tile-won-12m"
        color="var(--stage-qualified)"
        label="Won, last 12 months"
        value={usd(d.won_12m_cents)}
        sub={`${plural(d.won_12m_count, "deal", "deals")} won`}
      />
      <Tile
        testId="tile-win-rate"
        color="var(--stage-proposal)"
        label="Win rate, 12 months"
        value={d.win_rate === null ? "No deals closed" : `${Math.round(d.win_rate * 100)}%`}
        sub={`${d.won_12m_count} won, ${d.lost_12m_count} lost`}
      />
      <Tile
        testId="tile-expected"
        color="var(--stage-negotiation)"
        light
        label="Expected revenue"
        value={usd(d.open.expected_cents)}
        sub={`of ${usd(d.open.value_cents)} open`}
      />
    </section>
  );
}

/** The value reaching each stage, from New to Won (UI-DSH-4, C11). */
export function FunnelPanel({ d }: { d: Dashboard }) {
  const top = Math.max(1, ...d.funnel.map((f) => f.value_cents));
  return (
    <Panel className="min-w-0 px-6 py-5">
      <PanelHeader title="Sales funnel" aside="Value reaching each stage, 12 months" />
      <div className="flex flex-col gap-3.5" data-testid="funnel">
        {d.funnel.map((f: FunnelStage) => {
          const s = stageInfo(f.stage);
          return (
            <div key={f.stage} className="grid grid-cols-[92px_1fr] items-center gap-3" data-testid={`funnel-${f.stage}`}>
              <div className="text-[13px] font-semibold">
                {s.label}
                <small className="num block text-[11px] font-normal text-muted">{plural(f.count, "deal", "deals")}</small>
              </div>
              <div className="min-w-0">
                <div className="relative h-[34px]">
                  <div
                    className="num absolute inset-y-0 left-0 flex min-w-fit items-center rounded-lg px-2.5 text-[12px] font-semibold"
                    style={{ width: `${(f.value_cents / top) * 100}%`, background: s.color, color: s.onColor }}
                  >
                    {usdShort(f.value_cents)}
                  </div>
                </div>
                {f.open_value_cents !== null && (
                  <div className="num mt-1 text-[11px] text-muted">
                    Open now {usdShort(f.open_value_cents)} · expected {usdShort(f.open_expected_cents ?? 0)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-[18px] flex justify-between text-[12px] text-muted">
        <div>
          Open value<b className="num block text-sm text-ink">{usd(d.open.value_cents)}</b>
        </div>
        <div>
          Expected<b className="num block text-sm text-ink">{usd(d.open.expected_cents)}</b>
        </div>
        <div>
          Won<b className="num block text-sm text-ink">{usd(d.won_12m_cents)}</b>
        </div>
      </div>
    </Panel>
  );
}

/** One link per entry, as in the mockup: the deal for a stage change, otherwise the contact. */
function recentHide(a: Activity): "contact" | "deal" | undefined {
  if (!a.contact_id || !a.deal_id) return undefined;
  return a.type === "stage_change" ? "contact" : "deal";
}

/** Newest activities, with a dot per entry in the new stage's color for stage changes (UI-DSH-6). */
export function RecentActivityPanel({ items }: { items: Activity[] }) {
  return (
    <Panel className="min-w-0 px-6 py-5">
      <PanelHeader title="Recent activity" aside={<Link to="/activities">View all</Link>} />
      {items.length === 0 ? (
        <p className="py-8 text-center font-serif text-[19px] text-muted">No activity yet.</p>
      ) : (
        <ol className="relative pl-[22px] before:absolute before:top-1.5 before:bottom-1.5 before:left-1.5 before:w-0.5 before:rounded before:bg-hairline" aria-label="Recent activity">
          {items.map((a) => {
            const color = a.type === "stage_change" && a.to_stage ? stageInfo(a.to_stage).color : "var(--sea-mist)";
            return (
              <li key={a.id} className="relative pb-3.5" data-testid="recent-activity">
                <span
                  className="absolute top-1 -left-[21px] h-3 w-3 rounded-full bg-panel"
                  style={{ boxShadow: `inset 0 0 0 2.5px ${color}` }}
                  aria-hidden
                />
                <div className="text-[13px] font-medium">{a.description}</div>
                <div className="text-[12px] text-muted">
                  <ActivityLinks activity={a} hide={recentHide(a)} /> · {typeLabel(a.type)} · {formatWhen(a.occurred_at)}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}
