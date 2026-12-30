import type { SourceId } from "./sources.ts";

export interface Bank {
  id: string;
  name: string;
  cancels: SourceId;
  /** Set when the bank's own page says it can pay household bills from the account on request. */
  paysBills: SourceId | null;
}

export const BANKS: readonly Bank[] = [
  { id: "barclays", name: "Barclays", cancels: "barclays-cancels", paysBills: "barclays-pays" },
  { id: "first-direct", name: "first direct", cancels: "first-direct-cancels", paysBills: null },
  { id: "hsbc", name: "HSBC", cancels: "hsbc-cancels", paysBills: null },
  { id: "natwest", name: "NatWest", cancels: "natwest-cancels", paysBills: "natwest-pays" },
  { id: "rbs", name: "Royal Bank of Scotland", cancels: "rbs-cancels", paysBills: "rbs-pays" },
  { id: "santander", name: "Santander", cancels: "santander-cancels", paysBills: null },
];
