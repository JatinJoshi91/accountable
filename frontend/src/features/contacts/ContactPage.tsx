import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { DeleteDialog } from "../../components/DeleteDialog";
import { PageHeader } from "../../components/layout/PageHeader";
import { Details, LinkedList, NotFound, RecordLayout } from "../../components/layout/RecordLayout";
import { Button } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { StatusTag } from "../../components/ui/Tag";
import { TimelinePanel } from "../activities/TimelinePanel";
import { useDealSearch } from "../deals/api";
import { useDealDialogs } from "../deals/DealDialogs";
import { DealRow } from "../deals/DealRows";
import { useContact, useContactTimeline } from "./api";
import { ContactFormDialog } from "./ContactForm";

export function ContactPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { data: contact, isError } = useContact(id);
  const deals = useDealSearch({ contact_id: id, page_size: 100 });
  const { openAddDeal } = useDealDialogs();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (isError) return <NotFound what="Contact" back="/contacts" backLabel="Back to contacts" />;
  if (!contact) return null;

  return (
    <>
      <PageHeader
        title={contact.name}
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
      >
        <StatusTag status={contact.status} />
      </PageHeader>
      <RecordLayout
        left={
          <>
            <Panel className="px-6 py-5">
              <Details
                rows={[
                  [
                    "Organization",
                    contact.organization_id && <Link to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</Link>,
                  ],
                  ["Job title", contact.job_title],
                  ["Email", contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>],
                  ["Phone", contact.phone && <span className="num text-[13px]">{contact.phone}</span>],
                ]}
              />
            </Panel>
            <LinkedList
              title="Deals"
              count={deals.data?.total}
              empty="Not the main contact on any deal."
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Plus size={14} />}
                  onClick={() =>
                    openAddDeal({
                      contact_id: contact.id,
                      contact_name: contact.name,
                      organization_id: contact.organization_id,
                      organization_name: contact.organization_name,
                    })
                  }
                >
                  Add deal
                </Button>
              }
            >
              {deals.data?.items.map((d) => <DealRow key={d.id} deal={d} showOrganization />)}
            </LinkedList>
          </>
        }
        right={<TimelinePanel useTimeline={(pages) => useContactTimeline(id, pages)} link={{ contact_id: id }} hide="contact" />}
      />
      <ContactFormDialog open={editing} onOpenChange={setEditing} contact={contact} />
      <DeleteDialog kind="contacts" id={deleting ? id : null} onClose={() => setDeleting(false)} onDeleted={() => navigate("/contacts")} />
    </>
  );
}
