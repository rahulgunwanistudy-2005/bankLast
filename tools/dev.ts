import { type ChildProcess, spawn } from "node:child_process";
import path from "node:path";
import { LOCAL_PORT, originsFor } from "../sites/origins.ts";
import { startScriptedModel } from "../tests/support/scripted-model.ts";

const MODEL_PORT = LOCAL_PORT + 50;
const root = path.resolve(import.meta.dirname, "..");

/** Builds all four sites and serves each on its own origin. With no key set, a scripted model answers. */
const scripted = !process.env.LLM_API_KEY;
if (scripted) {
  await startScriptedModel(MODEL_PORT);
  process.env.LLM_BASE_URL = `http://127.0.0.1:${MODEL_PORT}`;
}
const { build } = await import("./build.ts");
await build();

const children: ChildProcess[] = Object.entries(originsFor(undefined)).map(([id, origin]) => {
  const { hostname, port } = new URL(origin);
  const args = ["dev", "--config", `dist/${id}/wrangler.json`, "--port", port, "--ip", "127.0.0.1"];
  args.push("--inspector-port", String(Number(port) + 100), "--show-interactive-dev-session=false");
  if (id === "bank-last") args.push("--var", `LLM_API_KEY:${process.env.LLM_API_KEY ?? "scripted"}`);
  console.log(`${id}: http://${hostname}:${port}`);
  return spawn(path.join(root, "node_modules/.bin/wrangler"), args, {
    cwd: root,
    stdio: ["ignore", process.env.VERBOSE ? "inherit" : "ignore", "inherit"],
    env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" },
  });
});

const stop = (): void => {
  for (const child of children) child.kill("SIGTERM");
  process.exit();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
console.log(
  scripted ? "Using the scripted model. Set LLM_API_KEY to use a real one." : "Using a real model.",
);
