# Evidence

| Claim                                                                                  | Command                                                   | Result                                                           | Date       |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------- | ---------- |
| No vital bill is left unpaid without a stated fallback, in 10,000 generated households | `npm test`                                                | 0 found. 2,374 households needed a fallback and 624 a short wait | 2026-12-31 |
| The test catches a broken solver                                                       | Allow a one-day gap in `engine/order.ts`, then `npm test` | The test fails, as it should                                     | 2026-12-31 |
| Notification times match the service's published table, all seven days                 | `npm test`                                                | Match                                                            | 2026-12-31 |

## Banks read by hand on 2026-12-31

HSBC, Barclays, NatWest, Royal Bank of Scotland, Santander and first direct all say they stop Direct Debits and standing orders on a sole account. That is six of the eight we want. Bank of Scotland's page returned an error. Lloyds was not opened.

## Limits we must state

- Citizens Advice says utility companies keep supplying while the estate is dealt with. Say "payments stop", never "the lights go out".
- Settle's guide says to find the vital payments before telling the bank, but its numbered steps begin with telling the bank. Don't cite it as giving our order.
- MoneyHelper was behind a bot check, so nothing is quoted from it.
