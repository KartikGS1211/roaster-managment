// Date-only helpers. Every date is a 'YYYY-MM-DD' string and all arithmetic is done
// in UTC, so the machine's time zone can never shift a date (AGENTS.md rule 6).

import type { DateString, MonthString, Weekday } from "./types";

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function pad(n: number, width = 2): string {
  return String(n).padStart(width, "0");
}

/** Parses 'YYYY-MM-DD' to UTC-midnight milliseconds. Throws on malformed or impossible dates. */
function toUtcMs(date: DateString): number {
  const m = DATE_RE.exec(date);
  if (!m) throw new Error(`Invalid date "${date}": expected YYYY-MM-DD`);
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(year, month - 1, day);
  // Date.UTC silently rolls over (e.g. Feb 30 → Mar 2); reject those.
  if (fromUtcMs(ms) !== date) throw new Error(`Invalid date "${date}": no such calendar day`);
  return ms;
}

function fromUtcMs(ms: number): DateString {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function parseMonth(month: MonthString): { year: number; month: number } {
  const m = MONTH_RE.exec(month);
  const monthNum = m ? Number(m[2]) : 0;
  if (!m || monthNum < 1 || monthNum > 12) throw new Error(`Invalid month "${month}": expected YYYY-MM`);
  return { year: Number(m[1]), month: monthNum };
}

/** True for a real calendar date written as 'YYYY-MM-DD' (rejects '2027-02-30', '2027-1-5'). */
export function isValidDateString(value: string): boolean {
  try {
    toUtcMs(value);
    return true;
  } catch {
    return false;
  }
}

/** Every date of the month, in order. */
export function getDatesInMonth(month: MonthString): DateString[] {
  const { year, month: m } = parseMonth(month);
  const daysInMonth = new Date(Date.UTC(year, m, 0)).getUTCDate(); // day 0 of next month = last day
  return Array.from({ length: daysInMonth }, (_, i) => `${pad(year, 4)}-${pad(m)}-${pad(i + 1)}`);
}

/** Day of week, 0 = Sunday … 6 = Saturday. */
export function getWeekday(date: DateString): Weekday {
  return new Date(toUtcMs(date)).getUTCDay() as Weekday;
}

export function isSunday(date: DateString): boolean {
  return getWeekday(date) === 0;
}

/**
 * The month's dates grouped into calendar weeks running Monday to Sunday.
 * Edge weeks are partial: they only contain dates inside the month.
 */
export function getWeeksInMonth(month: MonthString): DateString[][] {
  const weeks: DateString[][] = [];
  let current: DateString[] = [];
  for (const date of getDatesInMonth(month)) {
    if (getWeekday(date) === 1 && current.length > 0) {
      weeks.push(current);
      current = [];
    }
    current.push(date);
  }
  if (current.length > 0) weeks.push(current);
  return weeks;
}

/** True when from <= date <= to (inclusive on both ends). */
export function isDateInRange(date: DateString, from: DateString, to: DateString): boolean {
  const [d, f, t] = [toUtcMs(date), toUtcMs(from), toUtcMs(to)];
  if (f > t) throw new Error(`Invalid range: "${from}" is after "${to}"`);
  return d >= f && d <= t;
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const MONTH_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2027-01" → "January 2027". Throws on an invalid month. */
export function formatMonth(month: MonthString): string {
  const first = getDatesInMonth(month)[0];
  return `${MONTH_LONG[Number(first.slice(5, 7)) - 1]} ${first.slice(0, 4)}`;
}

/** Human-friendly date for messages, e.g. "Sun 14 Dec". */
export function formatDisplayDate(date: DateString): string {
  const d = new Date(toUtcMs(date));
  return `${WEEKDAY_SHORT[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH_SHORT[d.getUTCMonth()]}`;
}

/** Moves a date by n whole days (n may be negative). */
export function addDays(date: DateString, n: number): DateString {
  if (!Number.isInteger(n)) throw new Error(`addDays expects a whole number of days, got ${n}`);
  return fromUtcMs(toUtcMs(date) + n * DAY_MS);
}
