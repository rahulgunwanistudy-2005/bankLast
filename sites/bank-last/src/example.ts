import { addDays, addMonths, type Day } from "../../../engine/calendar.ts";
import pennantValeBank from "../../partners/pennant-vale-bank.ts";
import { now, openStatement } from "./household.ts";
import { store } from "./state.ts";

const TYPES = { "direct-debit": "DD", "standing-order": "SO", card: "CARD PAYMENT", other: "" } as const;
const SHOPS = ["CORNER SHOP", "WESTMOOR BAKERY", "PHARMACY WESTMOOR", "GARDEN CENTRE"];

/** Four months of a made-up account at the demo bank, ending today. The payments match what that bank stops. */
export function exampleStatement(today: Day): string {
  const rows = pennantValeBank.payments.flatMap(({ payee, pence, kind }, index) => {
    const nextDue = addDays(today, 6 + index * 2);
    return [4, 3, 2, 1].map((back) => ({
      day: addMonths(nextDue, -back),
      text: `${TYPES[kind]} ${payee.toUpperCase()}`,
      pence,
    }));
  });
  const shopping = Array.from({ length: 18 }, (_, index) => ({
    day: addDays(today, -(3 + index * 6 + (index % 3))),
    text: `CARD PAYMENT ${SHOPS[index % SHOPS.length]}`,
    pence: 420 + ((index * 787) % 2300),
  }));
  const lines = [...rows, ...shopping]
    .sort((a, b) => a.day.localeCompare(b.day))
    .map(
      ({ day, text, pence }) => `${day.split("-").reverse().join("/")},${text},${(-pence / 100).toFixed(2)}`,
    );
  return ["Date,Description,Amount", ...lines].join("\n");
}

export function openExample(): void {
  store.reset();
  openStatement(exampleStatement(now().day));
  store.set({ example: true, account: "sole", names: { his: "Tom Hartley", hers: "Ruth Hartley" } });
}
