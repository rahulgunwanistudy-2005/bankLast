import { createServer, type Server } from "node:http";

interface Message {
  role: string;
  content?: string | null;
  tool_calls?: { function: { name: string } }[];
}

interface ChatBody {
  messages: Message[];
  tools?: { function: { name: string } }[];
}

type Reply = { say: string } | { call: string; args?: object };

/** Everything the page sent to its model, for the tests that look for leaks. */
export const modelRequests: string[] = [];

/** Follows the published instructions the way a careful small model would. */
export function answer({ messages, tools = [] }: ChatBody): Reply {
  const has = (name: string): string | undefined =>
    tools.map((tool) => tool.function.name).find((tool) => tool === name || tool.includes(name));
  const from = messages.findLastIndex(({ role }) => role === "user");
  const asked = String(messages[from]?.content ?? "").toLowerCase();
  const turn = messages.slice(from + 1);
  const called = turn.flatMap(({ tool_calls = [] }) => tool_calls.map((call) => call.function.name));
  const last = String(turn.at(-1)?.content ?? "");
  const partner = has("start_in_my_name") ?? has("tell_us_someone_died");

  if (partner)
    return called.length
      ? { say: last.includes('"ok":true') ? "That's done." : "That isn't done." }
      : { call: partner };

  if (has("website_prepare_bank")) {
    if (!called.length) return { call: "website_prepare_bank" };
    if (called.length === 1 && last.includes('"ok":true')) {
      return {
        call: has("pennant_vale_bank") ?? "",
        args: { request: "Please open your form for telling you someone has died." },
      };
    }
    return {
      say: called.length > 1 ? "The bank's form was opened." : "Not yet. A bill still has to move first.",
    };
  }

  if (/stolen|lost card|recognise|using his/.test(asked)) {
    return called.length ? { say: "Phone the bank now." } : { call: "website_show_bank_first" };
  }
  if (/joint|only in his|just his|only his/.test(asked) && !called.length) {
    return { call: "website_set_account", args: { account: /joint/.test(asked) ? "joint" : "sole" } };
  }
  const bill = /electric|energy|power/.test(asked) ? "energy" : /\brent\b/.test(asked) ? "rent" : null;
  if (bill) {
    if (!called.length) return { call: "website_prepare_move", args: { bill } };
    if (called.length === 1 && last.includes('"ok":true')) {
      const tool = has(bill === "energy" ? "larkmoor_energy" : "osier_street_homes");
      return { call: tool ?? "", args: { request: "Please start this bill in the visitor's own name." } };
    }
    if (!called.includes("website_get_plan")) return { call: "website_get_plan" };
    return { say: "I've checked with the company, and the page shows where things stand." };
  }
  if (/tell (the|his) bank/.test(asked)) {
    return called.length
      ? { say: "That's as far as the bank step goes for now." }
      : { call: "bank_agent", args: { request: asked } };
  }
  return called.length ? { say: "The page shows what comes next." } : { call: "website_get_plan" };
}

export function startScriptedModel(port: number): Promise<Server> {
  const server = createServer((request, response) => {
    let text = "";
    request.on("data", (part) => {
      text += part;
    });
    request.on("end", () => {
      modelRequests.push(text);
      const reply = answer(JSON.parse(text) as ChatBody);
      const delta =
        "say" in reply
          ? { role: "assistant", content: reply.say }
          : {
              role: "assistant",
              tool_calls: [
                {
                  index: 0,
                  id: `call_${modelRequests.length}`,
                  type: "function",
                  function: { name: reply.call, arguments: JSON.stringify(reply.args ?? {}) },
                },
              ],
            };
      const chunk = (part: object, finish: string | null): string =>
        `data: ${JSON.stringify({ id: "s", object: "chat.completion.chunk", created: 0, model: "scripted", choices: [{ index: 0, delta: part, finish_reason: finish }] })}\n\n`;
      response.writeHead(200, { "Content-Type": "text/event-stream" });
      response.end(
        `${chunk(delta, null)}${chunk({}, "say" in reply ? "stop" : "tool_calls")}data: [DONE]\n\n`,
      );
    });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}
