import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, Phone, StickyNote } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import type { Activity } from "../../api/types";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Field, inputClass } from "../../components/ui/Field";
import { notify } from "../../components/ui/Toaster";
import { parseDateTime, toDateTimeInput, toIsoDateTime } from "../../lib/dates";
import { showServerError } from "../../lib/forms";
import { useSaveActivity } from "./api";

export const TYPES = [
  { value: "note", label: "Note", icon: StickyNote },
  { value: "call", label: "Call", icon: Phone },
  { value: "email", label: "Email", icon: Mail },
] as const;

const schema = z.object({
  type: z.enum(["note", "call", "email"]),
  description: z.string().trim().min(1, "Enter what happened").max(5000, "Keep it under 5,000 characters"),
  occurred_at: z.string().min(1, "Enter when it happened"),
  follow_up_date: z.string(),
});

type Values = z.infer<typeof schema>;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where it's logged, for a new activity. */
  link?: { contact_id?: number; deal_id?: number };
  activity?: Activity;
};

export function ActivityFormDialog({ open, onOpenChange, link, activity }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={activity ? "Edit activity" : "Log activity"}>
      {open && <ActivityForm link={link} activity={activity} onDone={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function ActivityForm({ link, activity, onDone }: { link?: Props["link"]; activity?: Activity; onDone: () => void }) {
  const save = useSaveActivity();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: {
      type: activity && activity.type !== "stage_change" ? activity.type : "note",
      description: activity?.description ?? "",
      occurred_at: toDateTimeInput(activity ? parseDateTime(activity.occurred_at) : new Date()),
      follow_up_date: activity?.follow_up_date ?? "",
    },
  });

  const submit = handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        id: activity?.id,
        data: {
          type: v.type,
          description: v.description.trim(),
          occurred_at: toIsoDateTime(parseDateTime(v.occurred_at)),
          follow_up_date: v.follow_up_date || null,
          ...(activity ? {} : link),
        },
      });
      notify.success(activity ? "Activity saved" : "Activity logged");
      onDone();
    } catch (err) {
      showServerError(err, setError, ["type", "description", "occurred_at", "follow_up_date"]);
    }
  });

  return (
    <form
      onSubmit={(e) => {
        e.stopPropagation();
        void submit(e);
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <div role="radiogroup" aria-label="Type" className="flex w-fit gap-1 rounded-lg bg-tint p-1">
            {TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={field.value === t.value}
                onClick={() => field.onChange(t.value)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-semibold ${field.value === t.value ? "bg-white text-ink shadow-panel" : "text-muted hover:text-ink"}`}
              >
                <t.icon size={14} />
                {t.label}
              </button>
            ))}
          </div>
        )}
      />
      <Field label="Description" htmlFor="activity-description" error={errors.description?.message}>
        <textarea
          id="activity-description"
          rows={3}
          autoFocus
          className={inputClass}
          aria-invalid={!!errors.description}
          {...register("description")}
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="When" htmlFor="activity-when" error={errors.occurred_at?.message}>
          <input id="activity-when" type="datetime-local" className={inputClass} {...register("occurred_at")} />
        </Field>
        <Field label="Follow-up date" htmlFor="activity-follow-up" error={errors.follow_up_date?.message} hint="Optional">
          <input id="activity-follow-up" type="date" className={inputClass} {...register("follow_up_date")} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!isValid || isSubmitting}>
          {activity ? "Save" : "Log activity"}
        </Button>
      </div>
    </form>
  );
}
