// Runs a job in the AI programs already on this machine, each signed in by its owner, and reads from what they print whether it worked,
// what is left, and why it stopped. The task goes from its file to the program. It isn't kept, and goes nowhere else.
import { homedir, tmpdir } from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { createInterface } from "node:readline";
import { Trouble, type Hand, type Way } from "./carry.ts";
import { costOf, nextMonth, usd, type Tokens } from "./credits.ts";
import type { State } from "./ledger.ts";
import { fill, has, isOurs, openCodeIs, OURS, ownServer, plugs } from "./plugs.ts";
import { goesOn, mayUse, meters, signal, type Meter, type Signal } from "./signals.ts";
import { background } from "./writer.ts";

export interface Runner { /** Extra words for a program, such as what it may touch. */ args?: Record<string, string[]>; /** A command of the owner's own for a program or a way in. "{model}" is put in; the task comes on its input. */ with?: Record<string, string[]>; /** Stop a program that prints nothing for this long. Default 20 minutes. */ quiet?: number; path?: string; cwd?: string; onLeft?: (plan: string, m: Meter[]) => void; /** What a way paid by use has cost, each time it is known, in US dollars. */ onSpend?: (seller: string, usd: number) => void; onLine?: (line: string) => void; stop?: AbortSignal }
/** Settings that would quietly move the work off the plan and onto a bill, or to another company. They are left out of what the program is given. */
export const MONEY: Record<string, string[]> = Object.fromEntries(OURS.map((p) => [p.id, p.not_passed_on ?? []]));
/** Ways in Routes can drive by itself. Any other needs a command in `with`. */
const OWN: Record<string, RegExp> = { "claude-code": /^(?:anthropic-claude\/claude-code|credits\/anthropic)$/, codex: /^(?:openai-chatgpt\/codex|credits\/openai)$/, opencode: /^(?:opencode-go\/opencode|credits\/.+)$/ };
/** Without the key in the settings these two would use the plan they are signed in to, and call it credit. */
export const KEY: Record<string, string> = { "claude-code credits/anthropic": "ANTHROPIC_API_KEY", "codex credits/openai": "CODEX_API_KEY" };
const onPath = (cmd: string) => (process.env.PATH ?? "").split(delimiter).some((d) => d && existsSync(join(d, cmd)));
export const drives = (w: Pick<Way, "route" | "program">, o: Runner = {}) => (w.program === "local" && onPath("ollama")) || !!(o.with?.[w.route] ?? o.with?.[w.program]) || (!!OWN[w.program]?.test(w.route) && (!KEY[`${w.program} ${w.route}`] || !!process.env[KEY[`${w.program} ${w.route}`]!]));


interface Reader { line(l: string): void; end(code: number | null, err: string): string }
const parse = (l: string): any => { try { const v = JSON.parse(l); return v && typeof v === "object" ? v : undefined; } catch { return undefined; } };
/** What each program prints, line by line. `bad` is called as soon as it is plain that the plan is out, so that nobody waits hours for it to open. */
type Cost = { usd: number } | Tokens;
const READ: Record<string, (bad: (x: Signal) => void, left: (m: Meter[]) => void, cost: (c: Cost) => void) => Reader> = {
  // https://code.claude.com/docs/en/headless: one JSON object to a line, a `result` at the end, `api_retry` with a named reason on the way.
  "claude-code": (bad, left, cost) => { let result: any; return {
    line(l) { const e = parse(l); if (!e) return; if (e.type === "result") { result = e; if (typeof e.total_cost_usd === "number") cost({ usd: e.total_cost_usd }); } if (e.type === "system" && e.subtype === "api_retry" && (e.usage_limit || e.error === "billing_error")) bad(signal({ code: e.error, usage_limit: e.usage_limit })); if (e.rate_limits) left(meters(e)); },
    end(code, err) { if (result && !result.is_error && code === 0 && typeof result.result === "string") return result.result; throw signal({ status: result?.api_error_status, message: `${result?.result ?? ""} ${(result?.errors ?? []).join(" ")} ${result ? "" : err}` }); } }; },
  // https://learn.chatgpt.com/docs/non-interactive-mode.md: `item.completed`, `turn.completed`, `turn.failed` and `error`.
  codex: (_bad, _left, cost) => { let text = "", wrong: any, done = false; return {
    line(l) { const e = parse(l); if (!e) return; if (e.type === "item.completed" && e.item?.type === "agent_message") text = String(e.item.text ?? ""); if (e.type === "turn.completed") { done = true; const u = e.usage; if (u && typeof u.input_tokens === "number" && typeof u.output_tokens === "number") cost({ input: u.input_tokens, output: u.output_tokens, cached: Number(u.cached_input_tokens) || 0 }); } if (e.type === "turn.failed" || e.type === "error") wrong = e.error ?? e; },
    end(code, err) { if (done && code === 0) return text; throw signal({ code: wrong?.codexErrorInfo, message: wrong ? String(wrong.message ?? JSON.stringify(wrong)) : err }); } }; },
  opencode: (_bad, _left, cost) => { let text = "", wrong: any; return {
    line(l) { const e = parse(l); if (!e) return; if (e.type === "text") text += String(e.part?.text ?? e.text ?? ""); if (e.type === "step_finish" && typeof e.part?.cost === "number") cost({ usd: e.part.cost }); if (e.type === "error") wrong = e.error ?? e; },
    end(code, err) { if (code === 0 && !wrong) return text; const d = wrong?.data ?? wrong; throw signal(wrong ? { status: d?.statusCode, headers: d?.responseHeaders, message: `${d?.message ?? ""} ${d?.responseBody ?? ""} ${wrong.name ?? ""}` } : { message: err }); } }; },
  other: () => { let text = ""; return { line(l) { text += `${l}\n`; }, end(code, err) { if (code === 0) return text.trimEnd(); throw signal({ message: err || text.slice(-2000) }); } }; },
};
function command(w: Way, task: string, o: Runner): { cmd: string[]; input: string; read: string } {
  const own = o.with?.[w.route] ?? o.with?.[w.program], extra = o.args?.[w.program] ?? [], model = w.ask_for ? ["--model", w.ask_for] : [];
  if (own) return { cmd: own.map((x) => x.replaceAll("{model}", w.ask_for)), input: task, read: "other" };
  if (w.program === "local") return { cmd: ["ollama", "run", w.ask_for], input: task, read: "other" };
  if (w.program === "claude-code") return { cmd: ["claude", "-p", ...model, ...(w.pays ? ["--max-budget-usd", String(w.pays.most)] : []), "--output-format", "stream-json", "--verbose", ...extra], input: task, read: "claude-code" };
  if (w.program === "codex") return { cmd: ["codex", "exec", "--json", ...model, ...extra, "-"], input: task, read: "codex" };
  // In a server of its own: the shared one would go on after a stop, and would use the settings it was first started with, not the ones given here.
  return { cmd: ownServer("opencode", ["opencode", "run", "--format", "json", "--model", `${w.pays?.seller ?? w.plan}/${w.ask_for}`, ...extra, task], o.path), input: "", read: "opencode" };
}
/** An attempt for `carry`: one go at the task, in one program. */
export const inProgram = (task: string, o: Runner = {}) => (w: Way, h: Hand): Promise<string> => new Promise((done, fail) => {
  const { cmd, input, read } = command(w, h.note ? `${h.note}\n\n${task}` : task, o), env: NodeJS.ProcessEnv = { ...process.env, ...(o.path ? { PATH: o.path } : {}), ROUTES_RUN: "1" }; for (const k of MONEY[w.program] ?? []) if (!(w.pays && /_API_KEY$/.test(k))) delete env[k];
  let spent = 0, known = false, err = "", over = false, began = false, why: Signal | undefined, clock: NodeJS.Timeout;
  // In a group of its own, so that whatever it started stops with it.
  const p = spawn(cmd[0]!, cmd.slice(1), { env, cwd: o.cwd, stdio: ["pipe", "pipe", "pipe"], detached: process.platform !== "win32" });
  const kill = (s: NodeJS.Signals) => { try { process.platform === "win32" ? p.kill(s) : process.kill(-p.pid!, s); } catch { /* gone already */ } }, end = (x: Signal) => { if (why || over) return; why = x; kill("SIGTERM"); setTimeout(() => kill("SIGKILL"), 5000).unref(); };
  const awake = () => { clearTimeout(clock); clock = setTimeout(() => end({ kind: "stalled", say: "It stopped saying anything" }), (o.quiet ?? 20) * 6e4); }, r = READ[read]!(end, (m) => o.onLeft?.(w.plan, m), (c) => { if (!w.pays) return; const n = "usd" in c ? c.usd : costOf(w.pays.row, c); if (!(n >= 0)) return; known = true; if (n) { spent += n; o.onSpend?.(w.pays.seller, n); }
    // Told step by step, so it stops at the first step past the limit. The step that went past it has been paid for.
    if (spent >= w.pays.most) end({ kind: "pay", say: `Your own limit is reached: ${usd(spent)} went on this`, until: nextMonth(Date.now()) }); });
  const give = () => end({ kind: "failed", say: "It was stopped" }); o.stop?.addEventListener("abort", give, { once: true });
  const leave = (f: () => void) => { if (over) return; over = true; clearTimeout(clock); o.stop?.removeEventListener("abort", give); f(); };
  awake(); p.stdin.on("error", () => {}); p.stdin.end(input);
  const lines = createInterface({ input: p.stdout, crlfDelay: Infinity }), read_ = new Promise<void>((f) => lines.on("close", f));
  lines.on("line", (l) => { awake(); if (/tool_use|command_execution|file_change|"tool"/.test(l)) began = true; r.line(l); o.onLine?.(l); }); p.stderr.on("data", (d) => { awake(); err = (err + d).slice(-20_000); });
  p.on("error", (e: NodeJS.ErrnoException) => leave(() => fail(new Trouble(e.code === "ENOENT" ? { kind: "refused", say: `${cmd[0]} isn't on this machine` } : signal(e), false))));
  const finish = async (code: number | null) => { await read_; leave(() => { if (why) return fail(new Trouble(why, began)); try { const said = r.end(code, err); if (w.pays && !known) o.onSpend?.(w.pays.seller, NaN); done(said); } catch (e) { fail(e instanceof Error ? e : new Trouble(e as Signal, began)); } }); };
  // Something it left running may hold the pipe open after the program itself has gone. Two seconds for its last words, then all of it is stopped.
  p.on("close", finish); p.on("exit", (code) => { const t = setTimeout(() => { kill("SIGKILL"); p.stdout.destroy(); p.stderr.destroy(); lines.close(); void finish(code); }, 2000); p.once("close", () => clearTimeout(t)); });
});

/** Asks Codex how much of the ChatGPT plan is left, the way its own editor add-on does (https://learn.chatgpt.com/docs/app-server.md). Codex uses its own sign-in; nothing of it is seen here. */
export const codexLeft = async (path?: string, ms?: number): Promise<Meter[]> => (await codexSays(path, ms)).meters;
/** Ends a program that was only asked something, with whatever it started, and lets go of what it was saying. */
const shut = (p: ReturnType<typeof spawn>) => { try { if (p.pid && process.platform !== "win32" && p.exitCode === null) process.kill(-p.pid, "SIGTERM"); else p.kill(); } catch { p.kill(); } p.stdout?.destroy(); };
/** What a program says of its own account. `on`: it can go on past the plan for money. `size`: its own word for the size of the plan. */
export interface Told { meters: Meter[]; may?: boolean; on?: boolean; size?: string; /** The model it is set to, when that isn't among those it offers for this account. Empty: it was asked, and all is well. */ odd_model?: string }
/** The model Codex is set to in its own settings, if its owner chose one and it goes to OpenAI. Only that line is used. */
export function codexModel(home = process.env.CODEX_HOME ?? join(homedir(), ".codex")): string | undefined { let t = ""; try { t = readFileSync(join(home, "config.toml"), "utf8"); } catch { return undefined; } const top = t.split(/^\s*\[/m)[0]!, word = (k: string) => new RegExp(`^\\s*${k}\\s*=\\s*["']([^"'\\n]+)["']`, "m").exec(top)?.[1]; return word("model_provider") && word("model_provider") !== "openai" || word("profile") || word("openai_base_url") ? undefined : word("model"); }
/** The same, when Codex has said that it doesn't offer it, and it hasn't been changed since. */
export const oddModel = (s: State | undefined): string | undefined => { const m = s?.told?.["openai-chatgpt"]?.odd_model; return m && m === codexModel() ? m : undefined; };
/** What Codex says of the plan it is signed in to: what is left, whether it may be used now, whether bought credits are held, and the size of the plan. */
export function codexSays(path = process.env.PATH ?? "", ms = 8000): Promise<Told> {
  return new Promise((done) => {
    const p = spawn("codex", ["app-server"], { env: { ...process.env, PATH: path }, stdio: ["pipe", "pipe", "ignore"], detached: process.platform !== "win32" }), send = (m: object) => p.stdin.write(`${JSON.stringify(m)}\n`), set = codexModel(), end = (m: Meter[], r?: any, odd?: string) => { clearTimeout(t); shut(p); const may = mayUse(r), on = goesOn(r), size = (r?.rateLimitsByLimitId?.codex ?? r?.rateLimits)?.planType; done({ meters: m, ...(may === undefined ? {} : { may }), ...(on === undefined ? {} : { on }), ...(typeof size === "string" ? { size } : {}), ...(odd === undefined ? {} : { odd_model: odd }) }); };
    let got: any, t = setTimeout(() => end([]), ms);
    p.on("error", () => end([])); p.on("close", () => end(got ? meters(got) : [], got)); p.stdin.on("error", () => {});
    // The list of models is asked for only when one was chosen. If it doesn't come soon, the rest is told without it.
    createInterface({ input: p.stdout }).on("line", (l) => { const m = parse(l); if (m?.id === 1) { send({ method: "initialized", params: {} }); send({ method: "account/rateLimits/read", id: 2 }); } else if (m?.id === 2) { got = m.result ?? {}; if (!set) return end(meters(got), m.result); clearTimeout(t); t = setTimeout(() => end(meters(got), got), Math.min(ms, 3000)); send({ method: "model/list", id: 3, params: { includeHidden: true, limit: 500 } }); }
      else if (m?.id === 3 && got) { const l = m.result?.data; end(meters(got), got, Array.isArray(l) && l.length && !m.result.nextCursor ? l.some((y: any) => y?.model === set || y?.id === set) ? "" : set : undefined); } });
    send({ method: "initialize", id: 1, params: { clientInfo: { name: "routes", title: "Routes", version: "1" } } });
  });
}
/** What Claude Code says of the plan it is signed in to, in its own /usage report: what is left, and whether usage credits are on. It asks no model and uses up none of the plan.
 *  A key in the environment is left out, because with one it would speak of the key. https://code.claude.com/docs/en/agent-sdk/typescript#sdkusagereport */
export function claudeSays(path = process.env.PATH ?? "", ms = 5000): Promise<Told> {
  return new Promise((done) => {
    const { ANTHROPIC_API_KEY: _k, ANTHROPIC_AUTH_TOKEN: _t, ...env } = process.env, p = spawn("claude", ["-p", "/usage", "--output-format", "stream-json", "--verbose", "--no-session-persistence", "--safe-mode"], { cwd: tmpdir(), env: { ...env, PATH: path, ROUTES_LISTEN: "off" }, stdio: ["ignore", "pipe", "ignore"], detached: process.platform !== "win32" });
    const end = (t: Told) => { clearTimeout(clock); shut(p); done(t); }, clock = setTimeout(() => end({ meters: [] }), ms); p.on("error", () => end({ meters: [] })); p.on("close", () => end({ meters: [] }));
    createInterface({ input: p.stdout }).on("line", (l) => { const u = parse(l)?.usage_report; if (u) { const on = goesOn(u); end({ meters: meters(u), ...(on === undefined ? {} : { on }) }); } });
  });
}
/** What OpenCode says is left of OpenCode Go, for somebody signed in to its Console. Version 2 has a call for it, in its own server: the one in the background if it runs, or else one for this question alone. */
export function openCodeSays(path = process.env.PATH ?? "", ms = 9000): Promise<Told> {
  if (openCodeIs(path) < 2) return Promise.resolve({ meters: [] });
  return new Promise((done) => {
    const p = spawn("opencode", ["api", ...(background(["opencode"]).length ? [] : ["--standalone"]), "experimental.usage.limits"], { cwd: tmpdir(), env: { ...process.env, PATH: path, NO_COLOR: "1" }, stdio: ["ignore", "pipe", "ignore"], detached: process.platform !== "win32" }); let out = "";
    const end = (m: Meter[]) => { clearTimeout(clock); shut(p); done({ meters: m }); }, clock = setTimeout(() => end([]), ms); p.on("error", () => end([])); p.stdout.on("data", (d) => { out += d; }); p.on("close", () => { const o = parse(out); end(o?.data ? meters(o.data) : []); });
  });
}
/** What the tools an owner added say is left, by the command each gave for it. */
export function plugsLeft(): { plan: string; meters: Meter[] }[] {
  return plugs().filter((p) => !isOurs(p.id) && p.left && p.draws_on && has(p.command)).flatMap((p) => { const [cmd, ...args] = fill(p.left!, {}), r = spawnSync(cmd!, args, { encoding: "utf8", timeout: 8000 }); let o: any; try { o = JSON.parse(r.stdout); } catch { return []; }
    return typeof o?.left === "number" && o.left >= 0 && o.left <= 1 ? [{ plan: p.draws_on!, meters: [{ used: 1 - o.left, window: String(o.window ?? "allowance").slice(0, 40), ...(typeof o.resets === "string" && !Number.isNaN(Date.parse(o.resets)) ? { resets: new Date(o.resets).toISOString() } : {}) }] }] : []; });
}
