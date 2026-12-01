import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";

export type SortOrder = "asc" | "desc";

export type TableState = {
  q: string;
  sort: string | null;
  order: SortOrder | null;
  page: number;
  pageSize: number;
  filters: Record<string, string>;
};

export const PAGE_SIZES = [25, 50, 100];

/**
 * Search, sort, filters and page live in the URL, so refresh and back keep them.
 * Changing the search, a filter or the page size goes back to page 1.
 */
export function useTableState(filterKeys: string[] = []) {
  const [params, setParams] = useSearchParams();

  const state: TableState = useMemo(() => {
    const page = Math.max(1, Number(params.get("page")) || 1);
    const size = Number(params.get("size"));
    const order = params.get("order");
    const filters: Record<string, string> = {};
    for (const key of filterKeys) {
      const v = params.get(key);
      if (v) filters[key] = v;
    }
    return {
      q: params.get("q") ?? "",
      sort: params.get("sort"),
      order: order === "asc" || order === "desc" ? order : null,
      page,
      pageSize: PAGE_SIZES.includes(size) ? size : 25,
      filters,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, filterKeys.join(",")]);

  const update = useCallback(
    (changes: Record<string, string | number | null>, resetPage: boolean, replace = false) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(changes)) {
            if (v === null || v === "") next.delete(k);
            else next.set(k, String(v));
          }
          if (resetPage) next.delete("page");
          return next;
        },
        { replace },
      );
    },
    [setParams],
  );

  return {
    state,
    // Typing in the search box replaces the history entry, so back skips each keystroke.
    setQ: (q: string) => update({ q: q.trim() ? q : null }, true, true),
    setSort: (sort: string, order: SortOrder) => update({ sort, order }, false),
    setPage: (page: number) => update({ page: page > 1 ? page : null }, false),
    setPageSize: (size: number) => update({ size: size === 25 ? null : size }, true),
    setFilter: (key: string, value: string | null) => update({ [key]: value }, true),
  };
}

/** Next sort when a heading is clicked: a new column starts at its default direction. */
export function nextSort(
  current: { sort: string | null; order: SortOrder | null },
  activeSort: string,
  column: string,
  defaultOrder: SortOrder,
): { sort: string; order: SortOrder } {
  const isActive = (current.sort ?? activeSort) === column;
  if (!isActive) return { sort: column, order: defaultOrder };
  const order = current.order ?? defaultOrder;
  return { sort: column, order: order === "asc" ? "desc" : "asc" };
}
