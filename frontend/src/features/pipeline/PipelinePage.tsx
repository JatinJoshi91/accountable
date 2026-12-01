import { Filter } from "lucide-react";
import { useSearchParams } from "react-router";
import { PageHeader } from "../../components/layout/PageHeader";
import { usd } from "../../lib/money";
import { usePipeline } from "./api";
import { Board } from "./Board";
import { CLOSE_LABELS, type CloseFilter, type Filters } from "./boardState";

function Figure({ label, value, alert }: { label: string; value: string | number; alert?: boolean }) {
  return (
    <div>
      <div className="text-[12px] text-muted">{label}</div>
      <div className={`num text-xl font-semibold tracking-tight ${alert ? "text-raspberry-text" : ""}`} data-testid={`figure-${label}`}>
        {value}
      </div>
    </div>
  );
}

const chip = "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold shadow-panel";

export function PipelinePage() {
  const { data: board } = usePipeline();
  const [params, setParams] = useSearchParams();
  const close = (params.get("close") as CloseFilter) || "any";
  const filters: Filters = { lateOnly: params.get("late") === "1", close: close in CLOSE_LABELS ? close : "any" };
  const setParam = (key: string, value: string | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });

  const totals = board?.totals;
  return (
    <>
      <PageHeader
        title="Pipeline"
        actions={
          <>
            <button
              type="button"
              aria-pressed={filters.lateOnly}
              onClick={() => setParam("late", filters.lateOnly ? null : "1")}
              className={`${chip} ${filters.lateOnly ? "bg-raspberry text-white" : "bg-panel text-ink"}`}
            >
              <Filter size={13} />
              Late only
            </button>
            <label className={`${chip} cursor-pointer bg-panel text-ink focus-within:ring-2 focus-within:ring-cerulean`}>
              Close date:
              <select
                aria-label="Close date"
                value={filters.close}
                onChange={(e) => setParam("close", e.target.value === "any" ? null : e.target.value)}
                className="cursor-pointer appearance-none bg-transparent font-semibold outline-none [field-sizing:content]"
              >
                {(Object.keys(CLOSE_LABELS) as CloseFilter[]).map((k) => (
                  <option key={k} value={k}>
                    {CLOSE_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
          </>
        }
      >
        {totals && (
          <div className="flex items-center gap-9">
            <Figure label="Open deals" value={totals.count} />
            <Figure label="Open value" value={usd(totals.value_cents)} />
            <Figure label="Expected revenue" value={usd(totals.expected_cents)} />
            <Figure label="Late" value={totals.late} alert />
          </div>
        )}
      </PageHeader>
      {board && <Board board={board} filters={filters} />}
    </>
  );
}
