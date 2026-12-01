import { useSearchParams } from "react-router";
import { PageHeader } from "../../components/layout/PageHeader";
import { Pagination } from "../../components/table/Pagination";
import { Panel } from "../../components/ui/Panel";
import { useActivities } from "./api";
import { Timeline } from "./Timeline";

/** Every activity, newest first. Reached from "View all" on the dashboard; it has no tab. */
export function ActivitiesPage() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const size = [25, 50, 100].includes(Number(params.get("size"))) ? Number(params.get("size")) : 25;
  const { data, isLoading } = useActivities(page, size);
  const set = (key: string, value: number | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === null) next.delete(key);
      else next.set(key, String(value));
      if (key === "size") next.delete("page");
      return next;
    });
  return (
    <>
      <PageHeader title="All activity" />
      <Panel className="overflow-hidden">
        <div className="px-6 py-2">
          <Timeline
            items={data?.items ?? []}
            total={data?.items.length ?? 0}
            loading={isLoading}
            onShowMore={() => {}}
            emptyText="No activity yet."
          />
        </div>
        {data && data.total > 0 && (
          <Pagination
            page={page}
            pageSize={size}
            total={data.total}
            onPage={(p) => set("page", p > 1 ? p : null)}
            onPageSize={(s) => set("size", s === 25 ? null : s)}
          />
        )}
      </Panel>
    </>
  );
}
