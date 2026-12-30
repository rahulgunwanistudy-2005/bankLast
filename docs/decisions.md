# Decisions

| Date       | Decision                                                                    | Why                                                                                                       |
| ---------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 2026-12-31 | A bill is "moved" only when the company's own server says so for our handle | The kit's 90-second limit keeps running while a company window is open, and a model's words are not proof |
| 2026-12-31 | One Durable Object per request handle, deleted by alarm                     | Consistent state, no shared tables, and every visitor's demo data is separate and temporary               |
| 2026-12-31 | Two agents: a guide, and a bank agent that alone can reach the bank         | Telling the bank can't be undone, so it gets its own permissions                                          |
| 2026-12-31 | Preact, esbuild and Node's own test runner                                  | Small bundle, no HTML strings (works with Trusted Types), few dependencies                                |
| 2026-12-31 | Copy the kit's runtime once into `vendor/` and never edit it                | Easy to update, and the build puts the same copy in every site                                            |
| 2026-12-31 | A payment we don't recognise keeps the bank step closed until she says what it is | It could be the rent. The spike showed this when a landlord's name wasn't recognised |
| 2026-12-31 | Each company has its own private handle field, and refuses to open without it | A leftover handle from one company can never open another, least of all the bank |
| 2026-12-31 | For a company with no agent, her own word that she arranged it counts, and is labelled as hers | Nothing else can confirm a phone call. The page never shows it as confirmed by the company |
| 2026-12-31 | The model sees kinds of bill and their state, never payees, amounts or dates | They come from the statement, which we promise not to send anywhere |
| 2026-12-31 | `npm run mutate` breaks each safety rule and checks that a test fails | fast-check's `assert` became async, and an unawaited failure passed silently |
