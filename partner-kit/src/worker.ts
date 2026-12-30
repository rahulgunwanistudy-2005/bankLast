import { DurableObject } from "cloudflare:workers";
import partner from "partner:config";
import * as v from "valibot";
import { HOLIDAYS } from "../../engine/holidays.ts";
import { type Decision, decide, decisionSchema, HANDLE, type RequestRecord } from "./record.ts";

interface Env {
  ASSETS: Fetcher;
  REQUESTS: DurableObjectNamespace<RequestStore>;
  /** Origins that may read a request's status, separated by spaces. */
  CALLERS: string;
}

const KEEP_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_BODY = 4_000;
const Body = decisionSchema(partner);

/** One object for each request handle. It deletes itself after a week. */
export class RequestStore extends DurableObject<Env> {
  async read(): Promise<RequestRecord> {
    return (await this.ctx.storage.get<RequestRecord>("record")) ?? { state: "none" };
  }

  async decide(decision: Decision): Promise<RequestRecord> {
    const random = crypto.randomUUID().replaceAll("-", "").slice(0, 6).toUpperCase();
    const next = decide(await this.read(), decision, {
      partner,
      now: new Date(),
      random,
      holidays: HOLIDAYS,
    });
    await this.ctx.storage.put("record", next);
    await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
    return next;
  }

  override async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", Vary: "Origin", ...headers },
  });
}

async function handleRequest(request: Request, env: Env, handle: string): Promise<Response> {
  if (!HANDLE.test(handle)) return json({ problem: "That request link isn't valid." }, 400);
  const store = env.REQUESTS.get(env.REQUESTS.idFromName(handle));
  const origin = request.headers.get("Origin");

  if (request.method === "GET") {
    const allowed = origin !== null && env.CALLERS.split(" ").includes(origin);
    return json(await store.read(), 200, allowed ? { "Access-Control-Allow-Origin": origin } : {});
  }
  if (request.method !== "POST") return json({ problem: "Not allowed." }, 405, { Allow: "GET, POST" });
  // Only this company's own page may decide, and only after the person presses its button.
  if (origin !== new URL(request.url).origin) return json({ problem: "Use our own page to do this." }, 403);
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ problem: "That is too long." }, 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ problem: "We couldn't read that." }, 400);
  }
  const parsed = v.safeParse(Body, body);
  if (!parsed.success) {
    const issue = parsed.issues[0];
    return json({ problem: issue.message, field: String(issue.path?.at(-1)?.key ?? "") }, 422);
  }
  return json(await store.decide(parsed.output.decision));
}

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const match = /^\/api\/requests\/([^/]+)$/.exec(pathname);
    if (match?.[1]) return handleRequest(request, env, match[1]);
    if (pathname.startsWith("/api/")) return json({ problem: "Not found." }, 404);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
