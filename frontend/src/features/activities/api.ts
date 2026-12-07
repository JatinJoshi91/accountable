import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api, qs } from "../../api/client";
import { useChange } from "../../api/mutations";
import type { Activity, Page } from "../../api/types";

export type ActivityInput = {
  type: "note" | "call" | "email";
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  contact_id?: number | null;
  deal_id?: number | null;
};

export function useActivities(page: number, pageSize = 25) {
  const query = qs({ page, page_size: pageSize });
  return useQuery({
    queryKey: ["activities", "list", query],
    queryFn: () => api.get<Page<Activity>>(`/activities${query}`),
    placeholderData: keepPreviousData,
  });
}

export const TIMELINE_PAGE_SIZE = 20;

export type TimelineKind = "organizations" | "contacts" | "deals";

/**
 * A record's timeline, newest first. "Show more" fetches the next page of 20, so a
 * timeline of any length can be read (UI-REC-4); a change refetches every page shown.
 */
export function useTimeline(kind: TimelineKind, id: number) {
  const query = useInfiniteQuery({
    queryKey: [kind, id, "timeline"],
    queryFn: ({ pageParam }) =>
      api.get<Page<Activity>>(`/${kind}/${id}/timeline${qs({ page: pageParam, page_size: TIMELINE_PAGE_SIZE })}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.page_size < last.total ? last.page + 1 : undefined),
  });
  // An entry logged between two pages pushes older ones down, so one may arrive twice.
  const seen = new Set<number>();
  const items = (query.data?.pages ?? []).flatMap((p) => p.items).filter((a) => !seen.has(a.id) && seen.add(a.id));
  return {
    items,
    hasMore: query.hasNextPage,
    loading: query.isLoading || query.isFetching,
    showMore: () => void query.fetchNextPage(),
  };
}

export function useSaveActivity() {
  return useChange(({ id, data }: { id?: number; data: Partial<ActivityInput> }) =>
    id ? api.patch<Activity>(`/activities/${id}`, data) : api.post<Activity>("/activities", data),
  );
}

export function useMarkDone() {
  return useChange(({ id, done }: { id: number; done: boolean }) =>
    api.patch<Activity>(`/activities/${id}`, { follow_up_done: done }),
  );
}

export function useDeleteActivity() {
  return useChange((id: number) => api.delete(`/activities/${id}`));
}
