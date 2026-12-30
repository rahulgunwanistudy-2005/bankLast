# Decisions

| Date       | Decision                                                                    | Why                                                                                                       |
| ---------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 2026-12-31 | A bill is "moved" only when the company's own server says so for our handle | The kit's 90-second limit keeps running while a company window is open, and a model's words are not proof |
| 2026-12-31 | One Durable Object per request handle, deleted by alarm                     | Consistent state, no shared tables, and every visitor's demo data is separate and temporary               |
| 2026-12-31 | Two agents: a guide, and a bank agent that alone can reach the bank         | Telling the bank can't be undone, so it gets its own permissions                                          |
| 2026-12-31 | Preact, esbuild and Node's own test runner                                  | Small bundle, no HTML strings (works with Trusted Types), few dependencies                                |
| 2026-12-31 | Copy the kit's runtime once into `vendor/` and never edit it                | Easy to update, and the build puts the same copy in every site                                            |
