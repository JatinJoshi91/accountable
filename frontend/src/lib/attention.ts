/** Late deals and overdue or upcoming follow-ups, by the same rules as the backend. */
import { addDaysIso } from "./dates";
import { isClosed, type Stage } from "./stages";

export const UPCOMING_DAYS = 7;

export function isLate(deal: { stage: Stage; close_date: string }, today: string): boolean {
  return !isClosed(deal.stage) && deal.close_date < today;
}

type FollowUp = { follow_up_date: string | null; follow_up_done: boolean };

export function isOverdue(a: FollowUp, today: string): boolean {
  return a.follow_up_date !== null && !a.follow_up_done && a.follow_up_date < today;
}

export function isUpcoming(a: FollowUp, today: string): boolean {
  return (
    a.follow_up_date !== null &&
    !a.follow_up_done &&
    a.follow_up_date >= today &&
    a.follow_up_date <= addDaysIso(today, UPCOMING_DAYS)
  );
}
