// The Model Context Protocol, for one read-only server with tools only.
// Two eras: revision 2026-07-28 (each request carries its version) and the older ones that begin with `initialize`.
import { WHAT } from "./say.ts";
import type { Routes } from "./index.ts";
import type { Live } from "./open.ts";
import { askWith, type Mine } from "./mine.ts";
import { personQuestions, runTool, TOOLS } from "./tools.ts";

const MODERN = "2026-07-28", OLDER = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"], SUPPORTED = [MODERN, ...OLDER];
const VERSION = "io.modelcontextprotocol/protocolVersion", SERVER = "io.modelcontextprotocol/serverInfo";
const CAPS = "io.modelcontextprotocol/clientCapabilities";
const INSTRUCTIONS = `${WHAT} These tools answer what somebody has and can do with it (my_ai), what is left, which AI here can take work now (who_can_work), what the rules of a plan allow, what else could carry on, how to connect it, and what has changed. `
  + "Use it when someone asks which AI plan or model to use, what else is like a plan they have, whether a use is allowed, what they can do with the plans they pay for, whether they pay for a model twice, or what to do when a limit is reached or a price changes; your own knowledge of prices and rules is likely out of date. "
  + "For a question, call can_i_use at once with only what the person said, and give them its answer: never ask them for details first, it says which of them matter. Before you really set up or run anything, use check_use with the whole job (model, application, unattended, business, no_extra_spend): only status 'ready' means go. At a limit, ask it again with used_up, and whats_left for when each plan opens. For work that should go on by itself through limits, write a job for `routes run` with the person's yes. Before building on a model, or when one is missing, use whats_ending. "
  + "Every answer has `answer` to pass on, `trust` for how far to rely on it, and `next` for what to do now: do the 'app' steps yourself, and ask the person only the 'person' ones. "
  + "It is read-only and runs on this machine. It never needs a key. Give the source and the day it was read.";
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === "object" && !Array.isArray(v);
const tools = () => TOOLS.map(({ run: _run, ...t }) => ({ ...t, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }));

/** What a person said to a form. Anything but "accept" leaves the questions open. */
type Reply = { action?: unknown; content?: unknown } | undefined;
export type Ask = (params: Obj) => Promise<Reply>;
const canAsk = (caps: unknown) => { const e = isObj(caps) ? caps.elicitation : undefined; return isObj(e) && (isObj(e.form) || Object.keys(e).length === 0); };
const form = (r: Routes, args: Obj) => {
  const q = personQuestions(r, args);
  return q.length ? { mode: "form", message: "Routes needs to know this to say whether you can use it. Answers stay on this machine.", requestedSchema: { type: "object", properties: Object.fromEntries(q.map((c) => [c.code, { type: "string", title: c.ask, description: c.setting ? `Where to look: ${c.setting.where}` : "Pick 'Not sure' if you don't know.", enum: ["Yes", "No", "Not sure"], default: "Not sure" }])) } } : undefined;
};
/** Puts a person's answers in with what the caller knew. Only codes that were asked about are taken. */
const fill = (r: Routes, args: Obj, reply: Reply): Obj => {
  const { ask_person: _a, ...rest } = args, said = reply?.action === "accept" && isObj(reply.content) ? reply.content : {}, asked = personQuestions(r, args).map((c) => c.code), with_ = (k: string, v: string) => [...(Array.isArray(args[k]) ? args[k] : []), ...asked.filter((c) => said[c] === v)];
  return { ...rest, conditions_met: with_("conditions_met", "Yes"), conditions_not_met: with_("conditions_not_met", "No") };
};

/** One message in, one message out. `ask` puts a form to the person over the older protocol; the newer one needs no help. */
export async function answer(message: unknown, live: Live, version: string, ask?: Ask, mine?: (tool: string) => Mine | Promise<Mine>): Promise<Obj | undefined> {
  const fail = (id: unknown, code: number, say: string, data?: unknown) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message: say, ...(data ? { data } : {}) } });
  if (!isObj(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") return fail(null, -32600, "Send one JSON-RPC 2.0 message");
  if (!("id" in message)) return undefined;
  const { id, method } = message;
  if (typeof id !== "string" && typeof id !== "number") return fail(null, -32600, "id must be a string or a number");
  const params = isObj(message.params) ? message.params : {}, meta = isObj(params._meta) ? params._meta : {}, asked = meta[VERSION], info = { name: "routes", title: "Routes", version };
  const modern = asked !== undefined || method === "server/discover";
  if (modern && asked !== MODERN) return fail(id, -32022, "Unsupported protocol version", { supported: SUPPORTED, requested: String(asked).slice(0, 40) });
  const done = (result: Obj) => ({ jsonrpc: "2.0", id, result: modern ? { resultType: "complete", ...result, _meta: { [SERVER]: info } } : result });
  const keep = modern ? { ttlMs: 300_000, cacheScope: "public" } : {};
  if (method === "server/discover") return done({ supportedVersions: SUPPORTED, capabilities: { tools: {} }, instructions: INSTRUCTIONS, ...keep });
  if (method === "initialize" && !modern) return done({ protocolVersion: OLDER.includes(String(params.protocolVersion)) ? params.protocolVersion : OLDER[0], capabilities: { tools: {} }, serverInfo: info, instructions: INSTRUCTIONS });
  if (method === "ping" && !modern) return done({});
  if (method === "tools/list") return done({ tools: tools(), ...keep });
  if (method === "tools/call") {
    await live.settle();
    let args = params.arguments;
    // A form is shown only if the caller asked for one, its arguments are sound, and its program can show it. Otherwise the full answer goes back at once.
    if (params.name === "check_use" && isObj(args) && args.ask_person === true && !runTool(live.routes, "check_use", args).error) {
      const given = isObj(params.inputResponses) ? params.inputResponses.settle : undefined, f = form(live.routes, args);
      if (given) args = fill(live.routes, args, given as Reply);
      else if (f && modern && canAsk(meta[CAPS])) return { jsonrpc: "2.0", id, result: { resultType: "input_required", inputRequests: { settle: { method: "elicitation/create", params: f } }, _meta: { [SERVER]: info } } };
      else if (f && !modern && ask) args = fill(live.routes, args, await ask(f));
    }
    const x = isObj(args) || args === undefined ? askWith(live.routes, String(params.name), (args ?? {}) as Obj, (await mine?.(String(params.name))) ?? { tiers: [], met: [] }) : runTool(live.routes, String(params.name), args);
    if (!x.known) return fail(id, -32602, `Unknown tool: ${String(params.name).replace(/[^\w.-]/g, "").slice(0, 60)}`);
    const result = { ...x.result, registry_built: live.routes.registry.built };
    return done({ content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result, isError: x.error });
  }
  return fail(id, -32601, "Method not found");
}

/** A whole conversation over one pipe: keeps reading while a person has a form open, so other questions are still answered. */
export function session(live: Live, version: string, send: (m: Obj) => void, patience = 300_000, mine?: (tool: string) => Mine | Promise<Mine>) {
  const waiting = new Map<string, (r: Reply) => void>(), busy = new Set<Promise<void>>(); let n = 0, forms = false;
  const ask: Ask = (params) => new Promise((resolve) => {
    const id = `routes-${++n}`, end = (r: Reply) => { clearTimeout(t); waiting.delete(id); resolve(r); }, t = setTimeout(() => end(undefined), patience);
    waiting.set(id, end); const { mode: _m, ...older } = params; send({ jsonrpc: "2.0", id, method: "elicitation/create", params: older });
  });
  return {
    receive(message: unknown): Promise<void> {
      if (isObj(message) && !("method" in message) && typeof message.id === "string" && waiting.has(message.id)) { waiting.get(message.id)!(isObj(message.result) ? message.result : undefined); return Promise.resolve(); }
      if (isObj(message) && message.method === "initialize" && isObj(message.params)) forms = canAsk(message.params.capabilities);
      const p = answer(message, live, version, forms ? ask : undefined, mine).then((r) => { if (r) send(r); }).finally(() => busy.delete(p));
      busy.add(p); return p;
    },
    /** The other side has gone: stop waiting for a person, and finish what is under way. */
    async close() { for (const end of waiting.values()) end(undefined); await Promise.all(busy); },
  };
}
