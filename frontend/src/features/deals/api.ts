import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, qs } from "../../api/client";
import { useChange } from "../../api/mutations";
import type { Activity, Deal, Page } from "../../api/types";
import type { Stage } from "../../lib/stages";
import type { TableState } from "../../lib/useTableState";

export type DealInput = {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  close_date: string;
};

export function useDeals(state: TableState) {
  const query = qs({
    q: state.q,
    sort: state.sort,
    order: state.order,
    page: state.page,
    page_size: state.pageSize,
    stage: state.filters.stage,
    late: state.filters.late,
  });
  return useQuery({
    queryKey: ["deals", "list", query],
    queryFn: () => api.get<Page<Deal>>(`/deals${query}`),
    placeholderData: keepPreviousData,
  });
}

export function useDealSearch(params: { q?: string; organization_id?: number; contact_id?: number; page_size?: number }, enabled = true) {
  const query = qs({ ...params, page_size: params.page_size ?? 20, sort: "close_date" });
  return useQuery({
    queryKey: ["deals", "list", query],
    queryFn: () => api.get<Page<Deal>>(`/deals${query}`),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useDeal(id: number) {
  return useQuery({ queryKey: ["deals", id], queryFn: () => api.get<Deal>(`/deals/${id}`) });
}

export function useDealTimeline(id: number, pages: number) {
  return useQuery({
    queryKey: ["deals", id, "timeline", pages],
    queryFn: () => api.get<Page<Activity>>(`/deals/${id}/timeline${qs({ page_size: pages * 20 })}`),
    placeholderData: keepPreviousData,
  });
}

export function useSaveDeal() {
  return useChange(({ id, data }: { id?: number; data: Partial<DealInput> }) =>
    id ? api.patch<Deal>(`/deals/${id}`, data) : api.post<Deal>("/deals", data),
  );
}

/** Changes only the stage, as the stage selector does; the server applies the stage rules. */
export function useSetStage() {
  return useChange(({ id, stage }: { id: number; stage: Stage }) => api.patch<Deal>(`/deals/${id}`, { stage }));
}
