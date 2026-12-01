import { isLate, isOverdue, isUpcoming } from "./attention";

const today = "2026-11-30";

test("late: open deals with a close date before today", () => {
  expect(isLate({ stage: "proposal", close_date: "2026-11-29" }, today)).toBe(true);
  expect(isLate({ stage: "proposal", close_date: "2026-11-30" }, today)).toBe(false);
  expect(isLate({ stage: "new", close_date: "2026-12-01" }, today)).toBe(false);
  expect(isLate({ stage: "won", close_date: "2026-01-01" }, today)).toBe(false);
  expect(isLate({ stage: "lost", close_date: "2026-01-01" }, today)).toBe(false);
});

const fu = (date: string | null, done = false) => ({ follow_up_date: date, follow_up_done: done });

test("overdue: open follow-ups dated before today", () => {
  expect(isOverdue(fu("2026-11-29"), today)).toBe(true);
  expect(isOverdue(fu("2026-11-30"), today)).toBe(false);
  expect(isOverdue(fu("2026-11-29", true), today)).toBe(false);
  expect(isOverdue(fu(null), today)).toBe(false);
});

test("upcoming: today to day 7, not day 8", () => {
  expect(isUpcoming(fu("2026-11-30"), today)).toBe(true);
  expect(isUpcoming(fu("2026-12-07"), today)).toBe(true);
  expect(isUpcoming(fu("2026-12-08"), today)).toBe(false);
  expect(isUpcoming(fu("2026-11-29"), today)).toBe(false);
  expect(isUpcoming(fu("2026-12-03", true), today)).toBe(false);
});
