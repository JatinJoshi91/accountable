import { z } from "zod";

const optional = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters`);

export const contactSchema = z.object({
  first_name: z.string().trim().min(1, "Enter a first name").max(200, "Keep it under 200 characters"),
  last_name: optional(200),
  email: z
    .string()
    .trim()
    .max(320)
    .refine((v) => v === "" || z.email().safeParse(v).success, "Enter an email address such as ada@acme.com"),
  phone: optional(100),
  job_title: optional(200),
  organization_id: z.number().nullable(),
  status: z.enum(["lead", "qualified", "customer"]),
});

export type ContactFormValues = z.infer<typeof contactSchema>;
