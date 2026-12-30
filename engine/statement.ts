import { addDays, addMonths, type Day, daysBetween, isDay } from "./calendar.ts";
import type { Interval, PaymentKind, RegularPayment, Transaction } from "./types.ts";

export interface Statement {
  transactions: Transaction[];
  /** Lines that look like payments but could not be read. */
  unread: string[];
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MAX_CHARS = 2_000_000;

/** Read a UK date. A date with no year takes the latest year that isn't after today. */
export function readDay(text: string, today: Day): Day | null {
  const value = text.trim();
  const iso = /^(\d{4}-\d{2}-\d{2})(?:[T ].*)?$/.exec(value);
  if (iso?.[1]) return isDay(iso[1]) ? iso[1] : null;
  const parts =
    /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/.exec(value) ??
    /^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*\.?(?:[ -](\d{4}|\d{2}))?\b/.exec(value);
  if (!parts) return null;
  const [, day = "", month = "", year] = parts;
  const monthNumber = /\d/.test(month) ? Number(month) : MONTHS.indexOf(month.toLowerCase()) + 1;
  const build = (y: number): Day => `${y}-${String(monthNumber).padStart(2, "0")}-${day.padStart(2, "0")}`;
  if (year) {
    const full = build(year.length === 2 ? 2000 + Number(year) : Number(year));
    return isDay(full) ? full : null;
  }
  const thisYear = Number(today.slice(0, 4));
  const guess = [build(thisYear), build(thisYear - 1)].find(
    (candidate) => isDay(candidate) && candidate <= today,
  );
  return guess ?? null;
}

/** Read an amount in pence. Negative means money out where the bank uses signs. */
export function readPence(text: string): number | null {
  const value = text.replace(/[£\s"]/g, "").replace(/GBP/i, "");
  const match = /^([(+-])?([\d,]+)(?:\.(\d{1,2}))?\)?(CR|DR|-)?$/i.exec(value);
  if (!match) return null;
  const [, sign, pounds = "", pence = "", suffix = ""] = match;
  const total = Number(pounds.replaceAll(",", "")) * 100 + Number(pence.padEnd(2, "0"));
  if (!Number.isSafeInteger(total)) return null;
  return sign === "-" || sign === "(" || /^(DR|-)$/i.test(suffix) ? -total : total;
}

const DIRECT_DEBIT = /\bDIRECT DEBIT\b|\bDDR?\b|\bD\/D\b/;
const STANDING_ORDER = /\bSTANDING ORDER\b|\bS\/?O\b|\bSTO\b/;
const CARD = /\bCARD\b|\bPOS\b|\bVIS\b|\bDEB\b|\bVISA\b|\bMASTERCARD\b|\bCONTACTLESS\b/;
const MONEY_IN = /\bBGC\b|\bFPI\b|\bCREDIT FROM\b|\bSALARY\b|\bPENSION\b|\bREFUND\b|\bINTEREST PAID\b|\bCR$/;

function kindOf(type: string, description: string): PaymentKind {
  for (const text of [type.toUpperCase(), description.toUpperCase()]) {
    if (DIRECT_DEBIT.test(text)) return "direct-debit";
    if (STANDING_ORDER.test(text)) return "standing-order";
    if (CARD.test(text)) return "card";
  }
  return "other";
}

/** Split delimited text into rows. Quoted cells may hold the delimiter, quotes and line breaks. */
export function readRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') cell += text[++i];
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell.trim() === "") {
      cell = "";
      quoted = true;
    } else if (char === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (char === "\n") {
      rows.push([...row, cell.trim()]);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  if (cell || row.length) rows.push([...row, cell.trim()]);
  return rows.filter((cells) => cells.some(Boolean));
}

interface Columns {
  day: number;
  description: number[];
  type: number;
  out: number;
  /** One signed column, rather than separate columns for money out and in. */
  signed: boolean;
}

const HEADERS = {
  day: /^(transaction |posting |value )?date\b|^started date|^completed date/i,
  out: /^(debit|paid out|money out|withdrawn|out)\b/i,
  amount: /^(amount|value)\b/i,
  type: /^(transaction )?type$|^subcategory$|^transaction code$/i,
  description:
    /^(transaction )?descriptions?$|^details?$|^narrative|^memo$|^payee|^name$|^counter ?party$|^transactions?$|^reference$/i,
};

function columnsFromHeader(cells: string[]): Columns | null {
  const find = (pattern: RegExp): number => cells.findIndex((cell) => pattern.test(cell));
  const day = find(HEADERS.day);
  const separate = find(HEADERS.out);
  const out =
    separate >= 0 ? separate : cells.findIndex((c) => HEADERS.amount.test(c) && !HEADERS.day.test(c));
  const description = cells.flatMap((cell, index) => (HEADERS.description.test(cell) ? [index] : []));
  if (day < 0 || out < 0 || description.length === 0) return null;
  return { day, out, description, type: find(HEADERS.type), signed: separate < 0 };
}

/** Some banks export no header row, so work the columns out from the first row that reads. */
function columnsFromContent(rows: string[][], today: Day): Columns | null {
  for (const cells of rows.slice(0, 5)) {
    const day = cells.findIndex((cell) => readDay(cell, today) !== null);
    const out = cells.findIndex((cell, index) => index !== day && readPence(cell) !== null);
    const words = cells.flatMap((cell, index) =>
      index !== day && /[A-Za-z]{3}/.test(cell) ? [{ index, length: cell.length }] : [],
    );
    const longest = words.sort((a, b) => b.length - a.length)[0];
    if (day >= 0 && out >= 0 && longest) {
      return { day, out, description: [longest.index], type: -1, signed: true };
    }
  }
  return null;
}

function readTable(rows: string[][], today: Day): Statement | null {
  const headerAt = rows.slice(0, 20).findIndex((cells) => columnsFromHeader(cells) !== null);
  const columns = headerAt >= 0 ? columnsFromHeader(rows[headerAt] ?? []) : columnsFromContent(rows, today);
  if (!columns) return null;
  const body = rows.slice(headerAt + 1);
  const outgoingIsNegative =
    columns.signed && body.some((cells) => (readPence(cells[columns.out] ?? "") ?? 0) < 0);
  const statement: Statement = { transactions: [], unread: [] };
  for (const cells of body) {
    const day = readDay(cells[columns.day] ?? "", today);
    const amount = readPence(cells[columns.out] ?? "");
    const description = columns.description
      .map((index) => cells[index] ?? "")
      .filter(Boolean)
      .join(" ");
    if (amount === null || amount === 0) {
      if (day === null || !columns.signed) continue;
    }
    if (day === null || amount === null || !description) {
      statement.unread.push(cells.join(", "));
      continue;
    }
    if (outgoingIsNegative ? amount > 0 : MONEY_IN.test(description.toUpperCase())) continue;
    const kind = kindOf(columns.type >= 0 ? (cells[columns.type] ?? "") : "", description);
    statement.transactions.push({ day, description, pence: Math.abs(amount), kind });
  }
  return statement;
}

const LINE_DAY =
  /^\s*(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}[ -][A-Za-z]{3,9}(?:[ -]\d{4}|[ -]\d{2}(?=\s))?)\s+(.*)$/;
const LINE_MONEY = /(?:^|\s)([+-]?£?[\d,]+\.\d{2}(?:\s?(?:CR|DR))?)/gi;

/** Read lines copied from a PDF: a date, words, an amount and perhaps a balance. */
function readLines(text: string, today: Day): Statement {
  const statement: Statement = { transactions: [], unread: [] };
  let day: Day | null = null;
  for (const line of text.split(/\r?\n/)) {
    const dated = LINE_DAY.exec(line);
    if (dated) day = readDay(dated[1] ?? "", today);
    const rest = dated?.[2] ?? line;
    const money = [...rest.matchAll(LINE_MONEY)];
    const first = money[0];
    if (!first) continue;
    const description = rest.slice(0, first.index).trim();
    if (!/[A-Za-z]{2}/.test(description) || /\bBALANCE\b/i.test(description)) continue;
    const amount = readPence(first[1] ?? "");
    if (day === null || amount === null) {
      statement.unread.push(line.trim());
      continue;
    }
    if (/^\+|CR$/i.test(first[1] ?? "") || MONEY_IN.test(description.toUpperCase())) continue;
    statement.transactions.push({ day, description, pence: Math.abs(amount), kind: kindOf("", description) });
  }
  return statement;
}

/** Read a bank statement in any of the shapes UK banks export, or lines pasted from a PDF. */
export function readStatement(text: string, today: Day): Statement {
  if (text.length > MAX_CHARS) throw new Error("That file is too big to be a bank statement.");
  const clean = text.replace(/^\uFEFF/, "").replace(/\u00A0/g, " ");
  let best: Statement = { transactions: [], unread: [] };
  for (const delimiter of [",", "\t", ";", "|"]) {
    const rows = readRows(clean, delimiter);
    if (!rows.some((cells) => cells.length >= 3)) continue;
    const statement = readTable(rows, today);
    if (statement && statement.transactions.length > best.transactions.length) best = statement;
  }
  const lines = readLines(clean, today);
  return lines.transactions.length > best.transactions.length ? lines : best;
}

const NOISE =
  /\b(DIRECT DEBIT|STANDING ORDER|CARD PAYMENT|CONTACTLESS|DDR?|D\/D|S\/?O|STO|POS|VIS|DEB|VISA|MASTERCARD|PAYMENT|FIRST|TO|ON|REF|REFERENCE|MANDATE( NO)?|LTD|LIMITED|PLC|GB|GBR|UK|CO)\b/g;

/** The part of a description that stays the same each time the payment is taken. */
export function payeeOf(description: string): string {
  const words = description
    .toUpperCase()
    .replace(/\b\d{1,2}[ -]?(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\b/g, " ")
    .replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, " ")
    .replace(NOISE, " ")
    .split(/[\s,*]+/)
    .filter((word) => /[A-Z&]/.test(word) && !/\d{3}/.test(word));
  return words
    .slice(0, 4)
    .join(" ")
    .replace(/[-./:]+$/, "")
    .trim();
}

const median = (values: number[]): number =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

const RHYTHMS: readonly { interval: Interval; from: number; to: number; needs: number }[] = [
  { interval: "weekly", from: 6, to: 8, needs: 4 },
  { interval: "monthly", from: 26, to: 35, needs: 3 },
  { interval: "quarterly", from: 84, to: 98, needs: 3 },
  { interval: "yearly", from: 355, to: 375, needs: 2 },
];

function rhythmOf(days: Day[], arranged: boolean): Interval | null {
  if (days.length < 2) return arranged ? "unknown" : null;
  const gaps = days.slice(1).map((day, index) => daysBetween(days[index] ?? day, day));
  const typical = median(gaps);
  const rhythm = RHYTHMS.find(({ from, to }) => typical >= from && typical <= to);
  if (!rhythm) return arranged ? "unknown" : null;
  if (!arranged) {
    const steady = gaps.every((gap) => gap >= rhythm.from && gap <= rhythm.to);
    if (days.length < rhythm.needs || !steady) return null;
  }
  if (rhythm.interval === "monthly" && gaps.length >= 2 && gaps.every((gap) => gap === 28))
    return "four-weekly";
  return rhythm.interval;
}

const STEP_DAYS: Partial<Record<Interval, number>> = { weekly: 7, "four-weekly": 28 };
const STEP_MONTHS: Partial<Record<Interval, number>> = { monthly: 1, unknown: 1, quarterly: 3, yearly: 12 };

/** The first due day on or after a given day. */
export function dueFrom(payment: Pick<RegularPayment, "interval" | "nextDue">, from: Day): Day {
  const { interval, nextDue } = payment;
  const months = STEP_MONTHS[interval];
  if (months) {
    let due = nextDue;
    for (let step = months; due < from; step += months) due = addMonths(nextDue, step);
    return due;
  }
  const days = STEP_DAYS[interval] ?? 7;
  const late = daysBetween(nextDue, from);
  return late <= 0 ? nextDue : addDays(nextDue, Math.ceil(late / days) * days);
}

/** One company can take two separate payments. Split them when their amounts are far apart. */
function splitByAmount(group: Transaction[]): Transaction[][] {
  const months = new Set(group.map(({ day }) => day.slice(0, 7))).size;
  if (group.length < months * 1.5 || months < 2) return [group];
  const clusters: Transaction[][] = [];
  for (const item of group) {
    const match = clusters.find((cluster) => {
      const typical = median(cluster.map(({ pence }) => pence));
      return Math.abs(item.pence - typical) <= typical * 0.25;
    });
    if (match) match.push(item);
    else clusters.push([item]);
  }
  const weekly = rhythmOf(
    group.map(({ day }) => day),
    false,
  );
  return weekly === "weekly" ? [group] : clusters;
}

/**
 * Find the payments that will stop with the account. A Direct Debit or standing order counts even
 * if it appears once, because the bank cancels the arrangement itself. A card payment must repeat.
 */
export function findRegularPayments(transactions: Transaction[], today: Day): RegularPayment[] {
  const groups = new Map<string, Transaction[]>();
  for (const item of [...transactions].sort((a, b) => a.day.localeCompare(b.day))) {
    const payee = payeeOf(item.description);
    if (!payee) continue;
    const key = `${item.kind} ${payee}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const lastDay =
    transactions
      .map(({ day }) => day)
      .sort()
      .at(-1) ?? today;
  const found: RegularPayment[] = [];
  for (const [key, group] of groups) {
    for (const cluster of splitByAmount(group)) {
      const latest = cluster.at(-1);
      if (!latest) continue;
      const arranged = latest.kind === "direct-debit" || latest.kind === "standing-order";
      const days = cluster.map(({ day }) => day);
      const interval = rhythmOf(days, arranged);
      if (!interval) continue;
      const usualGap = {
        weekly: 7,
        "four-weekly": 28,
        monthly: 31,
        quarterly: 92,
        yearly: 366,
        unknown: 366,
      }[interval];
      if (daysBetween(latest.day, lastDay) > usualGap * 1.6) continue;
      const dayOfMonth = median(days.map((day) => Number(day.slice(8))));
      const months = STEP_MONTHS[interval];
      const following = months
        ? addMonths(latest.day, months, dayOfMonth)
        : addDays(latest.day, STEP_DAYS[interval] ?? 7);
      const base = { interval, nextDue: following };
      const id = `${key} ${found.filter((other) => other.id.startsWith(key)).length + 1}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
      found.push({
        id,
        payee: payeeOf(latest.description),
        kind: latest.kind,
        interval,
        pence: latest.pence,
        nextDue: dueFrom(base, today),
        seen: cluster.map(({ day, pence }) => ({ day, pence })),
      });
    }
  }
  return found.sort((a, b) => a.nextDue.localeCompare(b.nextDue) || a.id.localeCompare(b.id));
}
