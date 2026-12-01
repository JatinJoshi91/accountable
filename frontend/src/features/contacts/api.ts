import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, qs } from "../../api/client";
import { useChange } from "../../api/mutations";
import type { Activity, Contact, ContactStatus, Page } from "../../api/types";
import type { TableState } from "../../lib/useTableState";

export type ContactInput = {
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: ContactStatus;
};

export function useContacts(state: TableState) {
  const query = qs({
    q: state.q,
    sort: state.sort,
    order: state.order,
    page: state.page,
    page_size: state.pageSize,
    status: state.filters.status,
  });
  return useQuery({
    queryKey: ["contacts", "list", query],
    queryFn: () => api.get<Page<Contact>>(`/contacts${query}`),
    placeholderData: keepPreviousData,
  });
}

export function useContactSearch(
  params: { q?: string; organization_id?: number | null; page_size?: number },
  enabled = true,
) {
  const query = qs({ q: params.q, organization_id: params.organization_id, page_size: params.page_size ?? 20 });
  return useQuery({
    queryKey: ["contacts", "list", query],
    queryFn: () => api.get<Page<Contact>>(`/contacts${query}`),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useContact(id: number) {
  return useQuery({ queryKey: ["contacts", id], queryFn: () => api.get<Contact>(`/contacts/${id}`) });
}

export function useContactTimeline(id: number, pages: number) {
  return useQuery({
    queryKey: ["contacts", id, "timeline", pages],
    queryFn: () => api.get<Page<Activity>>(`/contacts/${id}/timeline${qs({ page_size: pages * 20 })}`),
    placeholderData: keepPreviousData,
  });
}

export function useSaveContact() {
  return useChange(({ id, data }: { id?: number; data: ContactInput }) =>
    id ? api.patch<Contact>(`/contacts/${id}`, data) : api.post<Contact>("/contacts", data),
  );
}
