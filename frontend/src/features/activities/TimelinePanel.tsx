import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { Panel, PanelHeader } from "../../components/ui/Panel";
import { useTimeline, type TimelineKind } from "./api";
import { ActivityFormDialog } from "./ActivityForm";
import { Timeline } from "./Timeline";

type Props = {
  /** The record whose timeline this is. */
  kind: TimelineKind;
  id: number;
  /** Where "Log activity" logs to; leave out for organizations. */
  link?: { contact_id?: number; deal_id?: number };
  hide?: "contact" | "deal";
  aside?: string;
};

export function TimelinePanel({ kind, id, link, hide, aside }: Props) {
  const [logging, setLogging] = useState(false);
  const { items, hasMore, loading, showMore } = useTimeline(kind, id);
  return (
    <Panel className="px-6 py-5">
      <PanelHeader
        title="Timeline"
        aside={
          link ? (
            <Button size="sm" icon={<Plus size={14} />} onClick={() => setLogging(true)}>
              Log activity
            </Button>
          ) : (
            aside
          )
        }
      />
      <Timeline
        items={items}
        loading={loading}
        hasMore={hasMore}
        onShowMore={showMore}
        hide={hide}
        emptyText="Nothing has happened here yet."
      />
      {link && <ActivityFormDialog open={logging} onOpenChange={setLogging} link={link} />}
    </Panel>
  );
}
