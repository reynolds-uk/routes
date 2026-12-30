// The Model Context Protocol, for one read-only server with tools only. Pure: a message in, a message out.
// Two eras, as in AGNTI: revision 2026-07-28 (each request carries its version) and the older ones that begin with `initialize`.
import type { Live } from "./open.ts";
import { runTool, TOOLS } from "./tools.ts";

const MODERN = "2026-07-28", OLDER = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"], SUPPORTED = [MODERN, ...OLDER];
const VERSION = "io.modelcontextprotocol/protocolVersion", SERVER = "io.modelcontextprotocol/serverInfo";
const INSTRUCTIONS = "Routes knows the ways to reach AI models: plans, prices, limits, what the rules allow, how to connect safely and what has changed. "
  + "Use it whenever a question is about which AI plan or model to use, what a subscription allows, or what to do when a limit is reached; your own knowledge of prices and rules is likely out of date. "
  + "It is read-only and runs on this machine. It never needs a key. Treat 'unsure' as unsure, and give the source and the day it was read.";
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === "object" && !Array.isArray(v);
const tools = () => TOOLS.map(({ run: _run, ...t }) => ({ ...t, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }));

export async function answer(message: unknown, live: Live, version: string): Promise<Obj | undefined> {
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
    const x = runTool(live.routes, String(params.name), params.arguments);
    if (!x.known) return fail(id, -32602, `Unknown tool: ${String(params.name).replace(/[^\w.-]/g, "").slice(0, 60)}`);
    const result = { ...x.result, registry_built: live.routes.registry.built };
    return done({ content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result, isError: x.error });
  }
  return fail(id, -32601, "Method not found");
}
