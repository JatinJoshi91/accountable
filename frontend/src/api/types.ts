/** Response types shared by more than one feature. */
import type { Stage } from "../lib/stages";

export type Page<T> = { items: T[]; total: number; page: number; page_size: number };

export type ContactStatus = "lead" | "qualified" | "customer";

export type Organization = {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  deal_count: number;
  open_deal_count: number;
  open_value_cents: number;
  created_at: string;
  updated_at: string;
};

export type Contact = {
  id: number;
  first_name: string;
  last_name: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: ContactStatus;
  created_at: string;
  updated_at: string;
};

export type Deal = {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  former_organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  expected_cents: number;
  close_date: string;
  position: number;
  late: boolean;
  created_at: string;
  updated_at: string;
};

export type ActivityType = "note" | "call" | "email" | "stage_change";

export type Activity = {
  id: number;
  type: ActivityType;
  description: string | null;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  from_stage: Stage | null;
  to_stage: Stage | null;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  deal_stage: Stage | null;
  overdue: boolean;
  upcoming: boolean;
  created_at: string;
  updated_at: string;
};

export type DeleteImpact = { name: string; contacts?: number; deals?: number; activities?: number };

export type ColumnStats = {
  stage: Stage;
  label: string;
  probability: number;
  count: number;
  value_cents: number;
  expected_cents: number;
};

export type OpenTotals = { count: number; value_cents: number; expected_cents: number; late: number };
