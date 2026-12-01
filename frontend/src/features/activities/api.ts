import { keepPreviousData, useQuery } from "@tanstack/react-query";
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
