import { useMutation } from "@tanstack/react-query";
import { refreshAfterChange } from "./queryClient";

/** A change to the data. Afterwards every cached query is refreshed. */
export function useChange<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  return useMutation({
    mutationFn: fn,
    onSuccess: () => refreshAfterChange(),
  });
}
