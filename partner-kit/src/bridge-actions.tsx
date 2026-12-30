import callers from "partner:callers";
import partner from "partner:config";
import { render } from "preact";
import { PartnerPage, type Settled } from "./form.tsx";
import { handleField, isHandle } from "./handle.ts";

interface Context {
  callerOrigin?: string;
  slyData?: Record<string, unknown>;
}

interface Registry {
  register(definition: object): void;
}

const NO_INPUT = { type: "object", properties: {}, additionalProperties: false };
const RECEIPT_ON_SCREEN_MS = 2_500;

/** Show the company's own form in this window, and report only the outcome. */
function openWindow(_: object, { callerOrigin, slyData }: Context): Promise<object> {
  const handle = slyData?.[handleField(partner.id)];
  if (!isHandle(handle)) {
    return Promise.resolve({
      ok: false,
      reason: "The calling site hasn't prepared this request yet. Nothing was opened.",
    });
  }
  document.title = partner.name;
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = new URL("../partner.css", import.meta.url).href;
  document.head.append(style);
  document.documentElement.lang = "en-GB";
  const askedBy = callerOrigin ? new URL(callerOrigin).host : "Another site";
  return new Promise((resolve) => {
    const settle = (record: Settled): void => {
      const result =
        record.state === "confirmed"
          ? { ok: true, done: true, first_payment_from: record.paidFrom, reference: record.reference }
          : { ok: false, reason: "The visitor chose not to do this now. Nothing has changed." };
      // The runtime closes this window as soon as the answer goes back, so let the receipt be read.
      setTimeout(() => resolve(result), RECEIPT_ON_SCREEN_MS);
    };
    render(<PartnerPage handle={handle} askedBy={askedBy} onSettled={settle} />, document.body);
  });
}

export function registerActions(actions: Registry): void {
  actions.register({
    name: "get_rules",
    description: `Read what ${partner.name} needs and how long it takes. Changes nothing.`,
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: NO_INPUT,
    execute: () => ({ company: partner.name, rules: partner.rules, demo: true }),
  });
  actions.register({
    name: partner.kind === "bank" ? "tell_us_someone_died" : "start_in_my_name",
    description:
      partner.kind === "bank"
        ? `Open ${partner.name}'s own window, where the visitor tells the bank about a death. They type everything there, so never ask for details. Returns whether they finished, and a reference.`
        : `Open ${partner.name}'s own window, where the visitor starts paying for ${partner.service} in their own name. They type everything there, so never ask for details. Returns whether they finished, the first payment date and a reference.`,
    effect: "irreversible",
    availability: "bridge",
    callerOrigins: callers,
    confirmsInWindow: true,
    slyData: { reads: [handleField(partner.id)] },
    inputSchema: NO_INPUT,
    execute: openWindow,
  });
}
