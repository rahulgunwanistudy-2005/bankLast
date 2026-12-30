import { BANKS } from "../../../engine/banks.ts";
import { type Moment, ukMoment } from "../../../engine/calendar.ts";
import { HOLIDAYS } from "../../../engine/holidays.ts";
import { makePlan, type Outcome } from "../../../engine/order.ts";
import { findRegularPayments, readStatement } from "../../../engine/statement.ts";
import { triage } from "../../../engine/triage.ts";
import type { Bill, Category } from "../../../engine/types.ts";
import { PARTNERS, type TransferSite } from "../../partners/index.ts";
import { type State, store } from "./state.ts";

/** Working days we allow for a company that hasn't told us how long it needs. */
const USUAL_LEAD_DAYS = 5;

const TRANSFER_PARTNERS: readonly TransferSite[] = PARTNERS.filter((partner) => partner.kind === "transfer");

export const partnerFor = (bill: Pick<Bill, "payee">): TransferSite | undefined =>
  TRANSFER_PARTNERS.find(({ payee }) => bill.payee.startsWith(payee));

export const now = (): Moment => ukMoment(new Date());

/** The plan for what is on the page. Null until there is something to plan. */
export function planFor(state: State, moment: Moment = now()): Outcome | null {
  if (state.account === null || (state.account === "sole" && state.bills.length === 0)) return null;
  return makePlan({
    now: moment,
    account: state.account,
    bills: state.bills,
    route: state.route,
    bankPaysBills: BANKS.find(({ id }) => id === state.bankId)?.paysBills ?? null,
    leadDays: Object.fromEntries(
      state.bills.map((bill) => [bill.id, partnerFor(bill)?.leadDays ?? USUAL_LEAD_DAYS]),
    ),
    confirmations: state.confirmations,
    holidays: HOLIDAYS,
    goAhead: state.goAhead,
  });
}

/** Read a statement in this browser. Only the regular payments are kept. */
export function openStatement(text: string): { found: number; unread: number } {
  const today = now().day;
  const { transactions, unread } = readStatement(text, today);
  const bills = findRegularPayments(transactions, today).map((payment) => triage(payment));
  store.set({ bills, unread: unread.length, confirmations: {}, asked: {}, goAhead: false, bankAnswer: null });
  return { found: bills.length, unread: unread.length };
}

export function changeCategory(id: string, category: Category): void {
  store.set({ bills: store.get().bills.map((bill) => (bill.id === id ? triage(bill, category) : bill)) });
}

/** She arranged this one herself, by phone or letter. */
export function setArrangedByHer(id: string, done: boolean): void {
  const { [id]: _, ...rest } = store.get().confirmations;
  store.set({ confirmations: done ? { ...rest, [id]: { state: "confirmed", from: "her" } } : rest });
}
