import { addDaysIso, formatDate, formatDateShort, formatMonth, formatWhen, parseDate, parseDateTime, todayIso, toIsoDate } from "./dates";

test("plain dates are local and never shift", () => {
  const d = parseDate("2026-03-01");
  expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 2, 1]);
  expect(toIsoDate(d)).toBe("2026-03-01");
  expect(formatDate("2026-12-31")).toBe("31 Dec 2026");
  expect(formatDate("2027-01-01")).toBe("1 Jan 2027");
});

test("date-times are local", () => {
  const d = parseDateTime("2026-11-30T23:59:00");
  expect([d.getDate(), d.getHours(), d.getMinutes()]).toEqual([30, 23, 59]);
});

test("short dates leave out this year", () => {
  const now = new Date(2026, 10, 30, 10);
  expect(formatDateShort("2026-03-06", now)).toBe("6 Mar");
  expect(formatDateShort("2027-03-06", now)).toBe("6 Mar 2027");
});

test("when: today, yesterday, then dates", () => {
  const now = new Date(2026, 10, 30, 10);
  expect(formatWhen("2026-11-30T09:03:00", now)).toBe("Today, 09:03");
  expect(formatWhen("2026-11-29T16:20:00", now)).toBe("Yesterday, 16:20");
  expect(formatWhen("2026-11-28T11:30:00", now)).toBe("28 Nov, 11:30");
  expect(formatWhen("2025-11-28T11:30:00", now)).toBe("28 Nov 2025, 11:30");
});

test("adding days crosses months, years and leap days", () => {
  expect(addDaysIso("2026-11-30", 1)).toBe("2026-12-01");
  expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
  expect(addDaysIso("2028-02-28", 1)).toBe("2028-02-29");
  expect(addDaysIso("2026-03-29", 7)).toBe("2026-04-05"); // across a clock change in many places
});

test("today uses the local date", () => {
  expect(todayIso(new Date(2026, 0, 1, 0, 5))).toBe("2026-01-01");
  expect(todayIso(new Date(2026, 11, 31, 23, 55))).toBe("2026-12-31");
});

test("months", () => {
  expect(formatMonth("2026-11")).toBe("Nov");
  expect(formatMonth("2026-11", "letter")).toBe("N");
  expect(formatMonth("2026-11", "long")).toBe("November 2026");
});
