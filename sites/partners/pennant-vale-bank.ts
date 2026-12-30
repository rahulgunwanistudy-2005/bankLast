import type { BankPartner } from "../../partner-kit/config.ts";

export default {
  kind: "bank",
  id: "pennant-vale-bank",
  name: "Pennant Vale Bank",
  about: "current accounts",
  referencePrefix: "PVB",
  heading: "Tell us someone has died",
  intro: "We're sorry. You only need to tell us once.",
  rules: [
    "We freeze accounts that were only in their name.",
    "We stop every Direct Debit, standing order and card payment on those accounts.",
    "We'll write to you about what happens next.",
  ],
  confirm: "Tell the bank",
  decline: "Not yet",
  fields: [
    {
      name: "their_name",
      label: "Name of the person who died",
      demo: "Tom Hartley",
      pattern: "[^<>]{2,80}",
      problem: "Type their name.",
    },
    {
      name: "died_on",
      label: "Date they died",
      type: "date",
      demo: "2026-12-27",
      pattern: "\\d{4}-\\d{2}-\\d{2}",
      problem: "Choose the date.",
    },
    {
      name: "name",
      label: "Your name",
      demo: "Ruth Hartley",
      pattern: "[^<>]{2,80}",
      problem: "Type your name.",
    },
  ],
  payments: [
    { payee: "Osier Street Homes", pence: 65_000, kind: "standing-order" },
    { payee: "Larkmoor Energy", pence: 8_400, kind: "direct-debit" },
    { payee: "Westmoor Borough Council", pence: 14_200, kind: "direct-debit" },
    { payee: "Calder Water", pence: 3_150, kind: "direct-debit" },
    { payee: "Brightline Broadband", pence: 2_900, kind: "direct-debit" },
    { payee: "Reelhouse Streaming", pence: 1_099, kind: "card" },
    { payee: "Westmoor Golf Club", pence: 4_500, kind: "direct-debit" },
  ],
} as const satisfies BankPartner;
