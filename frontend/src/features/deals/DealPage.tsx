import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { DeleteDialog } from "../../components/DeleteDialog";
import { PageHeader } from "../../components/layout/PageHeader";
import { Details, NotFound, RecordLayout } from "../../components/layout/RecordLayout";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { LateTag, StageTag } from "../../components/ui/Tag";
import { formatDate } from "../../lib/dates";
import { usd } from "../../lib/money";
import { TimelinePanel } from "../activities/TimelinePanel";
import { useDeal, useDealTimeline } from "./api";
import { useDealDialogs } from "./DealDialogs";
import { OrganizationName } from "./DealsPage";
import { StageSelector } from "./StageSelector";

export function DealPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { data: deal, isError } = useDeal(id);
  const { openEditDeal } = useDealDialogs();
  const [deleting, setDeleting] = useState(false);

  if (isError) return <NotFound what="Deal" back="/deals" backLabel="Back to deals" />;
  if (!deal) return null;

  return (
    <>
      <PageHeader
        title={deal.name}
        actions={
          <>
            <Button variant="secondary" icon={<Pencil size={14} />} onClick={() => openEditDeal(deal)}>
              Edit
            </Button>
            <Button variant="secondary" icon={<Trash2 size={14} />} onClick={() => setDeleting(true)}>
              Delete
            </Button>
          </>
        }
      >
        <StageTag stage={deal.stage} />
      </PageHeader>
      <RecordLayout
        left={
          <>
            <Panel className="px-6 py-5">
              <div className="mb-1 text-[12px] font-semibold text-muted">Value</div>
              <div className="num text-[28px] font-semibold tracking-tight">{usd(deal.value_cents)}</div>
              <div className="num text-[13px] text-muted">
                {deal.probability}% · expected {usd(deal.expected_cents)}
              </div>
              <div className="mt-5 mb-2 text-[12px] font-semibold text-muted">Stage</div>
              <StageSelector deal={deal} />
            </Panel>
            <Panel className="px-6 py-5">
              <Details
                rows={[
                  [
                    "Organization",
                    deal.organization_id ? (
                      <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
                    ) : (
                      <OrganizationName deal={deal} />
                    ),
                  ],
                  [
                    "Main contact",
                    deal.contact_id ? <Link to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</Link> : <span className="text-muted">None</span>,
                  ],
                  [
                    "Close date",
                    <span className="inline-flex items-center gap-2">
                      <span className={`num text-[13px] ${deal.late ? "font-semibold text-raspberry-text" : ""}`}>{formatDate(deal.close_date)}</span>
                      {deal.late && <LateTag />}
                    </span>,
                  ],
                  ["Probability", <span className="num">{deal.probability}%</span>],
                  ["Expected revenue", <span className="num">{usd(deal.expected_cents)}</span>],
                ]}
              />
            </Panel>
          </>
        }
        right={<TimelinePanel useTimeline={(pages) => useDealTimeline(id, pages)} link={{ deal_id: id }} hide="deal" />}
      />
      <DeleteDialog kind="deals" id={deleting ? id : null} onClose={() => setDeleting(false)} onDeleted={() => navigate("/deals")} />
    </>
  );
}
