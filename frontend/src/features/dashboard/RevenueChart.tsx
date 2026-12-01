import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMonth } from "../../lib/dates";
import { usd, usdShort } from "../../lib/money";
import type { MonthFigures } from "./api";

type Point = { month: string; label: string; won: number };

function Dot(props: { cx?: number; cy?: number; index?: number; points: number; payload?: Point }) {
  const { cx = 0, cy = 0, index = 0, points } = props;
  const value = props.payload?.won ?? 0;
  const last = index === points - 1;
  if (!last) return <circle cx={cx} cy={cy} r={3} fill="#fff" stroke="var(--sea-green)" strokeWidth={2} />;
  // The current month, labelled.
  const text = usdShort(value);
  const w = text.length * 7.2 + 18;
  return (
    <g>
      <circle cx={cx} cy={cy} r={5} fill="var(--sea-green)" stroke="var(--sea-green)" strokeWidth={2} />
      <rect x={cx - w} y={cy - 36} width={w} height={24} rx={6} fill="var(--ink)" />
      <text x={cx - w / 2} y={cy - 20} textAnchor="middle" fill="#fff" fontFamily="var(--mono)" fontSize={11} fontWeight={600}>
        {text}
      </text>
    </g>
  );
}

function TooltipBox({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg bg-ink px-3 py-2 text-[12px] text-white shadow-lift">
      <div className="font-semibold">{formatMonth(p.month, "long")}</div>
      <div className="num">{usd(p.won)} won</div>
    </div>
  );
}

/** Revenue won by month over the rolling 12 months (UI-DSH-1). */
export function RevenueChart({ months }: { months: MonthFigures[] }) {
  const data: Point[] = months.map((m) => ({ month: m.month, label: formatMonth(m.month), won: m.won_cents }));
  return (
    <div className="h-[480px] w-full" data-testid="revenue-chart" role="img" aria-label="Line chart of revenue won by month">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 44, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#06D6A0" stopOpacity={0.22} />
              <stop offset="1" stopColor="#06D6A0" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--hairline)" strokeDasharray="3 4" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: "var(--hairline)" }}
            tick={{ fontFamily: "var(--mono)", fontSize: 11, fill: "var(--muted)" }}
            dy={6}
          />
          <YAxis
            tickFormatter={(v: number) => usdShort(v)}
            tickLine={false}
            axisLine={false}
            width={72}
            tick={{ fontFamily: "var(--mono)", fontSize: 11, fill: "var(--muted)" }}
            tickCount={5}
          />
          <Tooltip content={<TooltipBox />} cursor={{ stroke: "var(--sea-mist)" }} />
          <Area
            type="linear"
            dataKey="won"
            stroke="var(--sea-green)"
            strokeWidth={2.5}
            fill="url(#revenue-fill)"
            dot={(p) => <Dot key={p.index} {...p} points={data.length} />}
            activeDot={{ r: 5, fill: "var(--sea-green)", stroke: "#fff", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
