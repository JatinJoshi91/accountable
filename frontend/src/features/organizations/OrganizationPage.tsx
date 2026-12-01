import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { DeleteDialog } from "../../components/DeleteDialog";
import { PageHeader } from "../../components/layout/PageHeader";
import { Details, LinkedList, NotFound, RecordLayout } from "../../components/layout/RecordLayout";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { StatusTag } from "../../components/ui/Tag";
import { usd } from "../../lib/money";
import { TimelinePanel } from "../activities/TimelinePanel";
import { useContactSearch } from "../contacts/api";
import { ContactFormDialog } from "../contacts/ContactForm";
import { useDealSearch } from "../deals/api";
import { useDealDialogs } from "../deals/DealDialogs";
import { DealRow } from "../deals/DealRows";
import { useOrganization, useOrganizationTimeline } from "./api";
import { OrganizationFormDialog } from "./OrganizationForm";

export function OrganizationPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { data: org, isError } = useOrganization(id);
  const contacts = useContactSearch({ organization_id: id, page_size: 100 });
  const deals = useDealSearch({ organization_id: id, page_size: 100 });
  const { openAddDeal } = useDealDialogs();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingContact, setAddingContact] = useState(false);

  if (isError) return <NotFound what="Organization" back="/organizations" backLabel="Back to organizations" />;
  if (!org) return null;

  return (
    <>
      <PageHeader
        title={org.name}
        actions={
          <>
            <Button variant="secondary" icon={<Pencil size={14} />} onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button variant="secondary" icon={<Trash2 size={14} />} onClick={() => setDeleting(true)}>
              Delete
            </Button>
          </>
        }
      />
      <RecordLayout
        left={
          <>
            <Panel className="px-6 py-5">
              <Details
                rows={[
                  ["Industry", org.industry],
                  [
                    "Website",
                    org.website && (
                      <a href={org.website} target="_blank" rel="noreferrer">
                        {org.website.replace(/^https?:\/\//, "")}
                      </a>
                    ),
                  ],
                  ["Open deals", <span className="num">{org.open_deal_count}</span>],
                  ["Open value", <span className="num">{usd(org.open_value_cents)}</span>],
                  ["Notes", org.notes && <span className="whitespace-pre-line">{org.notes}</span>],
                ]}
              />
            </Panel>
            <LinkedList
              title="Contacts"
              count={contacts.data?.total}
              empty="No contacts yet."
              action={
                <Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => setAddingContact(true)}>
                  Add contact
                </Button>
              }
            >
              {contacts.data?.items.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <Link to={`/contacts/${c.id}`} className="font-semibold">
                      {c.name}
                    </Link>
                    <div className="text-[12px] text-muted">{c.job_title ?? c.email ?? ""}</div>
                  </div>
                  <StatusTag status={c.status} />
                </li>
              ))}
            </LinkedList>
            <LinkedList
              title="Deals"
              count={deals.data?.total}
              empty="No deals yet."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Plus size={14} />}
                  onClick={() => openAddDeal({ organization_id: org.id, organization_name: org.name })}
                >
                  Add deal
                </Button>
              }
            >
              {deals.data?.items.map((d) => <DealRow key={d.id} deal={d} />)}
            </LinkedList>
          </>
        }
        right={
          <TimelinePanel
            useTimeline={(pages) => useOrganizationTimeline(id, pages)}
            aside="From its contacts and deals"
          />
        }
      />
      <OrganizationFormDialog open={editing} onOpenChange={setEditing} organization={org} />
      <ContactFormDialog
        open={addingContact}
        onOpenChange={setAddingContact}
        defaults={{ organization_id: org.id, organization_name: org.name }}
      />
      <DeleteDialog kind="organizations" id={deleting ? id : null} onClose={() => setDeleting(false)} onDeleted={() => navigate("/organizations")} />
    </>
  );
}
