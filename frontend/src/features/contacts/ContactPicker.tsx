import { useState } from "react";
import { SearchableSelect, type Option } from "../../components/ui/SearchableSelect";
import { useContactSearch } from "./api";
import { ContactFormDialog } from "./ContactForm";

type Props = {
  id?: string;
  value: number | null;
  selectedLabel: string | null;
  onChange: (id: number | null, name: string | null) => void;
  /** The deal's organization: its contacts are listed first (C9). */
  organizationId: number | null;
  organizationName: string | null;
};

export function ContactPicker({ id, value, selectedLabel, onChange, organizationId, organizationName }: Props) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const atOrg = useContactSearch({ q, organization_id: organizationId }, open && organizationId !== null);
  const everyone = useContactSearch({ q }, open);

  const first: Option[] =
    organizationId !== null
      ? (atOrg.data?.items ?? []).map((c) => ({
          value: c.id,
          label: c.name,
          hint: c.job_title ?? undefined,
          group: `At ${organizationName ?? "this organization"}`,
        }))
      : [];
  const seen = new Set(first.map((o) => o.value));
  const rest: Option[] = (everyone.data?.items ?? [])
    .filter((c) => !seen.has(c.id))
    .map((c) => ({
      value: c.id,
      label: c.name,
      hint: c.organization_name ?? undefined,
      group: first.length ? "Everyone else" : undefined,
    }));
  const options = [...first, ...rest];

  const [first_name, ...last] = (adding ?? "").trim().split(/\s+/);
  return (
    <>
      <SearchableSelect
        id={id}
        value={value}
        selectedLabel={selectedLabel}
        options={options}
        loading={atOrg.isFetching || everyone.isFetching}
        onSearch={(text) => {
          setOpen(true);
          setQ(text);
        }}
        onChange={(v) => onChange(v, v === null ? null : (options.find((o) => o.value === v)?.label ?? null))}
        placeholder="No main contact"
        addNewLabel="Add new contact"
        onAddNew={(typed) => setAdding(typed)}
      />
      <ContactFormDialog
        open={adding !== null}
        onOpenChange={(o) => !o && setAdding(null)}
        defaults={{ first_name: [first_name, ...last].join(" "), organization_id: organizationId, organization_name: organizationName }}
        onSaved={(c) => onChange(c.id, c.name)}
      />
    </>
  );
}
