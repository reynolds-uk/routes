// How any AI tool joins Routes. Four things: it can be started from a note, it can be stopped cleanly, it can say what is left, and it can say that it
// has run out. Those that come with Routes are written in the same form as anybody else's, and pass the same tests. None is preferred.
// A plug runs commands, so only its owner can add one, at a terminal. A project or an AI can't.
import { aside } from "./aside.ts";
import { spawnSync } from "./later.ts";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { SPEAKING } from "./agents.ts";
import { check } from "./schema.ts";

export type Words = (string | string[])[];
export interface Plug {
  routes_plug: "0.1"; id: string; name: string; site?: string; command: string; draws_on?: string;
  start: { open: Words; alone?: Words; task_on_input?: boolean; read?: Words; change?: Words };
  stop: "close" | "person"; come_back?: Words; left?: Words; tells?: ("ran_out" | "left" | "working")[]; not_passed_on?: string[];
}
export const OURS: Plug[] = [
  { routes_plug: "0.1", id: "claude-code", name: "Claude Code", site: "https://code.claude.com", command: "claude", draws_on: "anthropic-claude",
    start: { open: ["claude", ["--model", "{model}"], "{task}"], alone: ["claude", "-p", ["--model", "{model}"], "--output-format", "stream-json", "--verbose"], task_on_input: true, read: ["--permission-mode", "plan"], change: ["--permission-mode", "acceptEdits"] },
    stop: "close", come_back: ["claude", "--resume", "{session}"], tells: ["ran_out", "left", "working"],
    not_passed_on: ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY", "ANTHROPIC_MODEL"] },
  { routes_plug: "0.1", id: "codex", name: "Codex", site: "https://learn.chatgpt.com/docs", command: "codex", draws_on: "openai-chatgpt",
    start: { open: ["codex", ["--model", "{model}"], "{task}"], alone: ["codex", "exec", "--json", ["--model", "{model}"]], task_on_input: true, read: ["--sandbox", "read-only"], change: ["--sandbox", "workspace-write"] },
    stop: "close", come_back: ["codex", "resume", "{session}"], tells: ["ran_out", "left", "working"], not_passed_on: ["OPENAI_API_KEY", "CODEX_API_KEY", "OPENAI_BASE_URL"] },
  { routes_plug: "0.1", id: "opencode", name: "OpenCode", site: "https://opencode.ai", command: "opencode",
    start: { open: ["opencode", ["--model", "{model}"], "--prompt", "{task}"], alone: ["opencode", "run", "--format", "json", ["--model", "{model}"], "{task}"], read: ["--agent", "plan"] },
    stop: "close", come_back: ["opencode", "--session", "{session}"], tells: ["ran_out", "left"] },
];
/** These come with Routes too, in the same form. A person starts them and is there while they work: Routes doesn't run them where nobody is. */
export const MORE: Plug[] = [
  { routes_plug: "0.1", id: "copilot", name: "GitHub Copilot", site: "https://docs.github.com/copilot", command: "copilot", draws_on: "github-copilot",
    start: { open: ["copilot", ["--model", "{model}"], "-i", "{task}"] }, stop: "close", come_back: ["copilot", "--resume={session}"], tells: ["ran_out", "left", "working"],
    not_passed_on: ["COPILOT_PROVIDER_BASE_URL", "COPILOT_PROVIDER_TYPE", "COPILOT_PROVIDER_API_KEY", "COPILOT_PROVIDER_BEARER_TOKEN"] },
  { routes_plug: "0.1", id: "grok-build", name: "Grok Build", site: "https://docs.x.ai/build/overview", command: "grok", draws_on: "x-subscription",
    start: { open: ["grok", ["--model", "{model}"], "{task}"] }, stop: "close", come_back: ["grok", "--resume", "{session}"], tells: ["ran_out", "left", "working"], not_passed_on: ["XAI_API_KEY"] },
  { routes_plug: "0.1", id: "hermes", name: "Hermes", site: "https://hermes-agent.nousresearch.com/docs", command: "hermes",
    start: { open: ["hermes", "chat", ["--model", "{model}"], "-q", "{task}"] }, stop: "person", come_back: ["hermes", "chat", "--resume", "{session}"], tells: ["ran_out", "left"] },
];
/** Codex and OpenCode 2 can keep their work in a server in the background, shared by all their windows. It goes on when a window is closed, so a closed window doesn't show that the
 *  work has stopped, and closing the server would stop other work too. `flag` gives one window a server of its own, which ends with it.
 *  Read in their own code: https://github.com/openai/codex (0.172.0, codex-rs/app-server-daemon) and https://github.com/anomalyco/opencode (2.7.0, packages/cli/src/services). */
export const SHARED: Record<string, { flag: string; is: RegExp; stop: string }> = {
  codex: { flag: "--no-daemon", is: /\sapp-server\s.*(?:\s--managed-daemon\b|--listen unix:)/, stop: "type codex agents, pick the task and press x" },
  opencode: { flag: "--standalone", is: /\s(?:serve|web|acp)\b(?!.*\s--stdio\b)/, stop: "press Esc in its window" },
  // Hermes keeps every conversation in its gateway, and has no way to give one window its own.
  hermes: { flag: "", is: /\bgateway\b/, stop: "type /stop in its window" },
};
export const isShared = (program: string, command: string) => !!SHARED[program]?.is.test(command);
const majors = new Map<string, number>();
/** The first number of OpenCode's version. 1 and 2 are both in wide use, under two names on npm, and take different words. 0: it doesn't say. */
export function openCodeIs(path = process.env.PATH ?? "", home?: string): number { if (!majors.has(path)) { const at = path.split(delimiter).map((d) => join(d || ".", "opencode")).find((f) => existsSync(f)); let real = at ?? ""; try { real = realpathSync(real); } catch { /* it says so itself, then */ } if (/[\\/](?:@opencode[\\/]cli|opencode-ai)[\\/]/.test(real)) return majors.set(path, /opencode-ai/.test(real) ? 1 : 2).get(path)!; const r = spawnSync("opencode", ["--version"], { cwd: aside(), encoding: "utf8", timeout: home ? 20_000 : 3000, killSignal: "SIGKILL", stdio: ["ignore", "pipe", "ignore"], env: { ...process.env, PATH: path, ...(home ? { HOME: home } : {}) } }); majors.set(path, Number(/(\d+)\.\d+\.\d+/.exec(r.stdout ?? "")?.[1] ?? 0)); } return majors.get(path)!; }
const offers = new Map<string, boolean>();
/** The same command with a server of its own, where the program here has that. It is asked once, by its own help. An older one has no such server, and is left as it is. */
export function ownServer(program: string, cmd: string[], path = process.env.PATH ?? ""): string[] {
  const s = SHARED[program]; if (!s?.flag || cmd[0] !== program || cmd.includes(s.flag)) return cmd; const key = `${program} ${path}`;
  if (!offers.has(key)) { const r = spawnSync(cmd[0], ["--help"], { cwd: aside(), encoding: "utf8", timeout: 4000, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, PATH: path } }); offers.set(key, `${r.stdout ?? ""}${r.stderr ?? ""}`.includes(s.flag)); }
  const at = cmd[1] === "run" ? 2 : 1; return offers.get(key) ? [...cmd.slice(0, at), s.flag, ...cmd.slice(at)] : cmd;
}
const dir = () => join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "plugs");
const schema = () => JSON.parse(readFileSync(new URL("../schema/plug.schema.json", import.meta.url), "utf8"));
/** What is wrong with one, in words. Nothing: it is sound. */
export function wrong(p: unknown): string[] {
  const bad = check(p, schema()); if (bad.length) return bad.slice(0, 12); const x = p as Plug, out: string[] = [], flat = (w: Words | undefined) => (w ?? []).flat();
  for (const [k, w] of [["open", x.start.open], ["alone", x.start.alone], ["left", x.left], ["come_back", x.come_back]] as const) if (w && w[0] !== x.command) out.push(`${k}: it must begin with its own command, ${x.command}`);
  if (!flat(x.start.open).some((w) => w.includes("{task}"))) out.push("open: {task} is missing, so it wouldn't know what to do"); if (x.start.alone && !x.start.task_on_input && !flat(x.start.alone).some((w) => w.includes("{task}"))) out.push("alone: {task} is missing, and task_on_input isn't set");
  for (const w of [...flat(x.start.open), ...flat(x.start.alone), ...flat(x.left), ...flat(x.come_back)]) for (const [, n] of w.matchAll(/\{(\w+)\}/g)) if (!["task", "model", "session"].includes(n!)) out.push(`{${n}} isn't something Routes fills in`);
  for (const w of [x.start.open, x.start.alone]) for (const y of w ?? []) if (typeof y === "string" && y.includes("{model}")) out.push("{model}: put it in brackets of its own, so that it can be left out");
  return [...new Set(out)];
}
let kept: { at: string; plugs: Plug[] } | undefined;
/** Ours, then any the owner has added. One that isn't sound is left out, as is one that takes a name already used. */
export function plugs(): Plug[] {
  const d = dir(); if (kept?.at === d) return kept.plugs; const out = [...OURS, ...MORE]; let files: string[] = []; try { files = readdirSync(d).filter((f) => f.endsWith(".json")).sort(); } catch { /* none */ }
  for (const f of files) try { const p = JSON.parse(readFileSync(join(d, f), "utf8")); if (!wrong(p).length && !out.some((x) => x.id === p.id || x.command === p.command)) out.push(p); } catch { /* not sound */ } for (const p of SPEAKING) if (!out.some((x) => x.id === p.id || x.command === p.command)) out.push(p); /* What the owner described comes first. */ kept = { at: d, plugs: out }; return out;
}
export const plug = (id: string) => plugs().find((p) => p.id === id);
/** Those that Routes can also run with nobody there. */
export const isOurs = (id: string) => OURS.some((p) => p.id === id);
/** Those that come with Routes, and weren't added by the owner. */
export const comes = (id: string) => isOurs(id) || MORE.some((p) => p.id === id) || speaks(id);
/** One that Routes drives by the open protocol, in a window that Routes draws. One its owner described themselves isn't. */
export const speaks = (id: string) => SPEAKING.includes(plugs().find((p) => p.id === id)!);
/** Those to name to somebody who typed a name that isn't known. */
export const named = () => { const l = plugs().filter((p) => !speaks(p.id)); return `${l.map((p) => p.name).join(", ")}, and ${plugs().length - l.length} more: routes plugs`; };
export function addPlug(p: Plug): void { if (wrong(p).length || [...OURS, ...MORE].some((x) => x.id === p.id || x.command === p.command)) throw new Error("That can't be added."); mkdirSync(dir(), { recursive: true, mode: 0o700 }); writeFileSync(join(dir(), `${p.id}.json`), `${JSON.stringify(p, null, 2)}\n`, { mode: 0o600 }); kept = undefined; }
export function dropPlug(id: string): boolean { const f = join(dir(), `${id}.json`); if (comes(id) || !/^[a-z0-9-]+$/.test(id) || !existsSync(f)) return false; rmSync(f); kept = undefined; return true; }
/** The words of a command, with what is known put in. Each stays one word, whatever is in it: nothing goes through a shell. */
export const fill = (w: Words, known: { task?: string; model?: string; session?: string }): string[] => w.flatMap((x) => { const l = typeof x === "string" ? [x] : x, need = l.flatMap((y) => [...y.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!)); if (typeof x !== "string" && need.some((n) => !(known as any)[n])) return []; return l.map((y) => y.replace(/\{(task|model|session)\}/g, (_, n) => (known as any)[n] ?? "")); });
export const has = (cmd: string, path = process.env.PATH ?? "") => path.split(delimiter).some((d) => d && existsSync(join(d, cmd)));
/** What a program is given of the settings round it: not those that would quietly move the work onto a bill. */
export const without = (id: string, env: NodeJS.ProcessEnv, keys = false): NodeJS.ProcessEnv => { const out = { ...env }; for (const k of plug(id)?.not_passed_on ?? []) if (!(keys && /_API_KEY$/.test(k))) delete out[k]; return out; };
