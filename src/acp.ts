// A coding agent, driven by the Agent Client Protocol: https://agentclientprotocol.com/protocol/schema. Routes starts the program its owner already has, gives it
// the task, shows what it says, and puts to the person each thing it asks leave for. It never signs in for anybody, and never says yes for them.
import { spawn } from "node:child_process";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import type { Agent } from "./agents.ts";
import { masked, ownFolder, recordLeft } from "./handover.ts";
import { without } from "./plugs.ts";
import { signal, type Signal } from "./signals.ts";
import { seen } from "./work.ts";
import { processes, type Proc } from "./writer.ts";

/** What an agent sends is shown in its owner's terminal, so nothing in it may move the cursor, change the colours or set the title. */
export const clean = (s: unknown): string => String(s ?? "").replace(/\x1b(?:\][^\x07\x1b]*(?:\x07|\x1b\\)?|[P^_X][^\x1b]*(?:\x1b\\)?|\[[0-?]*[ -/]*[@-~]|.)?/g, "").replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
export interface Choice { id: string; name: string; kind: string }
export interface Side {
  cwd: string; path?: string; model?: string; /** Its words, as they come. */ say: (t: string) => void; /** One line on something it does. */ does: (t: string) => void;
  /** What the person says to a request. Undefined: nobody is there to say, so it isn't allowed. */
  allow: (what: string, l: Choice[]) => Promise<string | undefined>;
  /** What the person wants next. Empty: they have finished. */ more: () => Promise<string>;
  /** It has said nothing for a while, and nothing that it started is running; or it says that its company refuses, and that it tries again. True: hand its work on. False: go on waiting. `spoke` ends the question when the agent says something after all. */
  quiet?: (minutes: number, spoke: AbortSignal, says?: Signal) => Promise<boolean>; /** How long a while is, in milliseconds. */ patience?: number;
}
export interface End { how: "done" | "ran_out" | "stopped" | "wrong"; why?: Signal; say?: string; handover?: string }
const GROUP = process.platform !== "win32";

/** One conversation, from its start to the person's last word. */
export async function converse(a: Agent, task: string, x: Side): Promise<End> {
  const env: NodeJS.ProcessEnv = { ...without(a.id, process.env), ...a.env, ...(x.path ? { PATH: x.path } : {}) }; delete env.ROUTES_HEARD;
  const p = spawn(a.command, a.args, { cwd: x.cwd, env, stdio: ["pipe", "pipe", "pipe"], detached: GROUP }); let err = "", gone: string | undefined, serial = 0, last = "", session = "", began = false, asking = false, stopping = false, turn = false, clock: NodeJS.Timeout | undefined, spoke: AbortController | undefined, hand: ((w?: Signal) => void) | undefined, refused: Signal | undefined; const running = new Set<string>(), patience = x.patience ?? 180_000;
  // Told to come back in two hours, many agents wait those two hours and say nothing. Nobody can hear that, so the silence itself is put to the person.
  const awake = () => { clearTimeout(clock); spoke?.abort(); spoke = undefined; if (turn && x.quiet) clock = setTimeout(() => void wonder(), patience); };
  const wonder = async (says?: Signal) => { if (!turn || asking || (running.size && !says)) return awake(); clearTimeout(clock); const s = spoke = new AbortController(); if (await x.quiet!(Math.max(1, Math.round(patience / 6e4)), s.signal, says) && !s.signal.aborted) hand?.(says); else if (!s.signal.aborted) awake(); };
  /** Some say in their own words that a request was refused and is tried again. It is only ever put to the person, because an AI could write the same. */
  const again = (m: any): Signal | undefined => { const u = m.params?.update, t = u?.sessionUpdate === "agent_message_chunk" ? clean(u.content?.text) : ""; if (!/^\s*(?:model |api )?request failed\W+retrying\b/i.test(t)) return undefined; const w = signal({ message: t.replace(/\(attempt \d+\)|\bin [\d.]+ ?m?s\b/gi, "") }); /* When it tries again isn't when the plan opens. */ return w.kind === "limit" || w.kind === "pay" ? w : undefined; };
  const waits = new Map<number, { ok: (r: any) => void; no: (e: any) => void }>(), put = (o: object) => { try { p.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...o })}\n`); } catch { /* it has gone */ } };
  const ask = (method: string, params: object, ms?: number) => new Promise<any>((ok, no) => { if (gone !== undefined) return no({ message: gone, closed: true }); const id = ++serial, t = ms ? setTimeout(() => { waits.delete(id); no({ message: `it didn't answer in ${ms / 1000} seconds`, closed: true }); }, ms) : undefined; waits.set(id, { ok: (r) => { clearTimeout(t); ok(r); }, no: (e) => { clearTimeout(t); no(e); } }); put({ id, method, params }); });
  const over = (say: string) => { gone ??= say; for (const w of waits.values()) w.no({ message: gone, closed: true }); waits.clear(); };
  const kill = (s: NodeJS.Signals) => { try { GROUP ? process.kill(-p.pid!, s) : p.kill(s); } catch { /* gone already */ } }, closed = new Promise<void>((f) => { p.on("exit", () => f()); p.on("error", () => f()); });
  /** Asked to end in the ordinary way first. It is waited for, because another AI may be about to change the same files. */
  const end = async () => { p.stdin.end(); if (p.exitCode === null && p.signalCode === null && p.pid) { await Promise.race([closed, new Promise((f) => setTimeout(f, 1500))]); kill("SIGTERM"); await Promise.race([closed, new Promise((f) => setTimeout(f, 5000))]); } kill("SIGKILL"); await Promise.race([closed, new Promise((f) => setTimeout(f, 1000))]); };
  p.stdin.on("error", () => {}); p.stderr.on("data", (d) => { err = (err + d).slice(-8000); }); p.on("error", (e: NodeJS.ErrnoException) => over(e.code === "ENOENT" ? `${a.command} isn't on this machine` : e.message)); p.on("exit", (c) => setTimeout(() => over(`it closed${c ? ` (${c})` : ""}`), 200));
  /** What was said and done, kept in the project's own folder for whoever goes on: the words first, then what they led to. */
  let file = "", unkept = ""; const line_ = (o: object) => { if (file) try { appendFileSync(file, `${JSON.stringify({ timestamp: new Date().toISOString(), ...o })}\n`, { mode: 0o600 }); } catch { /* the page is written without it */ } }, keep = (type: "user" | "assistant", t: string) => { if (t.trim()) line_({ type, message: { role: type, content: masked(t) } }); }, flush = () => { keep("assistant", unkept); unkept = ""; };
  const doing = new Map<string, { tool: string; input: any; out: string }>(), hidden = (v: unknown) => { const t = masked(JSON.stringify(v) ?? "null"); try { return JSON.parse(t); } catch { return t.slice(0, 2000); } };
  /** Each thing it does comes in parts. It is kept once, when it has ended. */
  const act = (u: any) => { const id = String(u.toolCallId), d = doing.get(id) ?? { tool: "", input: undefined, out: "" }; doing.set(id, d); d.tool = u.kind === "edit" ? "edit" : d.tool || String(u.name ?? u.kind ?? u.title ?? "a tool"); if (u.rawInput && typeof u.rawInput === "object" && Object.keys(u.rawInput).length) d.input = u.rawInput;
    for (const c of Array.isArray(u.content) ? u.content : []) { if (c?.type === "content" && c.content?.type === "text") d.out = c.content.text; if (c?.type === "diff" && typeof c.path === "string") { d.tool = "edit"; d.input = { path: c.path }; } } if (!d.out && u.rawOutput) d.out = typeof u.rawOutput === "string" ? u.rawOutput : String(u.rawOutput.output ?? u.rawOutput.stdout ?? "");
    if (u.status !== "completed" && u.status !== "failed") return; doing.delete(id); flush(); line_({ type: "did", tool: d.tool, input: hidden(d.input ?? { title: u.title }), out: masked(clean(d.out)).slice(-8000), ...(u.status === "failed" ? { ok: false } : {}) }); };
  const told = (m: any): void => { const u = m.params?.update; if (!u || (session && m.params.sessionId !== session)) return;
    if ((u.sessionUpdate === "tool_call" || u.sessionUpdate === "tool_call_update") && typeof u.toolCallId === "string") { act(u); if (u.status === "completed" || u.status === "failed") running.delete(u.toolCallId); else if (u.status === "in_progress") running.add(u.toolCallId); }
    if (u.sessionUpdate === "agent_message_chunk" && u.content?.type === "text") { const t = clean(u.content.text); last += t; unkept += t; x.say(t); }
    else if (u.sessionUpdate === "tool_call") { if (!began) { began = true; seen(x.cwd, a.id); } const t = clean(u.title).replace(/\s+/g, " ").trim(); if (t) x.does(t.slice(0, 200)); } };
  const asked = async (m: any) => {
    if (m.method !== "session/request_permission") return put({ id: m.id, error: { code: -32601, message: "Routes doesn't do that" } });
    if (!began) { began = true; seen(x.cwd, a.id); } const c = m.params?.toolCall ?? {}, raw = c.rawInput, cmd = raw && typeof raw === "object" ? raw.command ?? raw.cmd ?? raw.file_path ?? raw.path : undefined, title = clean(c.title).trim(), whole = clean(Array.isArray(cmd) ? cmd.join(" ") : typeof cmd === "string" ? cmd : "").trim(), l: Choice[] = (Array.isArray(m.params?.options) ? m.params.options : []).filter((o: any) => typeof o?.optionId === "string").map((o: any) => ({ id: o.optionId, name: clean(o.name).replace(/\s+/g, " ").slice(0, 100), kind: String(o.kind ?? "") }));
    asking = true; const said = stopping ? undefined : await x.allow([title, whole && !title.includes(whole) ? whole : ""].filter(Boolean).join("\n") || "Something it doesn't name", l); asking = false; awake();
    const pick = l.find((o) => o.id === said) ?? l.find((o) => o.kind === "reject_once") ?? undefined; put({ id: m.id, result: { outcome: stopping || !pick ? { outcome: "cancelled" } : { outcome: "selected", optionId: pick.id } } });
  };
  // One request at a time is put to the person, in the order they came.
  let line = Promise.resolve(); createInterface({ input: p.stdout, crlfDelay: Infinity }).on("line", (s) => { let m: any; try { m = JSON.parse(s); } catch { return; } if (!m || typeof m !== "object") return; if (m.method) { const w = turn && x.quiet ? again(m) : undefined; if (!w) awake(); else if (refused) return; else { refused = w; told(m); void wonder(w); return; } } if (m.method && m.id !== undefined) line = line.then(() => asked(m)).catch(() => {}); else if (m.method === "session/update") told(m); else if (m.id !== undefined && !m.method) { const w = waits.get(m.id); waits.delete(m.id); if (w) m.error ? w.no(m.error) : w.ok(m.result ?? {}); } });
  // Once: it is told to stop what it is doing. Twice: it is ended.
  const halt = () => { if (stopping || !session) { over("you stopped it"); kill("SIGTERM"); return; } stopping = true; put({ method: "session/cancel", params: { sessionId: session } }); }; process.on("SIGINT", halt);
  const me = (): Proc | undefined => { const f = processes()?.find((y) => y.pid === p.pid); return f ? { pid: f.pid, started: f.started, command: a.command } : undefined; };
  const wrong = (e: any): Signal => { const d = e?.data, s = signal({ status: d?.status ?? d?.statusCode ?? d?.http_status, code: d?.code ?? d?.errorKind ?? d?.error?.code, message: [e?.message, typeof d === "string" ? d : d ? JSON.stringify(d) : "", e?.closed ? err : ""].filter(Boolean).join(" ") }); return e?.code === -32000 && s.kind !== "limit" && s.kind !== "pay" ? { kind: "sign_in", say: s.say } : s; };
  let proc: Proc | undefined;
  try {
    let r: any; try { r = await ask("initialize", { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }, clientInfo: { name: "routes", title: "Routes", version: "1" } }, 60_000); if (r.protocolVersion !== 1) return { how: "wrong", say: `It speaks version ${clean(r.protocolVersion)} of the protocol, and Routes speaks version 1.` }; r = await ask("session/new", { cwd: x.cwd, mcpServers: [] }, 90_000); if (typeof r.sessionId !== "string") return { how: "wrong", say: "It didn't begin a conversation." }; }
    catch (e: any) { const w = wrong(e); return { how: "wrong", why: w, say: w.kind === "sign_in" ? `It isn't signed in. Open it once by itself, sign in there, and try again: ${a.command}` : `It didn't begin: ${clean(e?.message).slice(0, 300) || w.say}` }; }
    session = r.sessionId; proc = me();
    if (x.model) { const m = x.model.toLowerCase(), c = (r.configOptions ?? []).find((o: any) => o?.category === "model" || o?.id === "model"), flat = (l: any): any[] => (l ?? []).flatMap((o: any) => Array.isArray(o?.options) ? flat(o.options) : [o]), same = (s: unknown) => { const t = String(s ?? "").toLowerCase(); return t === m || t.split("/").pop() === m; }, own = flat(c?.options).find((o) => same(o.value) || same(o.name)), old = (r.models?.availableModels ?? []).find((o: any) => same(o.modelId) || same(o.name));
      try { if (own) await ask("session/set_config_option", { sessionId: session, configId: c.id, value: own.value }, 30_000); else if (old) await ask("session/set_model", { sessionId: session, modelId: old.modelId }, 30_000); else return { how: "wrong", say: `It doesn't offer ${x.model}, so nothing was started. Leave the model out, and it uses the one it is set to.` }; } catch (e: any) { return { how: "wrong", say: `It didn't take ${x.model}: ${clean(e?.message).slice(0, 200)}. Nothing was started.` }; } }
    try { file = join(ownFolder(x.cwd), `said-${Date.now().toString(36)}.jsonl`); } catch { /* nowhere to keep it */ }
    for (let next = task; next.trim(); next = await x.more()) {
      stopping = false; last = ""; running.clear(); refused = undefined; keep("user", next); let e: any, r2: any; turn = true; awake(); try { r2 = await Promise.race([ask("session/prompt", { sessionId: session, prompt: [{ type: "text", text: next }] }), new Promise((_, no) => { hand = (w) => no({ silent: true, says: w }); })]); } catch (y) { e = y; } turn = false; awake(); while (asking) await new Promise((f) => setTimeout(f, 50)); x.say("\n"); flush();
      if (e) { if (gone === "you stopped it") return { how: "stopped" }; const w: Signal = e.says ?? (e.silent ? { kind: "stalled", say: "It stopped saying anything" } : wrong(e)); if (e.silent) put({ method: "session/cancel", params: { sessionId: session } }); if (w.kind === "limit" || w.kind === "pay" || w.kind === "stalled") { await end(); const h = recordLeft({ program: a.id, cwd: x.cwd, why: w.kind, ...(w.until ? { until: w.until } : {}), ...(proc ? { proc } : {}), ...(file ? { transcript: file } : {}) }); return { how: "ran_out", why: w, ...(h ? { handover: h.id } : {}) }; } if (gone !== undefined) return { how: "wrong", why: w, say: `${clean(gone).slice(0, 200)}${w.words ? `. Its last words: ${clean(w.words)}` : ""}` }; x.does(`${w.say}${w.words ? `: ${clean(w.words)}` : ""}`); }
      else if (r2.stopReason === "refusal") x.does("It turned this down"); else if (r2.stopReason === "max_tokens" || r2.stopReason === "max_turn_requests") x.does("It stopped at its own limit for one turn. Say go on, and it does");
    }
    return { how: "done" };
  } finally { turn = false; awake(); process.off("SIGINT", halt); await end(); }
}
