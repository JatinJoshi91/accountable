import { Plus } from "lucide-react";
import { useState } from "react";
import type { Activity, Page } from "../../api/types";
import { Button } from "../../components/ui/Button";
import { Panel, PanelHeader } from "../../components/ui/Panel";
import { ActivityFormDialog } from "./ActivityForm";
import { Timeline } from "./Timeline";

type Props = {
  /** Loads `pages` pages of 20. */
  useTimeline: (pages: number) => { data?: Page<Activity>; isLoading: boolean; isFetching: boolean };
  /** Where "Log activity" logs to; leave out for organizations. */
  link?: { contact_id?: number; deal_id?: number };
  hide?: "contact" | "deal";
  aside?: string;
};

export function TimelinePanel({ useTimeline, link, hide, aside }: Props) {
  const [pages, setPages] = useState(1);
  const [logging, setLogging] = useState(false);
  const { data, isLoading, isFetching } = useTimeline(pages);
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
        items={data?.items ?? []}
        total={data?.total ?? 0}
        loading={isLoading || isFetching}
        onShowMore={() => setPages((p) => p + 1)}
        hide={hide}
        emptyText="Nothing has happened here yet."
      />
      {link && <ActivityFormDialog open={logging} onOpenChange={setLogging} link={link} />}
    </Panel>
  );
}
