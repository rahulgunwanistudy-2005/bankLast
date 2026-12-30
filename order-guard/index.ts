/** What is known about one step that must happen first. */
export type ProofState = "confirmed" | "pending" | "declined" | "expired";

export interface Proof {
  state: ProofState;
  /** Milliseconds since 1970. A confirmation stops counting at this moment. */
  expiresAt?: number;
}

/** Each step, with the steps that must be confirmed before it. */
export type Rules = Record<string, readonly string[]>;

export interface Blocker {
  step: string;
  state: ProofState | "missing";
}

export type Verdict =
  | { open: true; because: "nothing-first" | "confirmed" | "person-chose" }
  | { open: false; waitingFor: Blocker[] };

export interface Check {
  rules: Rules;
  proofs: Readonly<Record<string, Proof | undefined>>;
  now: number;
  /** The person decided to go ahead. A model must never set this. */
  personChose?: boolean;
}

function stateOf(proof: Proof | undefined, now: number): Blocker["state"] {
  if (!proof) return "missing";
  if (proof.state === "confirmed" && proof.expiresAt !== undefined && proof.expiresAt <= now)
    return "expired";
  return proof.state;
}

/** Decide whether a step may open. Anything but a live confirmation keeps it closed. */
export function checkStep(step: string, { rules, proofs, now, personChose = false }: Check): Verdict {
  if (!Object.hasOwn(rules, step)) throw new Error(`Unknown step: ${step}`);
  const needs = rules[step] ?? [];
  if (needs.length === 0) return { open: true, because: "nothing-first" };
  const waitingFor = needs
    .map((need) => ({
      step: need,
      state: stateOf(Object.hasOwn(proofs, need) ? proofs[need] : undefined, now),
    }))
    .filter((need) => need.state !== "confirmed");
  if (waitingFor.length === 0) return { open: true, because: "confirmed" };
  return personChose ? { open: true, because: "person-chose" } : { open: false, waitingFor };
}

/** List the steps so that each comes after everything it needs. Throws on a loop. */
export function orderSteps(rules: Rules): string[] {
  const ordered: string[] = [];
  const visiting = new Set<string>();
  const visit = (step: string): void => {
    if (ordered.includes(step)) return;
    if (visiting.has(step))
      throw new Error(`These steps wait for each other: ${[...visiting, step].join(", ")}`);
    visiting.add(step);
    for (const need of rules[step] ?? []) visit(need);
    visiting.delete(step);
    ordered.push(step);
  };
  for (const step of Object.keys(rules)) visit(step);
  return ordered;
}
