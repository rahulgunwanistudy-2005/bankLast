import assert from "node:assert/strict";
import { test } from "node:test";
import { findRegularPayments, payeeOf, readDay, readPence, readStatement } from "../../engine/statement.ts";
import { categorise, triage } from "../../engine/triage.ts";

const TODAY = "2026-12-31";

/** The same three payments, as five differently shaped exports and one PDF paste. */
const FORMATS: Record<string, string> = {
  "separate debit and credit columns": `Transaction Date,Transaction Type,Sort Code,Account Number,Transaction Description,Debit Amount,Credit Amount,Balance
03/12/2026,DD,'00-00-00,00000000,LARKMOOR ENERGY 0098812,84.00,,1204.11
03/11/2026,DD,'00-00-00,00000000,LARKMOOR ENERGY 0098812,82.50,,1100.00
05/10/2026,DD,'00-00-00,00000000,LARKMOOR ENERGY 0098812,82.50,,1100.00
01/12/2026,SO,'00-00-00,00000000,OSIER STREET HOMES RENT,650.00,,900.00
01/11/2026,SO,'00-00-00,00000000,OSIER STREET HOMES RENT,650.00,,900.00
28/11/2026,BGC,'00-00-00,00000000,PENSION,,1400.00,2000.00
14/12/2026,DEB,'00-00-00,00000000,CORNER SHOP,6.20,,800.00`,
  "no header row, signed amounts": `03/12/2026,"LARKMOOR ENERGY DD",-84.00
03/11/2026,"LARKMOOR ENERGY DD",-82.50
05/10/2026,"LARKMOOR ENERGY DD",-82.50
01/12/2026,"OSIER STREET HOMES RENT STANDING ORDER",-650.00
01/11/2026,"OSIER STREET HOMES RENT STANDING ORDER",-650.00
28/11/2026,PENSION,"1,400.00"
14/12/2026,CORNER SHOP,-6.20`,
  "preamble, then paid out and paid in with pound signs": `"Account Name:","Flex ****1234"
"Account Balance:","£1204.11"

"Date","Transaction type","Description","Paid out","Paid in","Balance"
"03 Dec 2026","Direct debit","Larkmoor Energy","£84.00","","£1204.11"
"03 Nov 2026","Direct debit","Larkmoor Energy","£82.50","","£1204.11"
"05 Oct 2026","Direct debit","Larkmoor Energy","£82.50","","£1204.11"
"01 Dec 2026","Standing order","Osier Street Homes rent","£650.00","","£1204.11"
"01 Nov 2026","Standing order","Osier Street Homes rent","£650.00","","£1204.11"
"28 Nov 2026","Bank credit","Pension","","£1,400.00","£1204.11"
"14 Dec 2026","Visa purchase","Corner Shop","£6.20","","£1204.11"`,
  "timestamps, tabs and a payee column": `Transaction ID\tDate\tType\tName\tAmount\tCurrency
tx1\t2026-12-03T06:10:00Z\tDirect Debit\tLarkmoor Energy\t-84.00\tGBP
tx2\t2026-11-03T06:10:00Z\tDirect Debit\tLarkmoor Energy\t-82.50\tGBP
tx3\t2026-10-05T06:10:00Z\tDirect Debit\tLarkmoor Energy\t-82.50\tGBP
tx4\t2026-12-01T06:10:00Z\tStanding order\tOsier Street Homes rent\t-650.00\tGBP
tx5\t2026-11-01T06:10:00Z\tStanding order\tOsier Street Homes rent\t-650.00\tGBP
tx6\t2026-11-28T06:10:00Z\tFaster payment\tPension\t1400.00\tGBP
tx7\t2026-12-14T06:10:00Z\tCard payment\tCorner Shop\t-6.20\tGBP`,
  "semicolons, short years and a value column": `Date;Type;Description;Value;Balance
03/12/26;D/D;LARKMOOR ENERGY;-84.00;1204.11
03/11/26;D/D;LARKMOOR ENERGY;-82.50;1204.11
05/10/26;D/D;LARKMOOR ENERGY;-82.50;1204.11
01/12/26;S/O;OSIER STREET HOMES RENT;-650.00;1204.11
01/11/26;S/O;OSIER STREET HOMES RENT;-650.00;1204.11
28/11/26;BAC;PENSION;1400.00;1204.11
14/12/26;POS;CORNER SHOP;-6.20;1204.11`,
  "lines pasted from a PDF, with no years": `Your statement
Date Description Money out Money in Balance
05 Oct DD LARKMOOR ENERGY 0098812 82.50 1,100.00
01 Nov SO OSIER STREET HOMES RENT 650.00 1,017.50
03 Nov DD LARKMOOR ENERGY 0098812 82.50 935.00
28 Nov BGC PENSION 1,400.00 2,335.00
01 Dec SO OSIER STREET HOMES RENT 650.00 1,685.00
03 Dec DD LARKMOOR ENERGY 0098812 84.00 1,601.00
14 Dec VIS CORNER SHOP 6.20 1,594.80
Closing balance 1,594.80`,
};

for (const [name, text] of Object.entries(FORMATS)) {
  test(`reads ${name}`, () => {
    const { transactions, unread } = readStatement(text, TODAY);
    assert.equal(transactions.length, 6, JSON.stringify(transactions));
    assert.deepEqual(unread, []);
    const found = findRegularPayments(transactions, TODAY).map((payment) => triage(payment));
    assert.deepEqual(
      found.map(({ category, kind, pence, nextDue, interval }) => [category, kind, pence, nextDue, interval]),
      [
        ["rent", "standing-order", 65_000, "2027-01-01", "monthly"],
        ["energy", "direct-debit", 8_400, "2027-01-03", "monthly"],
      ],
    );
    assert.deepEqual(
      found[1]?.seen.map(({ day }) => day),
      ["2026-10-05", "2026-11-03", "2026-12-03"],
    );
  });
}

test("dates and amounts", () => {
  assert.equal(readDay("29/02/2027", TODAY), null);
  assert.equal(readDay("13/13/2026", TODAY), null);
  assert.equal(readDay("02 Jan", TODAY), "2026-01-02");
  assert.equal(readDay("30 December 2026", TODAY), "2026-12-30");
  assert.equal(readPence("£1,234.5"), 123_450);
  assert.equal(readPence("(84.00)"), -8_400);
  assert.equal(readPence("84.00 DR"), -8_400);
  assert.equal(readPence("eighty"), null);
});

test("unreadable or empty input gives nothing rather than a guess", () => {
  for (const text of ["", "hello", "\u0000\u0001", "a,b,c\n1,2,3", '"unclosed, quote\n03/12/2026']) {
    assert.deepEqual(findRegularPayments(readStatement(text, TODAY).transactions, TODAY), []);
  }
  assert.throws(() => readStatement("x".repeat(2_000_001), TODAY), /too big/);
});

test("a payment that stopped months ago is left out", () => {
  const rows = [
    "03/03/2026,OLD GYM DD,-20.00",
    "03/04/2026,OLD GYM DD,-20.00",
    "03/12/2026,LARKMOOR ENERGY DD,-84.00",
  ];
  const found = findRegularPayments(readStatement(rows.join("\n"), TODAY).transactions, TODAY);
  assert.deepEqual(
    found.map(({ payee }) => payee),
    ["LARKMOOR ENERGY"],
  );
});

test("payees lose their noise and unknown ones are asked about", () => {
  assert.equal(payeeOf("DIRECT DEBIT TO LARKMOOR ENERGY LTD REF 0098812"), "LARKMOOR ENERGY");
  assert.equal(payeeOf("CARD PAYMENT TO NETFLIX.COM ON 14 DEC"), "NETFLIX.COM");
  assert.equal(categorise("J PATEL"), "unknown");
  assert.equal(categorise("WESTMOOR BOROUGH COUNCIL"), "council-tax");
  assert.equal(categorise("HOME INSURANCE DIRECT"), "home-insurance");
});
