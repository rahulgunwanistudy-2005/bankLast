import type { TransferPartner } from "../../partner-kit/config.ts";

export default {
  kind: "transfer",
  id: "larkmoor-energy",
  name: "Larkmoor Energy",
  service: "electricity",
  payee: "LARKMOOR ENERGY",
  about: "electricity for homes",
  leadDays: 3,
  referencePrefix: "LKM",
  heading: "Put the electricity in your name",
  intro:
    "We're sorry you're having to do this. It takes about two minutes, and your supply won't be interrupted.",
  rules: [
    "You start paying for this address in your own name. You don't take over the old account.",
    "Anything owed before today stays with the estate. We won't ask you for it.",
    "Your first payment can leave your account in 3 working days.",
  ],
  confirm: "Put it in my name",
  decline: "Not now",
  fields: [
    {
      name: "name",
      label: "Your name",
      demo: "Ruth Hartley",
      pattern: "[^<>]{2,80}",
      problem: "Type your name.",
    },
    {
      name: "reference",
      label: "Customer reference",
      hint: "It's at the top of the paper bill, like LKM 0098 812.",
      demo: "LKM 0098 812",
      pattern: "LKM ?\\d{4} ?\\d{3}",
      problem: "The reference is LKM and 7 numbers.",
    },
    {
      name: "postcode",
      label: "Postcode",
      demo: "ZZ9 4AB",
      pattern: "[A-Z]{1,2}\\d[A-Z\\d]? ?\\d[A-Z]{2}",
      problem: "Check the postcode.",
    },
    {
      name: "account",
      label: "Pay from",
      demo: "My account ending 4417",
      pattern: "[^<>]{2,60}",
      problem: "Say which account to pay from.",
    },
  ],
} as const satisfies TransferPartner;
