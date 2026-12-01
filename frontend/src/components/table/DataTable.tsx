import { tableFeatures, useTable, type ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { ReactNode } from "react";
import { nextSort, type SortOrder, type TableState } from "../../lib/useTableState";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TFeatures, TData, TValue> {
    /** The API's sort key; leave out for columns that can't be sorted. */
    sortKey?: string;
    defaultOrder?: SortOrder;
    align?: "right";
    width?: string;
  }
}

export const features = tableFeatures({});
export type Features = typeof features;

type Props<T extends { id: number }> = {
  columns: ColumnDef<Features, T, any>[];
  rows: T[];
  state: TableState;
  defaultSort: string;
  defaultOrder: SortOrder;
  onSort: (sort: string, order: SortOrder) => void;
  onRowClick: (row: T) => void;
  loading: boolean;
  empty: ReactNode;
  label: string;
};

/** The shared table: sorting, searching and paging happen on the server. */
export function DataTable<T extends { id: number }>({
  columns,
  rows,
  state,
  defaultSort,
  defaultOrder,
  onSort,
  onRowClick,
  loading,
  empty,
  label,
}: Props<T>) {
  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId: (row: T) => String(row.id),
  });
  const activeSort = state.sort ?? defaultSort;
  const activeOrder = state.sort ? (state.order ?? defaultOrder) : defaultOrder;

  return (
    <table className="w-full border-collapse text-left" aria-label={label} aria-busy={loading}>
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {group.headers.map((header) => {
              const meta = header.column.columnDef.meta;
              const key = meta?.sortKey;
              const sorted = key && key === activeSort ? activeOrder : null;
              const content = header.isPlaceholder ? null : <table.FlexRender header={header} />;
              return (
                <th
                  key={header.id}
                  scope="col"
                  style={{ width: meta?.width }}
                  aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                  className={`px-4 py-3 text-[12px] font-semibold text-muted first:pl-5 last:pr-5 ${meta?.align === "right" ? "text-right" : ""}`}
                >
                  {key ? (
                    <button
                      type="button"
                      onClick={() => {
                        const next = nextSort(state, defaultSort, key, meta?.defaultOrder ?? "asc");
                        onSort(next.sort, next.order);
                      }}
                      className={`inline-flex items-center gap-1 hover:text-ink ${sorted ? "text-ink" : ""} ${meta?.align === "right" ? "flex-row-reverse" : ""}`}
                    >
                      {content}
                      {sorted === "asc" ? (
                        <ArrowUp size={13} />
                      ) : sorted === "desc" ? (
                        <ArrowDown size={13} />
                      ) : (
                        <ArrowUpDown size={13} className="opacity-40" />
                      )}
                    </button>
                  ) : (
                    content
                  )}
                </th>
              );
            })}
          </tr>
        ))}
      </thead>
      <tbody>
        {table.getRowModel().rows.map((row) => (
          <tr
            key={row.id}
            onClick={() => onRowClick(row.original)}
            className="cursor-pointer shadow-[0_-1px_0_var(--hairline)] hover:bg-tint"
          >
            {row.getAllCells().map((cell) => (
              <td
                key={cell.id}
                className={`px-4 py-3 align-middle first:pl-5 last:pr-5 ${cell.column.columnDef.meta?.align === "right" ? "text-right" : ""}`}
              >
                <table.FlexRender cell={cell} />
              </td>
            ))}
          </tr>
        ))}
        {!loading && rows.length === 0 && (
          <tr>
            <td colSpan={columns.length}>{empty}</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
