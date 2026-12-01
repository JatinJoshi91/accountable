import { useState } from "react";
import { SearchableSelect } from "../../components/ui/SearchableSelect";
import { useOrganizationSearch } from "./api";
import { OrganizationFormDialog } from "./OrganizationForm";

type Props = {
  id?: string;
  value: number | null;
  selectedLabel: string | null;
  onChange: (id: number | null, name: string | null) => void;
  invalid?: boolean;
  placeholder?: string;
};

/** Searchable organization select with "Add new organization" inline. */
export function OrganizationPicker({ id, value, selectedLabel, onChange, invalid, placeholder = "Choose an organization" }: Props) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const { data, isFetching } = useOrganizationSearch(q, open);
  const options = (data?.items ?? []).map((o) => ({ value: o.id, label: o.name, hint: o.industry ?? undefined }));
  return (
    <>
      <SearchableSelect
        id={id}
        value={value}
        selectedLabel={selectedLabel}
        options={options}
        loading={isFetching}
        onSearch={(text) => {
          setOpen(true);
          setQ(text);
        }}
        onChange={(v) => onChange(v, v === null ? null : (options.find((o) => o.value === v)?.label ?? null))}
        placeholder={placeholder}
        addNewLabel="Add new organization"
        onAddNew={(typed) => setAdding(typed)}
        invalid={invalid}
      />
      <OrganizationFormDialog
        open={adding !== null}
        onOpenChange={(o) => !o && setAdding(null)}
        initialName={adding ?? ""}
        onSaved={(org) => onChange(org.id, org.name)}
      />
    </>
  );
}
