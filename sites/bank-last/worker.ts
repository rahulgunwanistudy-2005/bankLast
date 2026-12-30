import { DurableObject } from "cloudflare:workers";
import * as v from "valibot";

interface Env {
  ASSETS: Fetcher;
  ALLOWANCE: DurableObjectNamespace<Allowance>;
  /** An OpenAI-compatible API, such as https://api.otari.ai/api/v1. */
  LLM_BASE_URL: string;
  /** Secret. Without it the page still works, and the chat asks for the visitor's key. */
  LLM_API_KEY?: string;
  LLM_MODEL: string;
  DAILY_CALLS: string;
  VISITOR_CALLS: string;
}

const MAX_BODY = 60_000;
const MAX_TOKENS = 700;
const USED_UP =
  "The free allowance on this site is used up for today. Everything on the page still works without the chat. To keep chatting, add your own key in AI model settings.";

const ChatRequest = v.object({
  model: v.string(),
  messages: v.pipe(v.array(v.looseObject({ role: v.string() })), v.minLength(1), v.maxLength(80)),
  tools: v.optional(v.pipe(v.array(v.looseObject({ type: v.literal("function") })), v.maxLength(24))),
  tool_choice: v.optional(v.picklist(["auto", "none", "required"])),
  stream: v.optional(v.boolean()),
});

/** Counts free model calls for the whole site and for each visitor, for one day. */
export class Allowance extends DurableObject<Env> {
  async take(visitor: string): Promise<boolean> {
    const counts = await this.ctx.storage.get<number>(["all", visitor]);
    const all = counts.get("all") ?? 0;
    const mine = counts.get(visitor) ?? 0;
    if (all >= Number(this.env.DAILY_CALLS) || mine >= Number(this.env.VISITOR_CALLS)) return false;
    await this.ctx.storage.put({ all: all + 1, [visitor]: mine + 1 });
    if (all === 0) await this.ctx.storage.setAlarm(Date.now() + 2 * 86_400_000);
    return true;
  }

  override async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}

/** A normal answer that holds a message from the site. Status 200, so nothing reads it as an outage. */
function siteSays(text: string, stream: boolean): Response {
  const base = { id: "bank-last", created: 0, model: "bank-last" };
  if (!stream) {
    const choices = [{ index: 0, message: { role: "assistant", content: text }, finish_reason: "stop" }];
    return Response.json({ ...base, object: "chat.completion", choices });
  }
  const chunk = (delta: object, finish_reason: string | null): string =>
    `data: ${JSON.stringify({ ...base, object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
  const body = `${chunk({ role: "assistant", content: text }, null)}${chunk({}, "stop")}data: [DONE]\n\n`;
  return new Response(body, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store" },
  });
}

async function visitorKey(request: Request, day: string): Promise<string> {
  const address = request.headers.get("CF-Connecting-IP") ?? "local";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${day} ${address}`));
  return `visitor-${[...new Uint8Array(digest.slice(0, 12))].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

async function chat(request: Request, env: Env): Promise<Response> {
  if (request.headers.get("Origin") !== new URL(request.url).origin)
    return new Response("Not allowed.", { status: 403 });
  const text = await request.text();
  if (text.length > MAX_BODY) return new Response("That message is too long.", { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response("That wasn't readable.", { status: 400 });
  }
  const parsed = v.safeParse(ChatRequest, body);
  if (!parsed.success || parsed.output.model !== env.LLM_MODEL) {
    return new Response("This free allowance is only for this page's own assistant.", { status: 400 });
  }
  const { messages, tools, tool_choice, stream = false } = parsed.output;
  if (!env.LLM_API_KEY) return siteSays(USED_UP, stream);
  const day = new Date().toISOString().slice(0, 10);
  const allowance = env.ALLOWANCE.get(env.ALLOWANCE.idFromName(day));
  if (!(await allowance.take(await visitorKey(request, day)))) return siteSays(USED_UP, stream);

  const upstream = await fetch(`${env.LLM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.LLM_API_KEY}` },
    body: JSON.stringify({
      model: env.LLM_MODEL,
      messages,
      ...(tools?.length && { tools, tool_choice: tool_choice ?? "auto" }),
      stream,
      max_tokens: MAX_TOKENS,
    }),
  });
  if (!upstream.ok) {
    console.error(JSON.stringify({ event: "model_refused", status: upstream.status }));
    return siteSays(
      "The free assistant isn't answering just now. Everything on the page still works.",
      stream,
    );
  }
  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "text/event-stream",
      "Cache-Control": "no-store",
    },
  });
}

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/llm/v1/chat/completions" && request.method === "POST") return chat(request, env);
    if (pathname === "/llm/v1/models") {
      return Response.json({ object: "list", data: [{ id: env.LLM_MODEL, object: "model" }] });
    }
    if (pathname.startsWith("/llm/")) return new Response("Not found.", { status: 404 });
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
