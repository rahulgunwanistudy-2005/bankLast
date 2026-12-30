import type { TransferPartner } from "../../partner-kit/config.ts";

export default {
  kind: "transfer",
  id: "osier-street-homes",
  name: "Osier Street Homes",
  service: "rent",
  payee: "OSIER STREET HOMES",
  about: "homes to rent",
  leadDays: 1,
  referencePrefix: "OSH",
  heading: "Pay the rent from your account",
  intro: "This is still your home. Let's change who pays the rent.",
  rules: [
    "This changes who pays the rent. It doesn't end or change the tenancy.",
    "We'll write to you later about the names on the tenancy. There's no rush.",
    "Your first payment can leave your account on the next working day.",
  ],
  confirm: "Pay the rent from my account",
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
      label: "Tenancy number",
      hint: "It's on your rent letter, like T-20418.",
      demo: "T-20418",
      pattern: "T-?\\d{5}",
      problem: "The tenancy number is T and 5 numbers.",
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
