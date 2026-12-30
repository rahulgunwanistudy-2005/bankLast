import { openExample } from "./example.ts";
import { planFor } from "./household.ts";
import { checkAnswers } from "./requests.ts";
import { store } from "./state.ts";

const { boot } = await import("./runtime/index.js" as string);
await boot("#agent-app", {
  originUrl: new URL("./", location.href).href,
  sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", location.href).href,
});
Object.assign(globalThis, { spike: { openExample, store, planFor, checkAnswers } });
setInterval(() => void checkAnswers(), 2_000);
