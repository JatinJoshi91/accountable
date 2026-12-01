import { createColumnHelper } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { Organization } from "../../api/types";
import { DeleteDialog } from "../../components/DeleteDialog";
import { PageHeader } from "../../components/layout/PageHeader";
import { DataTable, type Features } from "../../components/table/DataTable";
import { ListToolbar, TablePanel } from "../../components/table/ListPage";
import { Pagination } from "../../components/table/Pagination";
import { SearchBox } from "../../components/table/SearchBox";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Menu } from "../../components/ui/Menu";
import { usd } from "../../lib/money";
import { useTableState } from "../../lib/useTableState";
import { useOrganizations } from "./api";
import { OrganizationFormDialog } from "./OrganizationForm";

const helper = createColumnHelper<Features, Organization>();

export function OrganizationsPage() {
  const table = useTableState();
  const { state } = table;
  const { data, isLoading } = useOrganizations(state);
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);

  const columns = useMemo(
    () => [
      helper.accessor("name", {
        header: "Name",
        meta: { sortKey: "name" },
        cell: (c) => <span className="font-semibold">{c.getValue()}</span>,
      }),
      helper.accessor("industry", {
        header: "Industry",
        meta: { sortKey: "industry" },
        cell: (c) => c.getValue() ?? <span className="text-muted">Not set</span>,
      }),
      helper.accessor("website", {
        header: "Website",
        meta: { sortKey: "website" },
        cell: (c) => {
          const v = c.getValue();
          return v ? (
            <a href={v} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
              {v.replace(/^https?:\/\//, "").replace(/\/$/, "")}
            </a>
          ) : (
            <span className="text-muted">Not set</span>
          );
        },
      }),
      helper.accessor("contact_count", {
        header: "Contacts",
        meta: { sortKey: "contact_count", defaultOrder: "desc", align: "right" },
        cell: (c) => <span className="num">{c.getValue()}</span>,
      }),
      helper.accessor("open_deal_count", {
        header: "Open deals",
        meta: { sortKey: "open_deal_count", defaultOrder: "desc", align: "right" },
        cell: (c) => <span className="num">{c.getValue()}</span>,
      }),
      helper.accessor("open_value_cents", {
        header: "Open value",
        meta: { sortKey: "open_value_cents", defaultOrder: "desc", align: "right" },
        cell: (c) => <span className="num">{usd(c.getValue())}</span>,
      }),
      helper.display({
        id: "menu",
        header: () => <span className="sr-only">Actions</span>,
        meta: { width: "52px", align: "right" },
        cell: (c) => (
          <Menu
            label={`Actions for ${c.row.original.name}`}
            items={[
              { label: "Edit", icon: <Pencil size={14} />, onSelect: () => setEditing(c.row.original) },
              { label: "Delete", icon: <Trash2 size={14} />, danger: true, onSelect: () => setDeleting(c.row.original.id) },
            ]}
          />
        ),
      }),
    ],
    [],
  );

  const addButton = (
    <Button icon={<Plus size={16} />} onClick={() => setAdding(true)}>
      Add organization
    </Button>
  );

  return (
    <>
      <PageHeader title="Organizations" />
      <ListToolbar actions={addButton}>
        <SearchBox value={state.q} onChange={table.setQ} placeholder="Search organizations" />
      </ListToolbar>
      <TablePanel>
        <DataTable
          label="Organizations"
          columns={columns}
          rows={data?.items ?? []}
          state={state}
          defaultSort="name"
          defaultOrder="asc"
          onSort={table.setSort}
          onRowClick={(o) => navigate(`/organizations/${o.id}`)}
          loading={isLoading}
          empty={
            state.q ? (
              <EmptyState title="No organizations match your search" detail={`Nothing found for "${state.q}".`} />
            ) : (
              <EmptyState title="No organizations yet" detail="Add the companies you do business with." action={addButton} />
            )
          }
        />
        {data && data.total > 0 && (
          <Pagination page={state.page} pageSize={state.pageSize} total={data.total} onPage={table.setPage} onPageSize={table.setPageSize} />
        )}
      </TablePanel>
      <OrganizationFormDialog open={adding} onOpenChange={setAdding} />
      <OrganizationFormDialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} organization={editing ?? undefined} />
      <DeleteDialog kind="organizations" id={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
