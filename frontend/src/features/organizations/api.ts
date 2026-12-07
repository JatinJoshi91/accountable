import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, qs } from "../../api/client";
import { useChange } from "../../api/mutations";
import type { Organization, Page } from "../../api/types";
import type { TableState } from "../../lib/useTableState";

export type OrganizationInput = {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
};

export function useOrganizations(state: TableState) {
  const query = qs({ q: state.q, sort: state.sort, order: state.order, page: state.page, page_size: state.pageSize });
  return useQuery({
    queryKey: ["organizations", "list", query],
    queryFn: () => api.get<Page<Organization>>(`/organizations${query}`),
    placeholderData: keepPreviousData,
  });
}

export function useOrganizationSearch(q: string, enabled = true, pageSize = 20) {
  const query = qs({ q, page_size: pageSize });
  return useQuery({
    queryKey: ["organizations", "list", query],
    queryFn: () => api.get<Page<Organization>>(`/organizations${query}`),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: ["organizations", id],
    queryFn: () => api.get<Organization>(`/organizations/${id}`),
  });
}

export function useSaveOrganization() {
  return useChange(({ id, data }: { id?: number; data: OrganizationInput }) =>
    id ? api.patch<Organization>(`/organizations/${id}`, data) : api.post<Organization>("/organizations", data),
  );
}
