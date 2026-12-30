import { checkStep, type Proof, type ProofState, type Verdict } from "../order-guard/index.ts";
import {
  addDays,
  addWorkingDays,
  type Day,
  type Holidays,
  type Moment,
  notificationArrives,
} from "./calendar.ts";
import type { SourceId } from "./sources.ts";
import { dueFrom } from "./statement.ts";
import type { Bill } from "./types.ts";

export type Route = "direct" | "notification-service";

/** What a company, or she, has said about a bill. */
export interface Confirmation {
  state: ProofState;
  /** The first day the new arrangement pays. */
  paidFrom?: Day;
  /** "company" means its own server said so. "her" means she arranged it herself and told us. */
  from: "company" | "her";
}

export interface PlanInput {
  now: Moment;
  account: "sole" | "joint";
  bills: readonly Bill[];
  route: Route;
  /** Set when her husband's bank says it can pay household bills on request. */
  bankPaysBills: SourceId | null;
  /** Working days each company needs before a new arrangement pays. */
  leadDays: Readonly<Record<string, number>>;
  confirmations: Readonly<Record<string, Confirmation | undefined>>;
  holidays: Holidays;
  /** She decided to tell the bank anyway. */
  goAhead?: boolean;
}

export type Fallback =
  | { kind: "ask-bank-to-pay"; due: Day; source: SourceId }
  | { kind: "pay-once-yourself"; due: Day; source: SourceId };

export interface Move {
  bill: Bill;
  state: ProofState | "to-do";
  confirmedBy: Confirmation["from"] | null;
  /** The first payment that his account would miss. */
  firstMissed: Day;
  paidFrom: Day;
  /** Covers the gap when the new arrangement starts too late for the first missed payment. */
  fallback: Fallback | null;
}

export interface Plan {
  kind: "ordered";
  moves: Move[];
  bank: {
    verdict: Verdict;
    /** The earliest moment that is safe once every move is confirmed. */
    tellAt: Moment;
    hearsBy: Day;
  };
  toAsk: Bill[];
  canWait: Bill[];
  letStop: Bill[];
}

export type Outcome = Plan | { kind: "joint"; source: SourceId };

/** This is an order, not a delay: never suggest holding off for longer than this. */
const MOST_WORKING_DAYS_TO_WAIT = 2;
const MORNING = 9 * 60;
const TELL_BANK = "tell-the-bank";

const hearsBy = (tellAt: Moment, route: Route, holidays: Holidays): Day =>
  route === "direct" ? tellAt.day : notificationArrives(tellAt, holidays);

function paidFrom(bill: Bill, input: PlanInput): Day {
  const confirmed = input.confirmations[bill.id];
  if (confirmed?.state === "confirmed" && confirmed.paidFrom) return confirmed.paidFrom;
  return addWorkingDays(input.now.day, input.leadDays[bill.id] ?? 0, input.holidays);
}

/** A payment due on the day the bank hears may not leave, so it counts as missed. */
const firstMissed = (bill: Bill, heard: Day): Day => dueFrom(bill, heard);

function chooseMoment(bills: readonly Bill[], input: PlanInput): Moment {
  const moments: Moment[] = [input.now];
  for (let wait = 1; wait <= MOST_WORKING_DAYS_TO_WAIT; wait++) {
    moments.push({
      day: addWorkingDays(addDays(input.now.day, 1), wait - 1, input.holidays),
      minutes: MORNING,
    });
  }
  const safe = moments.find((moment) => {
    const heard = hearsBy(moment, input.route, input.holidays);
    return bills.every((bill) => paidFrom(bill, input) <= firstMissed(bill, heard));
  });
  return safe ?? input.now;
}

function fallbackFor(due: Day, bankPaysBills: SourceId | null): Fallback {
  return bankPaysBills
    ? { kind: "ask-bank-to-pay", due, source: bankPaysBills }
    : { kind: "pay-once-yourself", due, source: "no-card" };
}

/** Work out what to do first, and when it is safe to tell the bank. */
export function makePlan(input: PlanInput): Outcome {
  if (input.account === "joint") return { kind: "joint", source: "joint-continues" };

  const vital = input.bills.filter((bill) => bill.priority === "move-first");
  const tellAt = chooseMoment(vital, input);
  const heard = hearsBy(tellAt, input.route, input.holidays);

  const moves = vital
    .map((bill): Move => {
      const confirmation = input.confirmations[bill.id];
      const due = firstMissed(bill, heard);
      const starts = paidFrom(bill, input);
      return {
        bill,
        state: confirmation?.state ?? "to-do",
        confirmedBy: confirmation?.state === "confirmed" ? confirmation.from : null,
        firstMissed: due,
        paidFrom: starts,
        fallback: starts <= due ? null : fallbackFor(due, input.bankPaysBills),
      };
    })
    .sort(
      (a, b) =>
        a.firstMissed.localeCompare(b.firstMissed) ||
        b.bill.pence - a.bill.pence ||
        a.bill.id.localeCompare(b.bill.id),
    );

  const having = (priority: Bill["priority"]): Bill[] =>
    input.bills.filter((bill) => bill.priority === priority);
  const toAsk = having("ask");

  const proofs: Record<string, Proof> = Object.fromEntries(
    moves.flatMap(({ bill, state }) => (state === "to-do" ? [] : [[bill.id, { state }]])),
  );
  const verdict = checkStep(TELL_BANK, {
    // An unanswered payment could be the rent, so it holds the bank step closed too.
    rules: { [TELL_BANK]: [...moves.map(({ bill }) => bill.id), ...toAsk.map(({ id }) => id).sort()] },
    proofs,
    now: 0,
    personChose: input.goAhead ?? false,
  });

  return {
    kind: "ordered",
    moves,
    bank: { verdict, tellAt, hearsBy: heard },
    toAsk,
    canWait: having("can-wait"),
    letStop: having("let-stop"),
  };
}
