/** A UK calendar day, "2026-12-31". */
export type Day = string;

/** A UK wall-clock moment. The engine never reads a clock: callers pass this in. */
export interface Moment {
  day: Day;
  /** Minutes after midnight. */
  minutes: number;
}

export type Holidays = ReadonlySet<Day>;

const DAY_MS = 86_400_000;
const NOON = 12 * 60;

const toMs = (day: Day): number => Date.parse(`${day}T00:00:00Z`);
const fromMs = (ms: number): Day => new Date(ms).toISOString().slice(0, 10);

export function isDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(toMs(value)) && fromMs(toMs(value)) === value;
}

/** The wall-clock moment in the UK at a given instant. */
export function ukMoment(instant: Date): Moment {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    dateStyle: "short",
    timeStyle: "short",
    hourCycle: "h23",
  }).format(instant);
  const [day = "", time = ""] = parts.split(", ");
  const [hours = "0", minutes = "0"] = time.split(":");
  return { day, minutes: Number(hours) * 60 + Number(minutes) };
}

export const addDays = (day: Day, count: number): Day => fromMs(toMs(day) + count * DAY_MS);
export const daysBetween = (from: Day, to: Day): number => Math.round((toMs(to) - toMs(from)) / DAY_MS);

export function addMonths(day: Day, count: number, dayOfMonth = Number(day.slice(8))): Day {
  const first = new Date(`${day.slice(0, 7)}-01T00:00:00Z`);
  first.setUTCMonth(first.getUTCMonth() + count);
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(dayOfMonth, lastDay));
  return fromMs(first.getTime());
}

export function isWorkingDay(day: Day, holidays: Holidays): boolean {
  const weekday = new Date(toMs(day)).getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.has(day);
}

/** Move forward by working days. Zero gives the same day, or the next working day if it isn't one. */
export function addWorkingDays(day: Day, count: number, holidays: Holidays): Day {
  let current = day;
  while (!isWorkingDay(current, holidays)) current = addDays(current, 1);
  for (let left = count; left > 0; left--) {
    do current = addDays(current, 1);
    while (!isWorkingDay(current, holidays));
  }
  return current;
}

/**
 * When member banks receive a Death Notification Service form: by 4 pm on this day.
 * Its published table comes down to one rule. A form counts from the next working morning
 * (the same day if sent before noon), and arrives one working day later.
 */
export function notificationArrives(sent: Moment, holidays: Holidays): Day {
  const countsToday = isWorkingDay(sent.day, holidays) && sent.minutes < NOON;
  const countsFrom = countsToday ? sent.day : addWorkingDays(addDays(sent.day, 1), 0, holidays);
  return addWorkingDays(countsFrom, 1, holidays);
}
