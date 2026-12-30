import assert from "node:assert/strict";
import { test } from "node:test";
import { addMonths, addWorkingDays, notificationArrives } from "../../engine/calendar.ts";
import { HOLIDAYS } from "../support/households.ts";

const NONE = new Set<string>();
const at = (day: string, hour: number) => ({ day, minutes: hour * 60 });

/** The Death Notification Service's own table, read on 2026-12-31. The week starts Monday 2027-02-01. */
const PUBLISHED = [
  ["2027-02-01", "2027-02-02", "2027-02-03"],
  ["2027-02-02", "2027-02-03", "2027-02-04"],
  ["2027-02-03", "2027-02-04", "2027-02-05"],
  ["2027-02-04", "2027-02-05", "2027-02-08"],
  ["2027-02-05", "2027-02-08", "2027-02-09"],
  ["2027-02-06", "2027-02-09", "2027-02-09"],
  ["2027-02-07", "2027-02-09", "2027-02-09"],
] as const;

test("matches the notification service's published table", () => {
  for (const [day, morning, afternoon] of PUBLISHED) {
    assert.equal(notificationArrives(at(day, 9), NONE), morning, `${day} before noon`);
    assert.equal(notificationArrives(at(day, 12), NONE), afternoon, `${day} from noon`);
  }
});

test("a bank holiday moves the arrival on by one day", () => {
  assert.equal(notificationArrives(at("2026-12-31", 9), HOLIDAYS), "2027-01-04");
  assert.equal(notificationArrives(at("2026-12-31", 15), HOLIDAYS), "2027-01-05");
});

test("months keep the usual day and shorten when they must", () => {
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28");
  assert.equal(addMonths("2027-02-28", 1, 31), "2027-03-31");
  assert.equal(addWorkingDays("2026-12-24", 1, HOLIDAYS), "2026-12-29");
});
