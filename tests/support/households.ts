import * as fc from "fast-check";
import { addDays, type Day } from "../../engine/calendar.ts";
import type { Confirmation, PlanInput } from "../../engine/order.ts";
import { CATEGORIES } from "../../engine/triage.ts";
import type { Bill, Category, Interval } from "../../engine/types.ts";

/** GOV.UK bank holidays for England and Wales over the period the tests cover. */
export const HOLIDAYS: ReadonlySet<Day> = new Set([
  "2026-12-25",
  "2026-12-28",
  "2027-01-01",
  "2027-03-26",
  "2027-03-29",
  "2027-05-03",
  "2027-05-31",
  "2027-08-30",
  "2027-12-27",
  "2027-12-28",
]);

const START = "2026-12-01";
const day = (from: number, to: number): fc.Arbitrary<Day> =>
  fc.integer({ min: from, max: to }).map((offset) => addDays(START, offset));

const interval = fc.constantFrom<Interval>(
  "weekly",
  "four-weekly",
  "monthly",
  "quarterly",
  "yearly",
  "unknown",
);
const category = fc.constantFrom(...(Object.keys(CATEGORIES) as Category[]));

export const bill = (today: Day, id: string): fc.Arbitrary<Bill> =>
  fc
    .record({
      interval,
      category,
      pence: fc.integer({ min: 100, max: 250_000 }),
      wait: fc.integer({ min: 0, max: 45 }),
    })
    .map(({ wait, ...rest }) => ({
      ...rest,
      id,
      payee: id.toUpperCase(),
      kind: "direct-debit",
      nextDue: addDays(today, wait),
      seen: [],
      priority: CATEGORIES[rest.category].priority,
      reason: CATEGORIES[rest.category].reason,
      source: CATEGORIES[rest.category].source,
    }));

const confirmation = (today: Day): fc.Arbitrary<Confirmation | undefined> =>
  fc.option(
    fc.record({
      state: fc.constantFrom("confirmed", "pending", "declined", "expired"),
      paidFrom: fc.integer({ min: 0, max: 40 }).map((offset) => addDays(today, offset)),
      from: fc.constantFrom("company", "her"),
    }) as fc.Arbitrary<Confirmation>,
    { nil: undefined },
  );

export const household: fc.Arbitrary<PlanInput> = day(0, 330).chain((today) =>
  fc.integer({ min: 0, max: 9 }).chain((count) => {
    const ids = Array.from({ length: count }, (_, index) => `bill-${index}`);
    return fc.record({
      now: fc.record({ day: fc.constant(today), minutes: fc.integer({ min: 0, max: 1439 }) }),
      account: fc.constant("sole" as const),
      bills: fc.tuple(...ids.map((id) => bill(today, id))),
      route: fc.constantFrom("direct" as const, "notification-service" as const),
      bankPaysBills: fc.constantFrom(null, "barclays-pays" as const),
      leadDays: fc
        .tuple(...ids.map(() => fc.integer({ min: 0, max: 15 })))
        .map((days) => Object.fromEntries(ids.map((id, index) => [id, days[index] ?? 0]))),
      confirmations: fc
        .tuple(...ids.map(() => confirmation(today)))
        .map((all) => Object.fromEntries(ids.map((id, index) => [id, all[index]]))),
      holidays: fc.constant(HOLIDAYS),
    });
  }),
);
