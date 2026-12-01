import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./client";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      // A missing record or a bad request won't get better by asking again.
      retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 1,
      refetchOnWindowFocus: true,
    },
    mutations: { retry: 0 },
  },
});

/**
 * Refreshes every cached query after a change. Lists, records, the board and the
 * dashboard all depend on each other, and the data is small, so this keeps them
 * in step (UI-DSH-7) without tracking which query depends on what.
 */
export function refreshAfterChange(include?: (key: readonly unknown[]) => boolean): Promise<void> {
  return queryClient.invalidateQueries(include ? { predicate: (q) => include(q.queryKey) } : undefined);
}
