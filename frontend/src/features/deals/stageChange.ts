import { isClosed, stageInfo, type Stage } from "../../lib/stages";

/**
 * Picking a new stage in the form fills in its usual probability, and today's date
 * for Won or Lost, straight away (business rule 1, D5). Either can be changed before saving.
 */
export function fieldsForStage(stage: Stage, today: string): { probability: string; close_date?: string } {
  const fields: { probability: string; close_date?: string } = { probability: String(stageInfo(stage).probability) };
  if (isClosed(stage)) fields.close_date = today;
  return fields;
}

/** "Cold-chain monitoring moved to Negotiation. Probability set to 75%." */
export function stageToast(dealName: string, stage: Stage, probability: number): string {
  return `${dealName} moved to ${stageInfo(stage).label}. Probability set to ${probability}%.`;
}
