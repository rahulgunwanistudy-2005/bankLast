# Status

**Done:** plan, `order-guard/`, `engine/` (calendar, triage, order, sources, banks), property tests.

**Written but not tested:** `engine/statement.ts` and the payee patterns in `engine/triage.ts`.

**Next**

1. Test the statement reader: five or more formats, then 60 labelled statements with a third held back.
2. Spike: one bill in a company window on a second origin, then two slow windows in a row.
3. `partner-kit/`, three partners, her workspace, model proxy, Otari, end-to-end and leak tests.

**Findings that shape the spike**

- The runtime pauses its 90 seconds for consent cards, but not while a company's window is open. Confirm results with the company's server, using the handle.
- Pass the handle through `slyData`: a `prepare` action writes it, `allow.to_downstream` sends it, and the partner's action reads it.
- Stage 1 has not been run yet, and nothing is deployed.
