import assert from "node:assert/strict";
import { test } from "node:test";
import { checkStep, orderSteps } from "../../order-guard/index.ts";

const rules = { bank: ["power", "rent"], power: [], rent: [] };

test("only live confirmations open a step", () => {
  const now = 1_000;
  const check = (power: object | undefined) =>
    checkStep("bank", { rules, now, proofs: { rent: { state: "confirmed" }, power: power as never } });
  assert.deepEqual(check({ state: "confirmed" }), { open: true, because: "confirmed" });
  assert.equal(check({ state: "confirmed", expiresAt: now + 1 }).open, true);
  assert.deepEqual(check({ state: "confirmed", expiresAt: now }), {
    open: false,
    waitingFor: [{ step: "power", state: "expired" }],
  });
  for (const state of ["pending", "declined", "expired"]) assert.equal(check({ state }).open, false);
  assert.deepEqual(check(undefined), { open: false, waitingFor: [{ step: "power", state: "missing" }] });
});

test("the person can go ahead, and that is recorded as their choice", () => {
  assert.deepEqual(checkStep("bank", { rules, now: 0, proofs: {}, personChose: true }), {
    open: true,
    because: "person-chose",
  });
});

test("unknown steps and names from Object.prototype are refused", () => {
  assert.throws(() => checkStep("toString", { rules, now: 0, proofs: {} }));
  const verdict = checkStep("bank", { rules: { bank: ["constructor"] }, now: 0, proofs: {} });
  assert.equal(verdict.open, false);
});

test("steps come out in a safe order and loops are refused", () => {
  assert.deepEqual(orderSteps(rules), ["power", "rent", "bank"]);
  assert.throws(() => orderSteps({ a: ["b"], b: ["a"] }), /wait for each other/);
});
