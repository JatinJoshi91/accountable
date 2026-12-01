import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMonth } from "../../lib/dates";
import type { MonthFigures } from "./api";

function TooltipBox({ active, payload }: { active?: boolean; payload?: { payload: { month: string; won: number; lost: number } }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg bg-ink px-3 py-2 text-[12px] text-white shadow-lift">
      <div className="font-semibold">{formatMonth(p.month, "long")}</div>
      <div className="num">
        {p.won} won · {p.lost} lost
      </div>
    </div>
  );
}

/** Deals won and lost per month over the same 12 months (UI-DSH-5). */
export function WonLostChart({ months }: { months: MonthFigures[] }) {
  const data = months.map((m) => ({ month: m.month, label: formatMonth(m.month, "letter"), won: m.won_count, lost: m.lost_count }));
  return (
    <div className="h-[250px] w-full" data-testid="won-lost-chart" role="img" aria-label="Bar chart of deals won and lost by month">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }} barGap={2} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="var(--hairline)" strokeDasharray="3 4" />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--hairline)" }} tick={{ fontFamily: "var(--mono)", fontSize: 11, fill: "var(--muted)" }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontFamily: "var(--mono)", fontSize: 11, fill: "var(--muted)" }} />
          <Tooltip content={<TooltipBox />} cursor={{ fill: "var(--tint)" }} />
          <Bar dataKey="won" name="Won" fill="var(--sea-green)" radius={[4, 4, 0, 0]} maxBarSize={10} isAnimationActive={false} />
          <Bar dataKey="lost" name="Lost" fill="var(--lost)" radius={[4, 4, 0, 0]} maxBarSize={10} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
