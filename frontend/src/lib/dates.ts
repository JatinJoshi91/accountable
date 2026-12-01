/**
 * Dates travel as "YYYY-MM-DD" and date-times as "YYYY-MM-DDTHH:MM:SS", both local
 * with no timezone. They are never parsed as UTC, so nothing shifts by a day.
 */
import { addDays, differenceInCalendarDays, format, isSameYear } from "date-fns";

export function parseDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function parseDateTime(iso: string): Date {
  const [datePart, timePart = "00:00:00"] = iso.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm, ss] = timePart.split(":").map((x) => Number(x.slice(0, 2)));
  return new Date(y, m - 1, d, hh || 0, mm || 0, ss || 0);
}

export function toIsoDate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function toIsoDateTime(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm:ss");
}

/** The value of an <input type="datetime-local">. */
export function toDateTimeInput(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

export function todayIso(now: Date = new Date()): string {
  return toIsoDate(now);
}

export function addDaysIso(iso: string, days: number): string {
  return toIsoDate(addDays(parseDate(iso), days));
}

/** "6 Mar 2027" */
export function formatDate(iso: string): string {
  return format(parseDate(iso), "d MMM yyyy");
}

/** "6 Mar", with the year when it isn't this year. */
export function formatDateShort(iso: string, now: Date = new Date()): string {
  const date = parseDate(iso);
  return isSameYear(date, now) ? format(date, "d MMM") : format(date, "d MMM yyyy");
}

/** "Today, 11:42", "Yesterday, 16:20", "28 Nov, 11:30" or "28 Nov 2025, 11:30". */
export function formatWhen(iso: string, now: Date = new Date()): string {
  const date = parseDateTime(iso);
  const time = format(date, "HH:mm");
  const days = differenceInCalendarDays(now, date);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return `${isSameYear(date, now) ? format(date, "d MMM") : format(date, "d MMM yyyy")}, ${time}`;
}

/** "Nov 2026" from "2026-11" */
export function formatMonth(month: string, style: "short" | "letter" | "long" = "short"): string {
  const date = parseDate(`${month}-01`);
  if (style === "letter") return format(date, "MMMMM");
  if (style === "long") return format(date, "MMMM yyyy");
  return format(date, "MMM");
}
