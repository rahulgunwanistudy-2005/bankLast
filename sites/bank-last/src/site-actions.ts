import { CATEGORIES } from "../../../engine/triage.ts";
import type { Category } from "../../../engine/types.ts";
import { handleField } from "../../../partner-kit/src/handle.ts";
import { PARTNERS } from "../../partners/index.ts";
import { partnerFor, planFor } from "./household.ts";
import { checkAnswers, type Prepared, prepareBank, prepareMove } from "./requests.ts";
import { store } from "./state.ts";

interface Registry {
  register(definition: object): void;
}

const NO_INPUT = { type: "object", properties: {}, additionalProperties: false };
const VITAL = (Object.keys(CATEGORIES) as Category[]).filter(
  (id) => CATEGORIES[id].priority === "move-first",
);

/** What the agents may know. Payees, amounts and dates come from the statement, so they stay on the page. */
async function readPlan(): Promise<object> {
  await checkAnswers();
  const state = store.get();
  const plan = planFor(state);
  if (state.account === null) return { next: "Ask whether the account was only his, or joint." };
  if (!plan)
    return {
      account: state.account,
      next: "Ask the visitor to add a statement on the page, or try the example.",
    };
  if (plan.kind === "joint") {
    return {
      account: "joint",
      next: "These bills will carry on. The visitor can tell the bank whenever they're ready.",
    };
  }
  const waiting = plan.moves.filter(({ state: moved }) => moved !== "confirmed");
  return {
    account: "sole",
    bills_to_move: plan.moves.map(({ bill, state: moved }) => ({
      bill: bill.category,
      state: moved,
      company_agent: partnerFor(bill)?.name ?? "none, so the visitor phones them",
    })),
    bills_to_ask_about: plan.toAsk.length,
    bank_step: state.bankAnswer ? "done" : plan.bank.verdict.open ? "open" : "closed",
    next: state.bankAnswer
      ? "Everything is done."
      : waiting[0]
        ? `Move the ${waiting[0].bill.category} bill next.`
        : "The bank can be told now.",
  };
}

const handleFields = (kind: "transfer" | "bank"): string[] =>
  PARTNERS.filter((partner) => partner.kind === kind).map(({ id }) => handleField(id));

const share = (prepared: Prepared): object => {
  if (!prepared.ok) return prepared;
  const { company, site, handle } = prepared;
  return { ok: true, ask: company, sly_data: { [handleField(site)]: handle } };
};

export function registerActions(actions: Registry): void {
  actions.register({
    name: "get_plan",
    description:
      "Read which bills need to move, what each company has confirmed, and whether the bank step is open. Call it before you answer about the plan, and after a company has replied.",
    effect: "read",
    inputSchema: NO_INPUT,
    execute: readPlan,
  });
  actions.register({
    name: "set_account",
    description:
      "Record whether the bank account was only his or joint. Call it only when the visitor has said which.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["account"],
      properties: {
        account: { type: "string", enum: ["sole", "joint"], description: "What the visitor said." },
      },
    },
    execute: ({ account }: { account: "sole" | "joint" }) => {
      store.set({ account });
      return readPlan();
    },
  });
  actions.register({
    name: "prepare_move",
    description:
      "Get ready to move one bill, when the visitor asks for it. If ok is true, call the tool for the company named in ask, in your next step. Changes nothing at the company.",
    effect: "write",
    slyData: { writes: handleFields("transfer") },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["bill"],
      properties: { bill: { type: "string", enum: VITAL, description: "The kind of bill to move." } },
    },
    execute: ({ bill }: { bill: Category }) => {
      const { bills, confirmations } = store.get();
      const matching = bills.filter(({ category }) => category === bill);
      const next = matching.find(({ id }) => confirmations[id]?.state !== "confirmed") ?? matching[0];
      return share(prepareMove(next?.id ?? ""));
    },
  });
  actions.register({
    name: "prepare_bank",
    description:
      "Get ready to tell the bank. Refuses while a bill still has to move. If ok is true, call the bank's tool in your next step.",
    effect: "write",
    slyData: { writes: handleFields("bank") },
    inputSchema: NO_INPUT,
    execute: () => share(prepareBank()),
  });
  actions.register({
    name: "show_bank_first",
    description:
      "Show the advice to tell the bank straight away. Call it at once if the visitor mentions a lost or stolen card, payments they don't recognise, or anyone else using the account.",
    effect: "write",
    inputSchema: NO_INPUT,
    execute: () => {
      store.set({ urgent: true });
      return { ok: true, say: "Phone the bank now, before anything else. The page shows why." };
    },
  });
}
