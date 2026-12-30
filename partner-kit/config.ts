import type { PaymentKind } from "../engine/types.ts";

export interface Field {
  name: string;
  label: string;
  hint?: string;
  /** Made-up details, filled in so nobody types real ones into a demo. */
  demo: string;
  pattern: string;
  problem: string;
  type?: "text" | "date";
}

export interface HeldPayment {
  payee: string;
  pence: number;
  kind: PaymentKind;
}

interface Common {
  /** Used for the folder, the Worker and the network name. */
  id: string;
  name: string;
  /** Says what the organisation does, in the front agent's first sentence. */
  about: string;
  /** Facts the agent may give, and the page shows. */
  rules: readonly string[];
  heading: string;
  intro: string;
  confirm: string;
  decline: string;
  referencePrefix: string;
  fields: readonly Field[];
}

/** A company that can start a bill in the survivor's own name. */
export interface TransferPartner extends Common {
  kind: "transfer";
  /** Such as "electricity". */
  service: string;
  /** Working days before the first payment can leave the new account. */
  leadDays: number;
  /** Finds this company in a bank statement. */
  payee: string;
}

/** A bank that stops everything on a sole account once it is told. */
export interface BankPartner extends Common {
  kind: "bank";
  payments: readonly HeldPayment[];
}

export type Partner = TransferPartner | BankPartner;
