import { z } from "zod";
import { dollarsToCents } from "../../lib/money";
import { STAGE_KEYS, type Stage } from "../../lib/stages";

export const MAX_VALUE_CENTS = 100_000_000_000;

/**
 * The deal form. The organization is required when adding, and when editing while
 * the deal still has one; an orphaned deal can be saved without (C2).
 */
export function dealSchema(requireOrganization: boolean) {
  return z.object({
    name: z.string().trim().min(1, "Enter a name").max(200, "Keep it under 200 characters"),
    organization_id: requireOrganization
      ? z.number({ message: "Choose an organization" }).nullable().refine((v) => v !== null, "Choose an organization")
      : z.number().nullable(),
    contact_id: z.number().nullable(),
    stage: z.enum(STAGE_KEYS as [Stage, ...Stage[]]),
    value: z
      .string()
      .trim()
      .min(1, "Enter a value")
      .refine((v) => dollarsToCents(v) !== null, "Enter an amount in dollars, such as 12500")
      .refine((v) => (dollarsToCents(v) ?? 0) <= MAX_VALUE_CENTS, "Keep it under US$1 billion"),
    probability: z
      .string()
      .trim()
      .regex(/^\d{1,3}$/, "Enter a whole number from 0 to 100")
      .refine((v) => Number(v) <= 100, "Enter a whole number from 0 to 100"),
    close_date: z.string().min(1, "Enter a close date"),
  });
}

export type DealFormValues = z.infer<ReturnType<typeof dealSchema>>;
