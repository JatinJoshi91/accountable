import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import { queryClient, refreshAfterChange } from "../../api/queryClient";
import type { ColumnStats, Deal, OpenTotals } from "../../api/types";
import { notify } from "../../components/ui/Toaster";
import { todayIso } from "../../lib/dates";
import type { Stage } from "../../lib/stages";
import { stageToast } from "../deals/stageChange";
import { moveCard, type Board } from "./boardState";
import { createMoveQueue, MoveCancelled } from "./moveQueue";

export const PIPELINE_KEY = ["pipeline"] as const;

export function usePipeline() {
  return useQuery({ queryKey: PIPELINE_KEY, queryFn: () => api.get<Board>("/pipeline") });
}

type MoveResult = { deal: Deal; board: { columns: ColumnStats[]; totals: OpenTotals } };
type Move = { deal: Deal; stage: Stage; index: number };

const enqueue = createMoveQueue();

/**
 * Moves a card. The board and its totals change at once; the server call follows,
 * and on failure the board goes back as it was, with an error toast (UI-PIP-4).
 * Moves queued behind a failed one are cancelled, and the rollback has already
 * taken them off the board.
 */
export function useMoveDeal() {
  return useMutation({
    mutationKey: ["move-deal"],
    mutationFn: ({ deal, stage, index }: Move) =>
      enqueue(() => api.post<MoveResult>(`/deals/${deal.id}/move`, { stage, index })),
    onMutate: async ({ deal, stage, index }) => {
      // A refetch landing now would put the card back where it was, so stop any.
      await queryClient.cancelQueries({ queryKey: PIPELINE_KEY });
      const previous = queryClient.getQueryData<Board>(PIPELINE_KEY);
      if (previous) queryClient.setQueryData(PIPELINE_KEY, moveCard(previous, deal.id, stage, index, todayIso()));
      return { previous };
    },
    onError: (err, { deal }, context) => {
      // Restoring this move's snapshot would bring back the failed move's card.
      if (err instanceof MoveCancelled) return;
      if (context?.previous) queryClient.setQueryData(PIPELINE_KEY, context.previous);
      notify.error(`Couldn't move ${deal.name}. The board is back as it was.`);
    },
    onSuccess: (result, { deal }) => {
      if (result.deal.stage !== deal.stage) notify.success(stageToast(result.deal.name, result.deal.stage, result.deal.probability));
    },
    onSettled: () => {
      // Once the last queued move is done, replace the board with the server's.
      if (queryClient.isMutating({ mutationKey: ["move-deal"] }) <= 1) void refreshAfterChange();
    },
  });
}
