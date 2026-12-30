// Runs a job in the AI programs already on this machine, each signed in by its owner, and reads from what they print whether it worked,
// what is left, and why it stopped. The task goes from its file to the program. It isn't kept, and goes nowhere else.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { Trouble, type Hand, type Way } from "./carry.ts";
import { meters, signal, type Meter, type Signal } from "./signals.ts";

export interface Runner { /** Extra words for a program, such as what it may touch. */ args?: Record<string, string[]>; /** A command of the owner's own for a program or a way in. "{model}" is put in; the task comes on its input. */ with?: Record<string, string[]>; /** Stop a program that prints nothing for this long. Default 20 minutes. */ quiet?: number; path?: string; cwd?: string; onLeft?: (plan: string, m: Meter[]) => void; onLine?: (line: string) => void; stop?: AbortSignal }
/** Settings that would quietly move the work off the plan and onto a bill, or to another company. They are left out of what the program is given. */
export const MONEY: Record<string, string[]> = {
  "claude-code": ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY", "ANTHROPIC_MODEL"],
  codex: ["OPENAI_API_KEY", "CODEX_API_KEY", "OPENAI_BASE_URL"], opencode: [],
};
/** Ways in Routes can drive by itself. Any other needs a command in `with`. */
const OWN: Record<string, RegExp> = { "claude-code": /^anthropic-claude\/claude-code$/, codex: /^openai-chatgpt\/codex$/, opencode: /^opencode-go\/opencode$/ };
export const drives = (w: Pick<Way, "route" | "program">, o: Runner = {}) => !!(o.with?.[w.route] ?? o.with?.[w.program]) || !!OWN[w.program]?.test(w.route);

interface Reader { line(l: string): void; end(code: number | null, err: string): string }
const parse = (l: string): any => { try { const v = JSON.parse(l); return v && typeof v === "object" ? v : undefined; } catch { return undefined; } };
/** What each program prints, line by line. `bad` is called as soon as it is plain that the plan is out, so that nobody waits hours for it to open. */
const READ: Record<string, (bad: (x: Signal) => void, left: (m: Meter[]) => void) => Reader> = {
  // https://code.claude.com/docs/en/headless: one JSON object to a line, a `result` at the end, `api_retry` with a named reason on the way.
  "claude-code": (bad, left) => { let result: any; return {
    line(l) { const e = parse(l); if (!e) return; if (e.type === "result") result = e; if (e.type === "system" && e.subtype === "api_retry" && (e.usage_limit || e.error === "billing_error")) bad(signal({ code: e.error, usage_limit: e.usage_limit })); if (e.rate_limits) left(meters(e)); },
    end(code, err) { if (result && !result.is_error && code === 0 && typeof result.result === "string") return result.result; throw signal({ status: result?.api_error_status, message: `${result?.result ?? ""} ${(result?.errors ?? []).join(" ")} ${result ? "" : err}` }); } }; },
  // https://learn.chatgpt.com/docs/non-interactive-mode.md: `item.completed`, `turn.completed`, `turn.failed` and `error`.
  codex: () => { let text = "", wrong: any, done = false; return {
    line(l) { const e = parse(l); if (!e) return; if (e.type === "item.completed" && e.item?.type === "agent_message") text = String(e.item.text ?? ""); if (e.type === "turn.completed") done = true; if (e.type === "turn.failed" || e.type === "error") wrong = e.error ?? e; },
    end(code, err) { if (done && code === 0) return text; throw signal({ code: wrong?.codexErrorInfo, message: wrong ? String(wrong.message ?? JSON.stringify(wrong)) : err }); } }; },
  opencode: () => { let text = "", wrong: any; return {
    line(l) { const e = parse(l); if (!e) return; if (e.type === "text") text += String(e.part?.text ?? e.text ?? ""); if (e.type === "error") wrong = e.error ?? e; },
    end(code, err) { if (code === 0 && !wrong) return text; const d = wrong?.data ?? wrong; throw signal(wrong ? { status: d?.statusCode, headers: d?.responseHeaders, message: `${d?.message ?? ""} ${d?.responseBody ?? ""} ${wrong.name ?? ""}` } : { message: err }); } }; },
  other: () => { let text = ""; return { line(l) { text += `${l}\n`; }, end(code, err) { if (code === 0) return text.trimEnd(); throw signal({ message: err || text.slice(-2000) }); } }; },
};
function command(w: Way, task: string, o: Runner): { cmd: string[]; input: string; read: string } {
  const own = o.with?.[w.route] ?? o.with?.[w.program], extra = o.args?.[w.program] ?? [];
  if (own) return { cmd: own.map((x) => x.replaceAll("{model}", w.ask_for)), input: task, read: "other" };
  if (w.program === "claude-code") return { cmd: ["claude", "-p", "--model", w.ask_for, "--output-format", "stream-json", "--verbose", ...extra], input: task, read: "claude-code" };
  if (w.program === "codex") return { cmd: ["codex", "exec", "--json", "--model", w.ask_for, ...extra, "-"], input: task, read: "codex" };
  return { cmd: ["opencode", "run", "--format", "json", "--model", `${w.plan}/${w.ask_for}`, ...extra, task], input: "", read: "opencode" };
}
/** An attempt for `carry`: one go at the task, in one program. */
export const inProgram = (task: string, o: Runner = {}) => (w: Way, h: Hand): Promise<string> => new Promise((done, fail) => {
  const { cmd, input, read } = command(w, h.note ? `${h.note}\n\n${task}` : task, o), env: NodeJS.ProcessEnv = { ...process.env, ...(o.path ? { PATH: o.path } : {}) }; for (const k of MONEY[w.program] ?? []) delete env[k];
  let err = "", over = false, began = false, why: Signal | undefined, clock: NodeJS.Timeout;
  // In a group of its own, so that whatever it started stops with it.
  const p = spawn(cmd[0]!, cmd.slice(1), { env, cwd: o.cwd, stdio: ["pipe", "pipe", "pipe"], detached: process.platform !== "win32" });
  const kill = (s: NodeJS.Signals) => { try { process.platform === "win32" ? p.kill(s) : process.kill(-p.pid!, s); } catch { /* gone already */ } }, end = (x: Signal) => { if (why || over) return; why = x; kill("SIGTERM"); setTimeout(() => kill("SIGKILL"), 5000).unref(); };
  const awake = () => { clearTimeout(clock); clock = setTimeout(() => end({ kind: "stalled", say: "It stopped saying anything" }), (o.quiet ?? 20) * 6e4); }, r = READ[read]!(end, (m) => o.onLeft?.(w.plan, m));
  const give = () => end({ kind: "failed", say: "It was stopped" }); o.stop?.addEventListener("abort", give, { once: true });
  const leave = (f: () => void) => { if (over) return; over = true; clearTimeout(clock); o.stop?.removeEventListener("abort", give); f(); };
  awake(); p.stdin.on("error", () => {}); p.stdin.end(input);
  const lines = createInterface({ input: p.stdout, crlfDelay: Infinity }), read_ = new Promise<void>((f) => lines.on("close", f));
  lines.on("line", (l) => { awake(); if (/tool_use|command_execution|file_change|"tool"/.test(l)) began = true; r.line(l); o.onLine?.(l); }); p.stderr.on("data", (d) => { awake(); err = (err + d).slice(-20_000); });
  p.on("error", (e: NodeJS.ErrnoException) => leave(() => fail(new Trouble(e.code === "ENOENT" ? { kind: "refused", say: `${cmd[0]} isn't on this machine` } : signal(e), false))));
  const finish = async (code: number | null) => { await read_; leave(() => { if (why) return fail(new Trouble(why, began)); try { done(r.end(code, err)); } catch (e) { fail(e instanceof Error ? e : new Trouble(e as Signal, began)); } }); };
  // Something it left running may hold the pipe open after the program itself has gone. Two seconds for its last words, then all of it is stopped.
  p.on("close", finish); p.on("exit", (code) => { const t = setTimeout(() => { kill("SIGKILL"); p.stdout.destroy(); p.stderr.destroy(); lines.close(); void finish(code); }, 2000); p.once("close", () => clearTimeout(t)); });
});

/** Asks Codex how much of the ChatGPT plan is left, the way its own editor add-on does (https://learn.chatgpt.com/docs/app-server.md). Codex uses its own sign-in; nothing of it is seen here. */
export function codexLeft(path = process.env.PATH ?? "", ms = 8000): Promise<Meter[]> {
  return new Promise((done) => {
    const p = spawn("codex", ["app-server"], { env: { ...process.env, PATH: path }, stdio: ["pipe", "pipe", "ignore"] }), send = (m: object) => p.stdin.write(`${JSON.stringify(m)}\n`), end = (m: Meter[]) => { clearTimeout(t); p.kill(); done(m); }, t = setTimeout(() => end([]), ms);
    p.on("error", () => end([])); p.on("close", () => end([])); p.stdin.on("error", () => {});
    createInterface({ input: p.stdout }).on("line", (l) => { const m = parse(l); if (m?.id === 1) { send({ method: "initialized", params: {} }); send({ method: "account/rateLimits/read", id: 2 }); } else if (m?.id === 2) end(meters(m.result ?? {})); });
    send({ method: "initialize", id: 1, params: { clientInfo: { name: "routes", title: "Routes", version: "1" } } });
  });
}
