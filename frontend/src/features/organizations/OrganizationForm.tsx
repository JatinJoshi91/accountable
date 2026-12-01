import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { Organization } from "../../api/types";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Field, inputClass } from "../../components/ui/Field";
import { notify } from "../../components/ui/Toaster";
import { blank, showServerError } from "../../lib/forms";
import { useSaveOrganization } from "./api";
import { organizationSchema, type OrganizationFormValues } from "./schema";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Organization;
  initialName?: string;
  onSaved?: (org: Organization) => void;
};

export function OrganizationFormDialog({ open, onOpenChange, organization, initialName, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={organization ? "Edit organization" : "Add organization"}>
      {open && (
        <OrganizationForm
          organization={organization}
          initialName={initialName}
          onCancel={() => onOpenChange(false)}
          onSaved={(org) => {
            onOpenChange(false);
            onSaved?.(org);
          }}
        />
      )}
    </Dialog>
  );
}

function OrganizationForm({
  organization,
  initialName,
  onCancel,
  onSaved,
}: {
  organization?: Organization;
  initialName?: string;
  onCancel: () => void;
  onSaved: (org: Organization) => void;
}) {
  const save = useSaveOrganization();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm<OrganizationFormValues>({
    resolver: zodResolver(organizationSchema),
    mode: "onChange",
    defaultValues: {
      name: organization?.name ?? initialName ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });

  const onSubmit = handleSubmit(async (v) => {
    try {
      const org = await save.mutateAsync({
        id: organization?.id,
        data: { name: v.name.trim(), website: blank(v.website), industry: blank(v.industry), notes: blank(v.notes) },
      });
      notify.success("Organization saved");
      onSaved(org);
    } catch (err) {
      showServerError(err, setError, ["name", "website", "industry", "notes"]);
    }
  });

  return (
    <form onSubmit={(e) => {
        e.stopPropagation();
        void onSubmit(e);
      }} className="flex flex-col gap-4" noValidate>
      <Field label="Name" htmlFor="org-name" error={errors.name?.message}>
        <input id="org-name" autoFocus className={inputClass} aria-invalid={!!errors.name} {...register("name")} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Website" htmlFor="org-website" error={errors.website?.message}>
          <input id="org-website" className={inputClass} placeholder="acme.com" aria-invalid={!!errors.website} {...register("website")} />
        </Field>
        <Field label="Industry" htmlFor="org-industry" error={errors.industry?.message}>
          <input id="org-industry" className={inputClass} aria-invalid={!!errors.industry} {...register("industry")} />
        </Field>
      </div>
      <Field label="Notes" htmlFor="org-notes" error={errors.notes?.message}>
        <textarea id="org-notes" rows={3} className={inputClass} aria-invalid={!!errors.notes} {...register("notes")} />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={!isValid || isSubmitting}>
          Save
        </Button>
      </div>
    </form>
  );
}
