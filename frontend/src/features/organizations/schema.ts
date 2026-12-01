import { z } from "zod";

const optional = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters`);

export function isWebsite(value: string): boolean {
  if (!value.trim()) return true;
  const withScheme = value.includes("://") ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname.includes(".");
  } catch {
    return false;
  }
}

export const organizationSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(200, "Keep it under 200 characters"),
  website: optional(500).refine(isWebsite, "Enter a website address such as acme.com"),
  industry: optional(200),
  notes: optional(5000),
});

export type OrganizationFormValues = z.infer<typeof organizationSchema>;
