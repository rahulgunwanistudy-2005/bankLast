import { spawnSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";

/** Breaks one safety rule at a time and checks that a test notices. Restores each file afterwards. */
const BREAKS: readonly (readonly [what: string, file: string, from: string, to: string])[] = [
  [
    "accept a one-day gap",
    "engine/order.ts",
    "fallback: starts <= due",
    "fallback: starts <= addDays(due, 1)",
  ],
  ["ignore unanswered payments", "engine/order.ts", "...toAsk.map(({ id }) => id).sort()", ""],
  ["wait up to a week", "engine/order.ts", "MOST_WORKING_DAYS_TO_WAIT = 2", "MOST_WORKING_DAYS_TO_WAIT = 7"],
  ["ignore her choice", "engine/order.ts", "personChose: input.goAhead ?? false", "personChose: false"],
  ["plan for joint accounts", "engine/order.ts", 'input.account === "joint"', "false"],
  [
    "count declined as done",
    "order-guard/index.ts",
    'need.state !== "confirmed"',
    'need.state === "missing"',
  ],
  ["forget that confirmations expire", "order-guard/index.ts", "proof.expiresAt <= now", "false"],
  ["treat noon as morning", "engine/calendar.ts", "sent.minutes < NOON", "sent.minutes <= NOON"],
];

let missed = 0;
for (const [what, file, from, to] of BREAKS) {
  const original = await readFile(file, "utf8");
  if (!original.includes(from)) throw new Error(`"${what}" no longer matches ${file}`);
  try {
    await writeFile(file, original.replace(from, to));
    const { status } = spawnSync("node", ["--test", "tests/unit/*.test.ts"], {
      env: { ...process.env, RUNS: "1500" },
      shell: false,
    });
    if (status === 0) missed++;
    console.log(`${status === 0 ? "MISSED" : "caught"}  ${what}`);
  } finally {
    await writeFile(file, original);
  }
}
process.exitCode = missed ? 1 : 0;
