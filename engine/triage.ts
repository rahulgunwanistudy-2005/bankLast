import type { SourceId } from "./sources.ts";
import type { Bill, Category, Priority, RegularPayment } from "./types.ts";

interface Rule {
  label: string;
  priority: Priority;
  reason: string;
  source: SourceId | null;
}

export const CATEGORIES: Record<Category, Rule> = {
  energy: {
    label: "Gas or electricity",
    priority: "move-first",
    reason:
      "This keeps your home running. The supply carries on, but the payments stop and a debt builds up.",
    source: "hsbc-cancels",
  },
  rent: {
    label: "Rent",
    priority: "move-first",
    reason: "This is your home. A missed payment counts as rent owed.",
    source: "hsbc-cancels",
  },
  mortgage: {
    label: "Mortgage",
    priority: "move-first",
    reason: "This is your home. Speak to the lender and ask what they can do while the estate is sorted out.",
    source: "hsbc-cancels",
  },
  "home-insurance": {
    label: "Home insurance",
    priority: "move-first",
    reason: "If the payment stops, the cover can stop too. Ask whether the policy still covers you.",
    source: "hsbc-cancels",
  },
  care: {
    label: "Care or alarm service",
    priority: "move-first",
    reason: "Someone may rely on this every day.",
    source: null,
  },
  "council-tax": {
    label: "Council tax",
    priority: "can-wait",
    reason: "Tell the council soon. If you now live alone, ask about paying less.",
    source: "protect-first",
  },
  water: {
    label: "Water",
    priority: "can-wait",
    reason: "The water stays on. Change the name on the bill when you have a moment.",
    source: "supply-continues",
  },
  "phone-broadband": {
    label: "Phone or broadband",
    priority: "can-wait",
    reason: "Change this in the next week or two. If an alarm uses the phone line, do it first.",
    source: null,
  },
  "tv-licence": {
    label: "TV licence",
    priority: "can-wait",
    reason: "This can be changed to your name later.",
    source: null,
  },
  vehicle: {
    label: "Car",
    priority: "can-wait",
    reason: "Before anyone drives the car, ask the insurer who is covered.",
    source: null,
  },
  credit: {
    label: "Loan or credit card",
    priority: "can-wait",
    reason: "This may belong to the estate, not to you. Tell the lender before you pay anything.",
    source: null,
  },
  "other-insurance": {
    label: "Life or other insurance",
    priority: "can-wait",
    reason: "This one may pay out. Contact them before you cancel it.",
    source: null,
  },
  subscription: {
    label: "Subscription",
    priority: "let-stop",
    reason: "This can stop. Set up your own if you still want it.",
    source: null,
  },
  giving: {
    label: "Charity",
    priority: "let-stop",
    reason: "This can stop. Nothing is owed.",
    source: null,
  },
  savings: {
    label: "Savings or transfer",
    priority: "let-stop",
    reason: "This moved money between accounts. It can stop.",
    source: null,
  },
  unknown: {
    label: "Not sure",
    priority: "ask",
    reason: "We don't recognise this one. What is it for?",
    source: null,
  },
};

/** First match wins, so the specific ones come before the general ones. */
const PATTERNS: readonly (readonly [Category, RegExp])[] = [
  ["council-tax", /\bCOUNCIL\b|\bC\.? ?TAX\b|\bBOROUGH\b/],
  ["tv-licence", /\bTV LICEN[CS]E|\bTVL\b/],
  ["mortgage", /\bMORTGAGE|\bMTG\b/],
  ["home-insurance", /\b(HOME|HOUSE|BUILDINGS?|CONTENTS)( (AND|&) CONTENTS)? ?INS/],
  ["care", /\bCARELINE|\bTELECARE|\bLIFELINE|\bPENDANT ALARM|\bHOME ?CARE\b/],
  ["vehicle", /\bDVLA\b|\b(CAR|MOTOR|VEHICLE) (INS|TAX|FINANCE)|\bRAC\b|\bAA (MEMBER|BREAKDOWN)/],
  [
    "other-insurance",
    /\b(LIFE|PET|FUNERAL|TRAVEL|DENTAL|HEALTH) (INS|ASSUR|PLAN|COVER|POLICY)|\bASSURANCE\b/,
  ],
  [
    "energy",
    /\b(ENERGY|ELECTRIC|ELECTRICITY|GAS|POWER)\b|\bEDF\b|\bE\.?ON\b|\bOVO\b|\bSCOTTISH ?POWER\b|\bUTILITA\b|\bUTILITY WAREHOUSE\b/,
  ],
  ["water", /\bWATER\b|\bWATERWORKS\b|\bUNITED UTILITIES\b|\bSEVERN TRENT\b/],
  ["rent", /\bRENT\b|\bHOUSING\b|\bHOMES\b|\bLETTINGS?\b|\bLANDLORD\b|\bTENANCY\b/],
  [
    "phone-broadband",
    /\bBROADBAND\b|\bTELECOM|\bMOBILE\b|\bVODAFONE\b|\bEE LIMITED\b|\bBT GROUP\b|\bTALKTALK\b|\bVIRGIN MEDIA\b|\bPLUSNET\b|\bGIFFGAFF\b|\bO2\b/,
  ],
  [
    "subscription",
    /\bNETFLIX\b|\bSPOTIFY\b|\bDISNEY\b|\bAMAZON PRIME\b|\bPRIME VIDEO\b|\bAUDIBLE\b|\bGYM\b|\bFITNESS\b|\bMAGAZINE\b|\bNEWSPAPER\b|\bSTREAMING\b|\bAPPLE\.COM\b|\bGOLF CLUB\b|\bWINE CLUB\b/,
  ],
  [
    "giving",
    /\bCHARITY\b|\bHOSPICE\b|\bOXFAM\b|\bRNLI\b|\bNSPCC\b|\bRSPCA\b|\bCANCER RESEARCH\b|\bDONATION\b/,
  ],
  ["credit", /\bLOAN\b|\bCREDIT CARD\b|\bFINANCE\b|\bKLARNA\b|\bBARCLAYCARD\b|\bAMEX\b/],
  ["savings", /\bSAVINGS?\b|\bISA\b|\bSAVER\b|\bNS&I\b|\bPREMIUM BONDS\b/],
];

export function categorise(payee: string): Category {
  const name = payee.toUpperCase();
  return PATTERNS.find(([, pattern]) => pattern.test(name))?.[0] ?? "unknown";
}

/** Sort one payment. Pass the category when she has told us what it is. */
export function triage(payment: RegularPayment, category: Category = categorise(payment.payee)): Bill {
  const { priority, reason, source } = CATEGORIES[category];
  return { ...payment, category, priority, reason, source };
}
