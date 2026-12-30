import assert from "node:assert/strict";
import { test } from "node:test";
import * as fc from "fast-check";
import { addDays, type Day } from "../../engine/calendar.ts";
import { makePlan, type Plan, type PlanInput } from "../../engine/order.ts";
import { dueFrom } from "../../engine/statement.ts";
import { bill, household } from "../support/households.ts";

const RUNS = Number(process.env.RUNS ?? 10_000);

function planFor(input: PlanInput): Plan {
  const outcome = makePlan(input);
  assert.equal(outcome.kind, "ordered");
  return outcome as Plan;
}

/**
 * Replays the plan one day at a time, without using the solver's own comparison. His account pays
 * until the bank hears. Her arrangement pays from its first day. Returns the vital bills that
 * nobody pays and that the plan says nothing about.
 */
function unpaidBills(input: PlanInput, plan: Plan): string[] {
  const unpaid = new Set<string>();
  for (const { bill: vital, paidFrom, fallback } of plan.moves) {
    const end = addDays(input.now.day, 500);
    for (let day: Day = dueFrom(vital, input.now.day); day <= end; day = dueFrom(vital, addDays(day, 1))) {
      const paidByHim = day < plan.bank.hearsBy;
      const paidByHer = day >= paidFrom;
      const planned = fallback !== null && day >= fallback.due;
      if (!paidByHim && !paidByHer && !planned) unpaid.add(vital.id);
    }
  }
  return [...unpaid];
}

test(`no vital bill is left unpaid in ${RUNS} households`, async () => {
  const seen = { households: 0, withFallback: 0, waits: 0 };
  await fc.assert(
    fc.property(household, (input) => {
      const plan = planFor(input);
      seen.households++;
      if (plan.moves.some(({ fallback }) => fallback)) seen.withFallback++;
      if (plan.bank.tellAt.day !== input.now.day) seen.waits++;
      assert.deepEqual(unpaidBills(input, plan), []);
      for (const { fallback } of plan.moves) if (fallback) assert.ok(fallback.source);
    }),
    { numRuns: RUNS, seed: 20261231 },
  );
  assert.ok(seen.withFallback > RUNS / 100 && seen.waits > RUNS / 100, JSON.stringify(seen));
  console.log(JSON.stringify(seen));
});

test("the bank step opens only when every vital bill is confirmed and every unknown one is answered", async () => {
  await fc.assert(
    fc.property(household, (input) => {
      const { moves, bank, toAsk } = planFor(input);
      const allConfirmed = moves.every(
        ({ bill: vital }) => input.confirmations[vital.id]?.state === "confirmed",
      );
      assert.equal(bank.verdict.open, allConfirmed && toAsk.length === 0);
    }),
    { numRuns: 2_000 },
  );
});

test("she can always go ahead", async () => {
  await fc.assert(
    fc.property(household, (input) =>
      assert.equal(planFor({ ...input, goAhead: true }).bank.verdict.open, true),
    ),
    { numRuns: 2_000 },
  );
});

test("a joint account needs no plan", async () => {
  await fc.assert(
    fc.property(household, (input) => assert.equal(makePlan({ ...input, account: "joint" }).kind, "joint")),
    { numRuns: 500 },
  );
});

test("the same household always gets the same plan, in any order", async () => {
  await fc.assert(
    fc.property(household, (input) => {
      const { toAsk, canWait, letStop, ...plan } = planFor(input);
      const {
        toAsk: a,
        canWait: b,
        letStop: c,
        ...again
      } = planFor({ ...input, bills: [...input.bills].reverse() });
      assert.deepEqual(again, plan);
      assert.deepEqual(
        [a, b, c].map((list) => list.length),
        [toAsk, canWait, letStop].map((list) => list.length),
      );
    }),
    { numRuns: 2_000 },
  );
});

test("adding a bill never makes an unsafe plan look safe", async () => {
  const withExtra = household.chain((input) =>
    fc.record({
      input: fc.constant(input),
      extra: bill(input.now.day, "extra"),
      lead: fc.integer({ min: 0, max: 15 }),
    }),
  );
  const isSafeNow = (input: PlanInput): boolean => {
    const plan = planFor(input);
    return plan.bank.tellAt.day === input.now.day && plan.moves.every(({ fallback }) => !fallback);
  };
  await fc.assert(
    fc.property(withExtra, ({ input, extra, lead }) => {
      const more = { ...input, bills: [...input.bills, extra], leadDays: { ...input.leadDays, extra: lead } };
      if (!isSafeNow(input)) assert.equal(isSafeNow(more), false);
      if (!planFor(input).bank.verdict.open) assert.equal(planFor(more).bank.verdict.open, false);
    }),
    { numRuns: 3_000 },
  );
});

test("it never suggests waiting more than two working days", async () => {
  await fc.assert(
    fc.property(household, (input) => {
      const { tellAt } = planFor(input).bank;
      assert.ok(tellAt.day <= addDays(input.now.day, 6), `${input.now.day} to ${tellAt.day}`);
    }),
    { numRuns: 2_000 },
  );
});
