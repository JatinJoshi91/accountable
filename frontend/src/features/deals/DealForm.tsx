import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { Deal } from "../../api/types";
import { Button } from "../../components/ui/Button";
import { Field, inputClass } from "../../components/ui/Field";
import { showServerError } from "../../lib/forms";
import { centsToDollars, dollarsToCents, expectedCents, usd } from "../../lib/money";
import { isClosed, STAGES, type Stage } from "../../lib/stages";
import { todayIso } from "../../lib/dates";
import { ContactPicker } from "../contacts/ContactPicker";
import { OrganizationPicker } from "../organizations/OrganizationPicker";
import type { DealInput } from "./api";
import { dealSchema, type DealFormValues } from "./schema";
import { fieldsForStage } from "./stageChange";

export type DealDefaults = {
  stage?: Stage;
  organization_id?: number | null;
  organization_name?: string | null;
  contact_id?: number | null;
  contact_name?: string | null;
};

type Props = {
  deal?: Deal;
  defaults?: DealDefaults;
  onCancel: () => void;
  onSubmit: (data: DealInput) => Promise<void>;
};

const FIELDS = ["name", "organization_id", "contact_id", "stage", "value", "probability", "close_date"];

export function DealForm({ deal, defaults, onCancel, onSubmit }: Props) {
  // An orphaned deal (its organization was deleted) can be saved without one.
  const requireOrganization = !deal || deal.organization_id !== null;
  const schema = useMemo(() => dealSchema(requireOrganization), [requireOrganization]);
  const today = todayIso();
  const initialStage: Stage = deal?.stage ?? defaults?.stage ?? "new";
  const [orgName, setOrgName] = useState(deal?.organization_name ?? defaults?.organization_name ?? null);
  const [contactName, setContactName] = useState(deal?.contact_name ?? defaults?.contact_name ?? null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    setError,
    watch,
    formState: { errors, isValid, isSubmitting },
  } = useForm<DealFormValues>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: {
      name: deal?.name ?? "",
      organization_id: deal ? deal.organization_id : (defaults?.organization_id ?? null),
      contact_id: deal ? deal.contact_id : (defaults?.contact_id ?? null),
      stage: initialStage,
      value: deal ? centsToDollars(deal.value_cents) : "",
      probability: String(deal?.probability ?? fieldsForStage(initialStage, today).probability),
      close_date: deal?.close_date ?? fieldsForStage(initialStage, today).close_date ?? "",
    },
  });

  const orgId = watch("organization_id");
  const value = dollarsToCents(watch("value") ?? "");
  const probability = Number(watch("probability"));
  const expected = value !== null && !Number.isNaN(probability) ? expectedCents(value, probability) : null;

  const submit = handleSubmit(async (v) => {
    try {
      await onSubmit({
        name: v.name.trim(),
        organization_id: v.organization_id,
        contact_id: v.contact_id,
        stage: v.stage,
        value_cents: dollarsToCents(v.value)!,
        probability: Number(v.probability),
        close_date: v.close_date,
      });
    } catch (err) {
      showServerError(err, setError, FIELDS, { value_cents: "value" });
    }
  });

  // The close date as it was before picking Won or Lost filled in today, so picking an
  // open stage again puts it back. Typing a date forgets it.
  const closeBeforeFill = useRef<string | null>(null);

  function onStagePicked(stage: Stage) {
    // Back on the deal's saved stage there's no stage change, so its saved probability
    // and close date stand, whether that stage is open or closed.
    const backToSaved = !!deal && stage === deal.stage;
    const fields = backToSaved ? { probability: String(deal.probability) } : fieldsForStage(stage, today);
    setValue("probability", fields.probability, { shouldValidate: true });
    if (fields.close_date) {
      closeBeforeFill.current ??= getValues("close_date");
      setValue("close_date", fields.close_date, { shouldValidate: true });
    } else if ((backToSaved || !isClosed(stage)) && closeBeforeFill.current !== null) {
      setValue("close_date", closeBeforeFill.current, { shouldValidate: true });
      closeBeforeFill.current = null;
    }
  }

  const stageField = register("stage");
  const closeField = register("close_date");
  return (
    <form onSubmit={(e) => {
        e.stopPropagation();
        void submit(e);
      }} className="flex flex-col gap-4" noValidate>
      <Field label="Name" htmlFor="deal-name" error={errors.name?.message}>
        <input id="deal-name" autoFocus className={inputClass} aria-invalid={!!errors.name} {...register("name")} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field
          label="Organization"
          htmlFor="deal-org"
          error={errors.organization_id?.message}
          hint={
            !requireOrganization && orgId === null && deal?.former_organization_name
              ? `No organization (was ${deal.former_organization_name})`
              : undefined
          }
        >
          <Controller
            control={control}
            name="organization_id"
            render={({ field }) => (
              <OrganizationPicker
                id="deal-org"
                value={field.value}
                selectedLabel={orgName}
                invalid={!!errors.organization_id}
                placeholder={requireOrganization ? "Choose an organization" : "No organization"}
                onChange={(id, name) => {
                  field.onChange(id);
                  setOrgName(name);
                }}
              />
            )}
          />
        </Field>
        <Field label="Main contact" htmlFor="deal-contact" error={errors.contact_id?.message} hint="Optional">
          <Controller
            control={control}
            name="contact_id"
            render={({ field }) => (
              <ContactPicker
                id="deal-contact"
                value={field.value}
                selectedLabel={contactName}
                organizationId={orgId}
                organizationName={orgName}
                onChange={(id, name) => {
                  field.onChange(id);
                  setContactName(name);
                }}
              />
            )}
          />
        </Field>
        <Field label="Stage" htmlFor="deal-stage" error={errors.stage?.message}>
          <select
            id="deal-stage"
            className={inputClass}
            {...stageField}
            onChange={(e) => {
              stageField.onChange(e);
              onStagePicked(e.target.value as Stage);
            }}
          >
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Close date" htmlFor="deal-close" error={errors.close_date?.message}>
          <input id="deal-close" type="date" className={inputClass} aria-invalid={!!errors.close_date}
            {...closeField}
            onChange={(e) => {
              closeBeforeFill.current = null;
              return closeField.onChange(e);
            }}
          />
        </Field>
        <Field label="Value (US$)" htmlFor="deal-value" error={errors.value?.message}>
          <input id="deal-value" inputMode="decimal" placeholder="12500" className={`${inputClass} num`} aria-invalid={!!errors.value} {...register("value")} />
        </Field>
        <Field
          label="Probability (%)"
          htmlFor="deal-probability"
          error={errors.probability?.message}
          hint={expected !== null && value !== null ? `Expected ${usd(expected)}` : undefined}
        >
          <input
            id="deal-probability"
            inputMode="numeric"
            className={`${inputClass} num`}
            aria-invalid={!!errors.probability}
            {...register("probability")}
          />
        </Field>
      </div>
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
