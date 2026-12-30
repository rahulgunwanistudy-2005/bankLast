import * as v from "valibot";
import { addWorkingDays, type Holidays, ukMoment } from "../../engine/calendar.ts";
import type { HeldPayment, Partner } from "../config.ts";

/** What anyone holding the handle can read. It never contains what the person typed. */
export type RequestRecord =
  | { state: "none" }
  | { state: "declined"; at: string }
  | { state: "confirmed"; at: string; reference: string; paidFrom: string | null; cancelled: HeldPayment[] };

export const HANDLE = /^[A-Za-z0-9_-]{22,64}$/;

export function decisionSchema(partner: Partner) {
  const details = Object.fromEntries(
    partner.fields.map(({ name, pattern, problem }) => [
      name,
      v.pipe(v.string(), v.trim(), v.maxLength(120), v.regex(new RegExp(`^(?:${pattern})$`, "i"), problem)),
    ]),
  );
  return v.variant("decision", [
    v.strictObject({ decision: v.literal("confirm"), details: v.strictObject(details) }),
    v.strictObject({ decision: v.literal("decline") }),
  ]);
}

export type Decision = v.InferOutput<ReturnType<typeof decisionSchema>>["decision"];

/**
 * Apply a decision. A confirmation is final, so a double click or a retry returns the first
 * receipt. A declined request can still be confirmed later.
 */
export function decide(
  current: RequestRecord,
  decision: Decision,
  { partner, now, random, holidays }: { partner: Partner; now: Date; random: string; holidays: Holidays },
): RequestRecord {
  if (current.state === "confirmed") return current;
  const at = now.toISOString();
  if (decision === "decline") return { state: "declined", at };
  return {
    state: "confirmed",
    at,
    reference: `${partner.referencePrefix}-${random}`,
    paidFrom:
      partner.kind === "transfer" ? addWorkingDays(ukMoment(now).day, partner.leadDays, holidays) : null,
    cancelled: partner.kind === "bank" ? [...partner.payments] : [],
  };
}
