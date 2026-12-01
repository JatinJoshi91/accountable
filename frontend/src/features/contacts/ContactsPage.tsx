import { createColumnHelper } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { Contact } from "../../api/types";
import { DeleteDialog } from "../../components/DeleteDialog";
import { PageHeader } from "../../components/layout/PageHeader";
import { DataTable, type Features } from "../../components/table/DataTable";
import { ListToolbar, TablePanel } from "../../components/table/ListPage";
import { Pagination } from "../../components/table/Pagination";
import { SearchBox } from "../../components/table/SearchBox";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Menu } from "../../components/ui/Menu";
import { StatusTag } from "../../components/ui/Tag";
import { useTableState } from "../../lib/useTableState";
import { useContacts } from "./api";
import { ContactFormDialog } from "./ContactForm";

const helper = createColumnHelper<Features, Contact>();

export const STATUS_FILTERS = [
  { value: null, label: "All" },
  { value: "lead", label: "Leads" },
  { value: "qualified", label: "Qualified" },
  { value: "customer", label: "Customers" },
] as const;

const muted = (v: string | null) => v ?? <span className="text-muted">Not set</span>;

export function ContactsPage() {
  const table = useTableState(["status"]);
  const { state } = table;
  const { data, isLoading } = useContacts(state);
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const status = state.filters.status ?? null;

  const columns = useMemo(
    () => [
      helper.accessor("name", {
        header: "Name",
        meta: { sortKey: "name" },
        cell: (c) => <span className="font-semibold">{c.getValue()}</span>,
      }),
      helper.accessor("organization_name", {
        header: "Organization",
        meta: { sortKey: "organization_name" },
        cell: (c) => muted(c.getValue()),
      }),
      helper.accessor("job_title", { header: "Job title", meta: { sortKey: "job_title" }, cell: (c) => muted(c.getValue()) }),
      helper.accessor("email", { header: "Email", meta: { sortKey: "email" }, cell: (c) => muted(c.getValue()) }),
      helper.accessor("phone", {
        header: "Phone",
        meta: { sortKey: "phone" },
        cell: (c) => (c.getValue() ? <span className="num text-[13px] whitespace-nowrap">{c.getValue()}</span> : muted(null)),
      }),
      helper.accessor("status", { header: "Status", meta: { sortKey: "status" }, cell: (c) => <StatusTag status={c.getValue()} /> }),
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
      Add contact
    </Button>
  );
  const filterLabel = STATUS_FILTERS.find((f) => f.value === status)?.label.toLowerCase() ?? "contacts";

  return (
    <>
      <PageHeader title="Contacts" />
      <ListToolbar actions={addButton}>
        <SearchBox value={state.q} onChange={table.setQ} placeholder="Search contacts" />
        <div className="flex gap-1 rounded-lg bg-white p-1 shadow-panel" role="group" aria-label="Status">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              aria-pressed={status === f.value}
              onClick={() => table.setFilter("status", f.value)}
              className={`rounded-md px-3 py-1 text-[13px] font-semibold ${status === f.value ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </ListToolbar>
      <TablePanel>
        <DataTable
          label="Contacts"
          columns={columns}
          rows={data?.items ?? []}
          state={state}
          defaultSort="name"
          defaultOrder="asc"
          onSort={table.setSort}
          onRowClick={(c) => navigate(`/contacts/${c.id}`)}
          loading={isLoading}
          empty={
            state.q || status ? (
              <EmptyState
                title={`No ${status ? filterLabel : "contacts"} match`}
                detail={state.q ? `Nothing found for "${state.q}".` : "Try another status."}
              />
            ) : (
              <EmptyState title="No contacts yet" detail="Add the people you deal with: leads, qualified contacts and customers." action={addButton} />
            )
          }
        />
        {data && data.total > 0 && (
          <Pagination page={state.page} pageSize={state.pageSize} total={data.total} onPage={table.setPage} onPageSize={table.setPageSize} />
        )}
      </TablePanel>
      <ContactFormDialog open={adding} onOpenChange={setAdding} />
      <ContactFormDialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} contact={editing ?? undefined} />
      <DeleteDialog kind="contacts" id={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
