import { createColumnHelper } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { Deal } from "../../api/types";
import { DeleteDialog } from "../../components/DeleteDialog";
import { PageHeader } from "../../components/layout/PageHeader";
import { DataTable, type Features } from "../../components/table/DataTable";
import { ListToolbar, TablePanel } from "../../components/table/ListPage";
import { Pagination } from "../../components/table/Pagination";
import { SearchBox } from "../../components/table/SearchBox";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Menu } from "../../components/ui/Menu";
import { LateTag, StageTag } from "../../components/ui/Tag";
import { formatDate } from "../../lib/dates";
import { usd } from "../../lib/money";
import { STAGES } from "../../lib/stages";
import { useTableState } from "../../lib/useTableState";
import { useDeals } from "./api";
import { useDealDialogs } from "./DealDialogs";

const helper = createColumnHelper<Features, Deal>();

export function OrganizationName({ deal }: { deal: Pick<Deal, "organization_name" | "former_organization_name"> }) {
  if (deal.organization_name) return <>{deal.organization_name}</>;
  return (
    <span className="text-muted">
      No organization{deal.former_organization_name ? ` (was ${deal.former_organization_name})` : ""}
    </span>
  );
}

export function DealsPage() {
  const table = useTableState(["stage", "late"]);
  const { state } = table;
  const { data, isLoading } = useDeals(state);
  const navigate = useNavigate();
  const { openAddDeal, openEditDeal } = useDealDialogs();
  const [deleting, setDeleting] = useState<number | null>(null);

  const columns = useMemo(
    () => [
      helper.accessor("name", {
        header: "Name",
        meta: { sortKey: "name" },
        cell: (c) => <span className="font-semibold">{c.getValue()}</span>,
      }),
      helper.display({
        id: "organization",
        header: "Organization",
        meta: { sortKey: "organization_name" },
        cell: (c) => <OrganizationName deal={c.row.original} />,
      }),
      helper.accessor("contact_name", {
        header: "Main contact",
        meta: { sortKey: "contact_name" },
        cell: (c) => c.getValue() ?? <span className="text-muted">None</span>,
      }),
      helper.accessor("stage", { header: "Stage", meta: { sortKey: "stage" }, cell: (c) => <StageTag stage={c.getValue()} /> }),
      helper.accessor("value_cents", {
        header: "Value",
        meta: { sortKey: "value_cents", defaultOrder: "desc", align: "right" },
        cell: (c) => <span className="num">{usd(c.getValue())}</span>,
      }),
      helper.accessor("probability", {
        header: "Probability",
        meta: { sortKey: "probability", defaultOrder: "desc", align: "right" },
        cell: (c) => <span className="num">{c.getValue()}%</span>,
      }),
      helper.accessor("expected_cents", {
        header: "Expected",
        meta: { sortKey: "expected_cents", defaultOrder: "desc", align: "right" },
        cell: (c) => <span className="num">{usd(c.getValue())}</span>,
      }),
      helper.accessor("close_date", {
        header: "Close date",
        meta: { sortKey: "close_date" },
        cell: (c) => (
          <span className="inline-flex items-center gap-2">
            <span className={`num text-[13px] whitespace-nowrap ${c.row.original.late ? "font-semibold text-raspberry-text" : ""}`}>{formatDate(c.getValue())}</span>
            {c.row.original.late && <LateTag />}
          </span>
        ),
      }),
      helper.display({
        id: "menu",
        header: () => <span className="sr-only">Actions</span>,
        meta: { width: "52px", align: "right" },
        cell: (c) => (
          <Menu
            label={`Actions for ${c.row.original.name}`}
            items={[
              { label: "Edit", icon: <Pencil size={14} />, onSelect: () => openEditDeal(c.row.original) },
              { label: "Delete", icon: <Trash2 size={14} />, danger: true, onSelect: () => setDeleting(c.row.original.id) },
            ]}
          />
        ),
      }),
    ],
    [openEditDeal],
  );

  const addButton = (
    <Button icon={<Plus size={16} />} onClick={() => openAddDeal()}>
      Add deal
    </Button>
  );
  const filtered = Boolean(state.q || state.filters.stage || state.filters.late);

  return (
    <>
      <PageHeader title="Deals" />
      <ListToolbar actions={addButton}>
        <SearchBox value={state.q} onChange={table.setQ} placeholder="Search deals" />
        <select
          aria-label="Stage"
          value={state.filters.stage ?? ""}
          onChange={(e) => table.setFilter("stage", e.target.value || null)}
          className="rounded-lg bg-white px-3 py-2 text-[13px] font-semibold text-ink shadow-panel outline-none"
        >
          <option value="">All stages</option>
          {STAGES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-pressed={state.filters.late === "true"}
          onClick={() => table.setFilter("late", state.filters.late === "true" ? null : "true")}
          className={`rounded-lg px-3 py-2 text-[13px] font-semibold shadow-panel ${state.filters.late === "true" ? "bg-raspberry text-white" : "bg-white text-ink"}`}
        >
          Late only
        </button>
      </ListToolbar>
      <TablePanel>
        <DataTable
          label="Deals"
          columns={columns}
          rows={data?.items ?? []}
          state={state}
          defaultSort="close_date"
          defaultOrder="asc"
          onSort={table.setSort}
          onRowClick={(d) => navigate(`/deals/${d.id}`)}
          loading={isLoading}
          empty={
            filtered ? (
              <EmptyState title="No deals match" detail={state.q ? `Nothing found for "${state.q}".` : "Try other filters."} />
            ) : (
              <EmptyState title="No deals yet" detail="Add the sales you're working on." action={addButton} />
            )
          }
        />
        {data && data.total > 0 && (
          <Pagination page={state.page} pageSize={state.pageSize} total={data.total} onPage={table.setPage} onPageSize={table.setPageSize} />
        )}
      </TablePanel>
      <DeleteDialog kind="deals" id={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
