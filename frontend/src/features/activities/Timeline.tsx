import { ArrowRight, CalendarClock, Mail, Pencil, Phone, StickyNote, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Activity } from "../../api/types";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Menu, type MenuItem } from "../../components/ui/Menu";
import { notify } from "../../components/ui/Toaster";
import { formatDateShort, formatWhen } from "../../lib/dates";
import { stageInfo } from "../../lib/stages";
import { ActivityFormDialog } from "./ActivityForm";
import { useDeleteActivity, useMarkDone } from "./api";

const ICONS = { note: StickyNote, call: Phone, email: Mail } as const;
const TYPE_LABELS = { note: "Note", call: "Call", email: "Email", stage_change: "Stage change" } as const;

export function typeLabel(type: Activity["type"]): string {
  return TYPE_LABELS[type];
}

/** "Moved from Proposal to Negotiation", with the two stage colors. */
export function StageChangeText({ activity }: { activity: Activity }) {
  if (!activity.from_stage || !activity.to_stage) return <>{activity.description}</>;
  const from = stageInfo(activity.from_stage);
  const to = stageInfo(activity.to_stage);
  return (
    <span>
      Moved from{" "}
      <span className="inline-flex items-center gap-1 font-semibold">
        <i className="inline-block h-2 w-2 rounded-full" style={{ background: from.color }} />
        {from.label}
      </span>{" "}
      to{" "}
      <span className="inline-flex items-center gap-1 font-semibold">
        <i className="inline-block h-2 w-2 rounded-full" style={{ background: to.color }} />
        {to.label}
      </span>
    </span>
  );
}

/** Links to the contact and deal an activity belongs to, leaving out the record being viewed. */
export function ActivityLinks({ activity, hide }: { activity: Activity; hide?: "contact" | "deal" }) {
  const parts = [];
  if (activity.contact_id && hide !== "contact")
    parts.push(
      <Link key="c" to={`/contacts/${activity.contact_id}`} className="font-medium">
        {activity.contact_name}
      </Link>,
    );
  if (activity.deal_id && hide !== "deal")
    parts.push(
      <Link key="d" to={`/deals/${activity.deal_id}`} className="font-medium">
        {activity.deal_name}
      </Link>,
    );
  if (!activity.contact_id && !activity.deal_id) parts.push(<span key="n">No longer linked</span>);
  return <>{parts.flatMap((p, i) => (i ? [<span key={`s${i}`}> · </span>, p] : [p]))}</>;
}

function FollowUp({ activity }: { activity: Activity }) {
  const markDone = useMarkDone();
  // Shown straight away; put back if the save fails.
  const [done, setDone] = useState(activity.follow_up_done);
  useEffect(() => setDone(activity.follow_up_done), [activity.follow_up_done]);
  if (!activity.follow_up_date) return null;
  const overdue = activity.overdue && !done;
  const tone = done ? "bg-tint text-muted line-through" : overdue ? "bg-raspberry text-white" : "bg-tint text-ink";
  return (
    <div className="mt-2 flex items-center gap-3">
      <span className={`num inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>
        <CalendarClock size={12} />
        {overdue ? "Overdue " : "Follow up "}
        {formatDateShort(activity.follow_up_date)}
      </span>
      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-muted">
        <input
          type="checkbox"
          className="h-3.5 w-3.5 accent-[var(--sea-green-text)]"
          checked={done}
          onChange={async (e) => {
            const next = e.target.checked;
            setDone(next);
            try {
              await markDone.mutateAsync({ id: activity.id, done: next });
              notify.success(next ? "Follow-up marked done" : "Follow-up reopened");
            } catch (err) {
              setDone(!next);
              notify.error(err instanceof Error ? err.message : "Couldn't save that");
            }
          }}
        />
        Mark done
      </label>
    </div>
  );
}

function Entry({ activity, hide }: { activity: Activity; hide?: "contact" | "deal" }) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const remove = useDeleteActivity();
  const isStage = activity.type === "stage_change";
  const Icon = isStage ? ArrowRight : ICONS[activity.type as keyof typeof ICONS];
  const items: MenuItem[] = [
    ...(isStage ? [] : [{ label: "Edit", icon: <Pencil size={14} />, onSelect: () => setEditing(true) }]),
    { label: "Delete", icon: <Trash2 size={14} />, danger: true, onSelect: () => setDeleting(true) },
  ];

  return (
    <li className={`flex gap-3 ${isStage ? "py-2" : "py-3"}`} data-testid="timeline-entry">
      <span
        className={`grid shrink-0 place-items-center rounded-full ${isStage ? "mt-0.5 h-6 w-6" : "h-8 w-8 bg-tint text-ink"}`}
        style={isStage && activity.to_stage ? { background: stageInfo(activity.to_stage).color, color: stageInfo(activity.to_stage).onColor } : undefined}
        aria-hidden
      >
        <Icon size={isStage ? 12 : 15} />
      </span>
      <div className="min-w-0 flex-1">
        <div className={isStage ? "text-[13px] text-ink" : "font-medium whitespace-pre-line"}>
          {isStage ? <StageChangeText activity={activity} /> : activity.description}
        </div>
        <div className="mt-0.5 text-[12px] text-muted">
          {typeLabel(activity.type)} · <ActivityLinks activity={activity} hide={hide} /> · {formatWhen(activity.occurred_at)}
        </div>
        <FollowUp activity={activity} />
      </div>
      <div className="shrink-0">
        <Menu label={`Actions for ${isStage ? "stage change" : "activity"}`} items={items} />
      </div>
      <ActivityFormDialog open={editing} onOpenChange={setEditing} activity={activity} />
      <ConfirmDialog
        open={deleting}
        title={isStage ? "Delete this stage change?" : "Delete this activity?"}
        onCancel={() => setDeleting(false)}
        onConfirm={async () => {
          setDeleting(false);
          try {
            await remove.mutateAsync(activity.id);
            notify.success("Activity deleted");
          } catch (err) {
            notify.error(err instanceof Error ? err.message : "Couldn't delete it");
          }
        }}
      >
        {isStage ? "The deal stays where it is; only this entry is removed." : "This removes it from every timeline and the dashboard."}
      </ConfirmDialog>
    </li>
  );
}

type Props = {
  items: Activity[];
  loading: boolean;
  /** Whether there are older entries to load with "Show more". */
  hasMore?: boolean;
  onShowMore?: () => void;
  /** The kind of record being viewed, so its own link isn't repeated on every entry. */
  hide?: "contact" | "deal";
  emptyText: string;
};

/** Newest first, 20 at a time with "Show more". */
export function Timeline({ items, loading, hasMore = false, onShowMore, hide, emptyText }: Props) {
  if (!loading && items.length === 0) {
    return <p className="py-8 text-center font-serif text-[19px] text-muted">{emptyText}</p>;
  }
  return (
    <div>
      <ul className="flex flex-col divide-y divide-hairline" aria-label="Timeline">
        {items.map((a) => (
          <Entry key={a.id} activity={a} hide={hide} />
        ))}
      </ul>
      {hasMore && onShowMore && (
        <div className="pt-3 text-center">
          <Button variant="secondary" size="sm" onClick={onShowMore} disabled={loading}>
            Show more
          </Button>
        </div>
      )}
    </div>
  );
}
