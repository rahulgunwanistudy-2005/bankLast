# Plan

**For a woman whose husband died on Sunday, when she is about to tell his bank, Bank Last finds the household bills that will stop with his account, and she sees the electricity and rent move safely to her name before the bank is told.**

Move the bills first. Then tell the bank.

## Shape

| Origin                    | What it is                                    | Server                                                                        |
| ------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------- |
| Bank Last                 | Her workspace, the engine and the front agent | One Worker: static files and a capped model proxy. It never sees a statement. |
| Larkmoor Energy (demo)    | Moves the electricity bill                    | Partner kit, one Durable Object per request                                   |
| Osier Street Homes (demo) | Moves the rent                                | Same kit, second configuration                                                |
| Pennant Vale Bank (demo)  | Hears last, then lists what it cancelled      | Same kit, third configuration                                                 |

```
engine/          pure functions: statement, triage, order. No clock, network or model.
order-guard/     shared tool: "do this before that", enforced
partner-kit/     shared tool: a bereavement transfer agent any company can host
sites/bank-last/ her workspace, front agent, model proxy
sites/partners/  three configurations of the kit
vendor/          unmodified agentic-web runtime
```

## How one bill moves

1. The page's code creates an unguessable handle and a request with no personal details.
2. The front agent asks the company's agent, after a consent card. The handle travels as private context, so no model sees it.
3. The company opens its own window. She types her details there. Its server records the result under the handle.
4. **Bank Last asks the company's server about that handle.** Only that answer marks a bill as moved. What a model says never does.

Step 4 is the important decision. The runtime allows 90 seconds per message and the clock keeps running while a company's window is open, so a slow form can succeed after the chat has given up.

## Riskiest assumption

Two company windows in a row, filled in slowly, stay calm and end in the right state. The spike tests exactly that.

## Design direction

Her kitchen table. Each bill is a window envelope, and when it moves, the name in the window slides from his to hers. The bank's envelope stays sealed until the end. The blue-grey print from the inside of bank envelopes is the only pattern. Everything else is quiet.

## Order of work

Spike, engine with property tests, partner kit, workspace design, free first run and Otari, failure and leak tests, reviews, deployment, submission. Feature freeze Jan 4. Submit Jan 10. Deadline Jan 11, 9:30 pm IST.
