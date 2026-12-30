import type { Day } from "./calendar.ts";
import type { SourceId } from "./sources.ts";

export type PaymentKind = "direct-debit" | "standing-order" | "card" | "other";

export interface Transaction {
  day: Day;
  description: string;
  /** Money leaving the account, in pence. Always positive. */
  pence: number;
  kind: PaymentKind;
}

export type Interval = "weekly" | "four-weekly" | "monthly" | "quarterly" | "yearly" | "unknown";

export interface RegularPayment {
  id: string;
  payee: string;
  kind: PaymentKind;
  interval: Interval;
  /** The latest amount. */
  pence: number;
  nextDue: Day;
  seen: { day: Day; pence: number }[];
}

export type Category =
  | "energy"
  | "rent"
  | "mortgage"
  | "home-insurance"
  | "council-tax"
  | "water"
  | "phone-broadband"
  | "care"
  | "tv-licence"
  | "vehicle"
  | "credit"
  | "other-insurance"
  | "subscription"
  | "giving"
  | "savings"
  | "unknown";

/** What to do about a payment before the bank is told. */
export type Priority = "move-first" | "can-wait" | "let-stop" | "ask";

export interface Bill extends RegularPayment {
  category: Category;
  priority: Priority;
  reason: string;
  source: SourceId | null;
}
