import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { Contact, ContactStatus } from "../../api/types";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Field, inputClass } from "../../components/ui/Field";
import { STATUS_LABELS } from "../../components/ui/Tag";
import { notify } from "../../components/ui/Toaster";
import { blank, showServerError } from "../../lib/forms";
import { OrganizationPicker } from "../organizations/OrganizationPicker";
import { useSaveContact } from "./api";
import { contactSchema, type ContactFormValues } from "./schema";

type Defaults = { first_name?: string; organization_id?: number | null; organization_name?: string | null };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact;
  defaults?: Defaults;
  onSaved?: (contact: Contact) => void;
};

export function ContactFormDialog({ open, onOpenChange, contact, defaults, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={contact ? "Edit contact" : "Add contact"}>
      {open && (
        <ContactForm
          contact={contact}
          defaults={defaults}
          onCancel={() => onOpenChange(false)}
          onSaved={(c) => {
            onOpenChange(false);
            onSaved?.(c);
          }}
        />
      )}
    </Dialog>
  );
}

const FIELDS = ["first_name", "last_name", "email", "phone", "job_title", "organization_id", "status"];

function ContactForm({
  contact,
  defaults,
  onCancel,
  onSaved,
}: {
  contact?: Contact;
  defaults?: Defaults;
  onCancel: () => void;
  onSaved: (c: Contact) => void;
}) {
  const save = useSaveContact();
  const [orgName, setOrgName] = useState<string | null>(contact?.organization_name ?? defaults?.organization_name ?? null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    mode: "onChange",
    defaultValues: {
      first_name: contact?.first_name ?? defaults?.first_name ?? "",
      last_name: contact?.last_name ?? "",
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      job_title: contact?.job_title ?? "",
      organization_id: contact ? contact.organization_id : (defaults?.organization_id ?? null),
      status: contact?.status ?? "lead",
    },
  });

  const onSubmit = handleSubmit(async (v) => {
    try {
      const saved = await save.mutateAsync({
        id: contact?.id,
        data: {
          first_name: v.first_name.trim(),
          last_name: blank(v.last_name),
          email: blank(v.email),
          phone: blank(v.phone),
          job_title: blank(v.job_title),
          organization_id: v.organization_id,
          status: v.status,
        },
      });
      notify.success("Contact saved");
      onSaved(saved);
    } catch (err) {
      showServerError(err, setError, FIELDS);
    }
  });

  return (
    <form onSubmit={(e) => {
        e.stopPropagation();
        void onSubmit(e);
      }} className="flex flex-col gap-4" noValidate>
      <div className="grid grid-cols-2 gap-4">
        <Field label="First name" htmlFor="contact-first" error={errors.first_name?.message}>
          <input id="contact-first" autoFocus className={inputClass} aria-invalid={!!errors.first_name} {...register("first_name")} />
        </Field>
        <Field label="Last name" htmlFor="contact-last" error={errors.last_name?.message}>
          <input id="contact-last" className={inputClass} {...register("last_name")} />
        </Field>
        <Field label="Email" htmlFor="contact-email" error={errors.email?.message}>
          <input id="contact-email" type="email" className={inputClass} aria-invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Phone" htmlFor="contact-phone" error={errors.phone?.message}>
          <input id="contact-phone" className={inputClass} {...register("phone")} />
        </Field>
        <Field label="Job title" htmlFor="contact-title" error={errors.job_title?.message}>
          <input id="contact-title" className={inputClass} {...register("job_title")} />
        </Field>
        <Field label="Status" htmlFor="contact-status" error={errors.status?.message}>
          <select id="contact-status" className={inputClass} {...register("status")}>
            {(Object.keys(STATUS_LABELS) as ContactStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Organization" htmlFor="contact-org" error={errors.organization_id?.message} hint="Optional">
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <OrganizationPicker
              id="contact-org"
              value={field.value}
              selectedLabel={orgName}
              onChange={(id, name) => {
                field.onChange(id);
                setOrgName(name);
              }}
              placeholder="No organization"
            />
          )}
        />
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
