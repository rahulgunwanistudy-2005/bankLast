import origins from "site:origins";
import * as v from "valibot";
import type { Confirmation } from "../../../engine/order.ts";
import { newHandle } from "../../../partner-kit/src/handle.ts";
import type { SiteId } from "../../origins.ts";
import { PARTNERS } from "../../partners/index.ts";
import { partnerFor, planFor } from "./household.ts";
import { store } from "./state.ts";

const BANK = "bank";
const BANK_SITE = PARTNERS.find((partner) => partner.kind === "bank");

export type Prepared =
  { ok: true; company: string; site: SiteId; handle: string } | { ok: false; reason: string };

function ask(key: string, site: SiteId, company: string): Prepared {
  const { asked } = store.get();
  // Asking again for the same thing keeps the same handle, so it can never be done twice.
  const handle = asked[key]?.handle ?? newHandle();
  store.set({ asked: { ...asked, [key]: { handle, site } } });
  return { ok: true, company, site, handle };
}

/** Get ready to ask a company to move one bill. */
export function prepareMove(billId: string): Prepared {
  const { bills, confirmations } = store.get();
  const bill = bills.find(({ id }) => id === billId);
  if (!bill) return { ok: false, reason: "That bill isn't on the page." };
  if (confirmations[bill.id]?.state === "confirmed")
    return { ok: false, reason: "That bill has already moved." };
  const partner = partnerFor(bill);
  if (!partner)
    return { ok: false, reason: "That company has no agent. The page shows what to say on the phone." };
  return ask(bill.id, partner.id, partner.name);
}

/** Get ready to tell the bank. This is the one place that lets the bank step open. */
export function prepareBank(): Prepared {
  const { account, bankAnswer } = store.get();
  const plan = planFor(store.get());
  if (bankAnswer) return { ok: false, reason: "The bank already knows." };
  if (account === "joint")
    return { ok: false, reason: "The account is joint, so nothing here needs to move first." };
  if (plan?.kind !== "ordered" || plan.moves.length + plan.canWait.length + plan.letStop.length === 0) {
    return { ok: false, reason: "There are no bills on the page yet." };
  }
  if (!plan.bank.verdict.open) {
    const count = plan.bank.verdict.waitingFor.length;
    return {
      ok: false,
      reason: `${count === 1 ? "One bill still needs" : `${count} bills still need`} to move first. The visitor can choose to go ahead on the page.`,
    };
  }
  if (!BANK_SITE) return { ok: false, reason: "No bank is connected." };
  return ask(BANK, BANK_SITE.id, BANK_SITE.name);
}

const Answer = v.variant("state", [
  v.object({ state: v.literal("none") }),
  v.object({ state: v.literal("declined") }),
  v.object({
    state: v.literal("confirmed"),
    at: v.string(),
    reference: v.pipe(v.string(), v.maxLength(40)),
    paidFrom: v.nullable(v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/))),
    cancelled: v.array(v.object({ payee: v.pipe(v.string(), v.maxLength(80)), pence: v.number() })),
  }),
]);

/** Ask each company's own server what happened. Nothing else can mark a bill as moved. */
export async function checkAnswers(): Promise<void> {
  const { asked, confirmations, bankAnswer } = store.get();
  const open = Object.entries(asked).filter(([key]) =>
    key === BANK ? !bankAnswer : confirmations[key]?.state !== "confirmed",
  );
  await Promise.all(
    open.map(async ([key, { handle, site }]) => {
      try {
        const response = await fetch(`${origins[site]}/api/requests/${handle}`, { credentials: "omit" });
        const answer = v.safeParse(Answer, await response.json());
        if (!response.ok || !answer.success || store.get().asked[key]?.handle !== handle) return;
        apply(key, answer.output);
      } catch {
        // Offline or no answer. The next check tries again.
      }
    }),
  );
}

function apply(key: string, answer: v.InferOutput<typeof Answer>): void {
  const { confirmations } = store.get();
  if (key === BANK) {
    if (answer.state !== "confirmed") return;
    const { reference, at, cancelled } = answer;
    store.set({ bankAnswer: { reference, at, stopped: cancelled } });
    return;
  }
  const state = answer.state === "none" ? "pending" : answer.state;
  if (confirmations[key]?.state === state) return;
  const confirmation: Confirmation & { reference?: string } = { state, from: "company" };
  if (answer.state === "confirmed") {
    confirmation.reference = answer.reference;
    if (answer.paidFrom) confirmation.paidFrom = answer.paidFrom;
  }
  store.set({ confirmations: { ...confirmations, [key]: confirmation } });
}
