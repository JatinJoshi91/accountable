import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import { refreshAfterChange } from "../api/queryClient";
import type { DeleteImpact } from "../api/types";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { notify } from "./ui/Toaster";

export type DeleteKind = "organizations" | "contacts" | "deals";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function list(parts: string[]): string {
  return parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** What happens to the linked records, worded for the confirm dialog. */
export function impactMessage(kind: DeleteKind, impact: DeleteImpact): string {
  const { name } = impact;
  if (kind === "organizations") {
    const parts = [];
    if (impact.contacts) parts.push(plural(impact.contacts, "contact", "contacts"));
    if (impact.deals) parts.push(plural(impact.deals, "deal", "deals"));
    if (!parts.length) return `${name} has no contacts or deals.`;
    const them = (impact.contacts ?? 0) + (impact.deals ?? 0) === 1 ? "It" : "They";
    return `${name} has ${list(parts)}. ${them} will be kept, with no organization.`;
  }
  if (kind === "contacts") {
    const parts = [];
    if (impact.deals) parts.push(`is the main contact on ${plural(impact.deals, "deal", "deals")}`);
    if (impact.activities) parts.push(`has ${plural(impact.activities, "activity", "activities")}`);
    if (!parts.length) return `${name} has no deals or activities.`;
    const them = (impact.deals ?? 0) + (impact.activities ?? 0) === 1 ? "It" : "They";
    return `${name} ${parts.join(" and ")}. ${them} will be kept, with no contact.`;
  }
  if (!impact.activities) return `${name} has no activities.`;
  const them = impact.activities === 1 ? "It" : "They";
  return `${name} has ${plural(impact.activities, "activity", "activities")}. ${them} will be kept, with no deal.`;
}

const NOUN: Record<DeleteKind, string> = { organizations: "Organization", contacts: "Contact", deals: "Deal" };

type Props = {
  kind: DeleteKind;
  id: number | null;
  onClose: () => void;
  onDeleted?: () => void;
};

/** Asks before deleting, and says what will happen to the linked records. */
export function DeleteDialog({ kind, id, onClose, onDeleted }: Props) {
  const open = id !== null;
  const impact = useQuery({
    queryKey: [kind, id, "delete-impact"],
    queryFn: () => api.get<DeleteImpact>(`/${kind}/${id}/delete-impact`),
    enabled: open,
    staleTime: 0,
  });
  const remove = useMutation({ mutationFn: () => api.delete(`/${kind}/${id}`) });

  async function confirm() {
    try {
      await remove.mutateAsync();
      notify.success(`${NOUN[kind]} deleted`);
      onClose();
      onDeleted?.();
      // Refresh everything except the deleted record's own queries, which would only 404
      // while its page or this dialog is still on screen.
      void refreshAfterChange((key) => !(key[0] === kind && key[1] === id));
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Couldn't delete it");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={impact.data ? `Delete ${impact.data.name}?` : `Delete ${NOUN[kind].toLowerCase()}?`}
      width={460}
    >
      <p className="text-sm text-ink" data-testid="delete-impact">
        {impact.data ? impactMessage(kind, impact.data) : impact.isError ? "Couldn't load the linked records." : "Checking linked records"}
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="danger" onClick={confirm} disabled={!impact.data || remove.isPending}>
          Delete
        </Button>
      </div>
    </Dialog>
  );
}
