// Whole handovers between the real programs: Claude Code, Codex, OpenCode, GitHub Copilot, Grok Build and Hermes as anybody installs them, in a terminal of their own, with a job half done.
// Their companies are played by a small server here, so there is no account, no model and no cost. What the "AI" says is written down below; everything else,
// from hearing the limit to closing one and starting the next, is the real thing. Linux only. Usage: node tools/real.ts [claude-code:codex ...] [--show]
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { fill, MORE, OURS, plug } from "../src/plugs.ts";

const CLI = fileURLToPath(new URL("../src/cli.ts", import.meta.url)), SHOW = process.argv.includes("--show"), SOCKET = `routes-real-${process.pid}`, nap = (ms: number) => new Promise((f) => setTimeout(f, ms));
/** Those that Routes drives by the open protocol, and that can be sent to our pretend company with no account. */
const DRIVEN = ["qwen-code", "goose", "kilo", "kimi-code"].map((id) => plug(id)!), EVERY = [...OURS, ...MORE, ...DRIVEN], driven = (id: string) => DRIVEN.some((p) => p.id === id);
const ALL = EVERY.map((p) => p.id), COMMAND: Record<string, string> = Object.fromEntries(EVERY.map((p) => [p.id, p.command])), OF = Object.fromEntries(Object.entries(COMMAND).map(([a, b]) => [b, a]));
const version = (cmd: string) => /\d+\.\d+\.\d+/.exec(spawnSync(cmd, ["--version"], { encoding: "utf8", timeout: 30_000 }).stdout ?? "")?.[0];

// ── The companies ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Those that speak the common form are told apart by the name of the model each is set to. */
const SPEAKS: Record<string, string> = { one: "opencode", two: "copilot", three: "grok-build", four: "hermes", five: "qwen-code", six: "goose", seven: "kilo", eight: "kimi-code" };
/** Who has run out, and how many things each has done. */
let serial = 0, inside = "";
const play = { out: "", /** It has run out of nothing: it is only slow to answer. */ still: false, did: {} as Record<string, number>, calls: [] as string[], told: {} as Record<string, string> };
const HALF = `cat > price.mjs <<'EOF'\n// Prices are in pence.\nexport const total = (items) => items.reduce((sum, i) => sum + i.price * i.count, 0);\nEOF`;
const REST = `cat >> price.mjs <<'EOF'\nexport const withDelivery = (items) => { const t = total(items); return t < 5000 ? t + 399 : t; };\nEOF`;
/** The next thing an AI does: a command, or its last words. Undefined: its plan has run out. */
const next = (who: string, n: number): { run: string } | { say: string } | undefined => play.out === who ? (n === 0 ? { run: HALF } : undefined) : n === 0 ? { run: "cat .routes/handover.md price.mjs" } : n === 1 ? { run: REST } : { say: "withDelivery is written." };
const sse = (s: ServerResponse, l: any[], named = true) => { s.writeHead(200, { "content-type": "text/event-stream" }); for (const e of l) s.write(`${named ? `event: ${e.type}\n` : ""}data: ${typeof e === "string" ? e : JSON.stringify(e)}\n\n`); s.end(); };
const json = (s: ServerResponse, code: number, o: unknown, h: Record<string, string> = {}) => { s.writeHead(code, { "content-type": "application/json", ...h }); s.end(JSON.stringify(o)); };
const soon = () => Math.floor(Date.now() / 1000) + 7200;
const server = createServer((q, s) => { let b = ""; q.on("data", (d) => { b += d; }); q.on("end", () => {
  const url = q.url ?? "", o = (() => { try { return JSON.parse(b); } catch { return {}; } })(), names: string[] = [...(o.tools ?? []), ...(Array.isArray(o.input) ? o.input : []).filter((i: any) => i.type === "additional_tools").flatMap((i: any) => i.tools)].flatMap((t: any) => t.type === "namespace" ? (t.tools ?? []).map((y: any) => ({ ...y, in: t.name })) : [t]).map((t: any) => { if (t.in && t.name === "exec") inside = t.in; return t.name ?? t.function?.name ?? t.type; }); play.calls.push(`${q.method} ${url} ${o.model ?? ""} [${names.slice(0, 40).join(" ")}]`);
  const id = `x${++serial}`, tool = names.find((n) => /^(?:Bash|bash|shell|exec_command|shell_command|terminal|run_terminal_command|run_shell_command|developer__shell)$/.test(n));
  if (/\/messages(?:\?|$)/.test(url)) { // Anthropic
    const start = { type: "message_start", message: { id, type: "message", role: "assistant", model: o.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 9, output_tokens: 1 } } }, done = (r: string) => [{ type: "content_block_stop", index: 0 }, { type: "message_delta", delta: { stop_reason: r, stop_sequence: null }, usage: { output_tokens: 9 } }, { type: "message_stop" }], text = (t: string) => sse(s, [start, { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }, { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t } }, ...done("end_turn")]);
    if (!tool) return text("ok"); const x = next("claude-code", (b.match(/"type":"tool_result"/g) ?? []).length); play.did["claude-code"] = (play.did["claude-code"] ?? 0) + 1; play.told["claude-code"] = b;
    if (!x && play.still) return; if (!x) return json(s, 429, { type: "error", error: { type: "rate_limit_error", message: "You've hit your session limit" } }, { "anthropic-ratelimit-unified-status": "rejected", "anthropic-ratelimit-unified-reset": String(soon()), "anthropic-ratelimit-unified-representative-claim": "five_hour", "x-should-retry": "false" });
    return "say" in x ? text(x.say) : sse(s, [start, { type: "content_block_start", index: 0, content_block: { type: "tool_use", id: `toolu_${id}`, name: tool, input: {} } }, { type: "content_block_delta", index: 0, delta: { type: "input_json_delta", partial_json: JSON.stringify({ command: x.run, description: "Work" }) } }, ...done("tool_use")]);
  }
  if (/\/responses(?:\?|$)/.test(url)) { // OpenAI
    if (q.method === "GET") return json(s, 426, {}); const base = { id: `resp_${id}`, object: "response", created_at: soon(), model: o.model, output: [] as any[] }, end = (items: any[]) => sse(s, [{ type: "response.created", response: { ...base, status: "in_progress" } }, ...items.map((item, i) => ({ type: "response.output_item.done", output_index: i, item })), { type: "response.completed", response: { ...base, status: "completed", output: items, usage: { input_tokens: 9, input_tokens_details: { cached_tokens: 0 }, output_tokens: 9, output_tokens_details: { reasoning_tokens: 0 }, total_tokens: 18 } } }]), text = (t: string) => end([{ type: "message", id: `msg_${id}`, role: "assistant", status: "completed", content: [{ type: "output_text", text: t, annotations: [] }] }]);
    const code = !tool && names.includes("exec"); if (!tool && !code) return text("ok"); const x = next("codex", (b.match(/"type":"(?:function_call_output|custom_tool_call_output|local_shell_call_output)"/g) ?? []).length); play.did.codex = (play.did.codex ?? 0) + 1; play.told.codex = b;
    if (!x && play.still) return; if (!x) return json(s, 429, { error: { type: "usage_limit_reached", message: "The usage limit has been reached", plan_type: "plus", resets_at: soon() } }); if ("say" in x) return text(x.say);
    return end([code ? { type: "custom_tool_call", id: `ctc_${id}`, call_id: `call_${id}`, name: "exec", ...(inside ? { namespace: inside } : {}), input: `text(await tools.exec_command({ cmd: ${JSON.stringify(x.run)} }))` } : { type: "function_call", id: `fc_${id}`, call_id: `call_${id}`, name: tool, arguments: JSON.stringify(tool === "shell" ? { command: ["bash", "-lc", x.run] } : tool === "shell_command" ? { command: x.run } : { cmd: x.run }) }]);
  }
  if (/\/chat\/completions/.test(url)) { // A seller that speaks the common form
    const part = (delta: object, finish: string | null = null) => ({ id, object: "chat.completion.chunk", created: soon(), model: o.model, choices: [{ index: 0, delta, finish_reason: finish }] }), text = (t: string) => sse(s, [part({ role: "assistant", content: t }), part({}, "stop"), "[DONE]"], false);
    const who = SPEAKS[String(o.model)] ?? "opencode"; if (!tool) return text("ok"); const x = next(who, (o.messages ?? []).filter((m: any) => m.role === "tool").length); play.did[who] = (play.did[who] ?? 0) + 1; play.told[who] = b;
    if (!x && play.still) return; if (!x) return json(s, 429, { error: { type: "usage_limit_reached", message: "Usage limit reached. It resets in 2 hours." } }, ["grok-build", "qwen-code", "kilo", "kimi-code"].includes(who) ? {} : { "retry-after": "7200" }); /* Told that, Grok Build waits two minutes before it says the same, and most of those we drive wait the two hours and say nothing. Goose is told it, so that the silence is tried too. */ if ("say" in x) return text(x.say);
    return sse(s, [part({ role: "assistant", tool_calls: [{ index: 0, id: `call_${id}`, type: "function", function: { name: tool, arguments: JSON.stringify({ command: x.run, description: "Work", ...(tool === "run_shell_command" ? { is_background: false } : {}) }) } }] }), part({}, "tool_calls"), "[DONE]"], false);
  }
  if (/\/usage$/.test(url)) return json(s, 200, /go\/v1/.test(url) ? { usage: Object.fromEntries([["rolling", 25], ["weekly", 40], ["monthly", 60]].map(([k, v]) => [k, { status: "ok", percent: v, resetsAt: new Date(soon() * 1000).toISOString() }])) } : { user_id: "u", account_id: "a", email: "nobody@example.com", plan_type: "plus", rate_limit: { allowed: true, limit_reached: false, primary_window: { used_percent: 25, limit_window_seconds: 18000, reset_after_seconds: 7200, reset_at: soon() }, secondary_window: { used_percent: 40, limit_window_seconds: 604800, reset_after_seconds: 90000, reset_at: soon() } }, credits: { has_credits: false, unlimited: false, balance: "0" } });
  if (/\/accounts\/check/.test(url)) return json(s, 200, { accounts: [{ id: "a", can_access_with_session: true, plan_type: "plus" }], account_ordering: ["a"], default_account_id: "a" }); if (/\/current-budgets/.test(url)) return json(s, 200, []); if (/\/v1\/models/.test(url)) return json(s, 200, { models: [], data: [] }); return json(s, q.method === "GET" ? 404 : 200, {});
}); });
await new Promise<void>((f) => server.listen(0, "127.0.0.1", f)); const PORT = (server.address() as any).port, AT = `http://127.0.0.1:${PORT}`;

// ── A person's machine, made up ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const where = (cmd: string) => (process.env.PATH ?? "").split(":").map((d) => join(d, cmd)).find((f) => existsSync(f));
/** Codex is given a key that is nobody's, and not a plan: with a plan it asks its company where to go, and won't be sent here. Its limit is told in the same words either way. */
function machine() {
  const root = mkdtempSync(join(homedir(), "routes-real-")), home = join(root, "home"), dir = join(root, "shop"), put = (f: string, t: string | object) => { mkdirSync(join(home, f, ".."), { recursive: true }); writeFileSync(join(home, f), typeof t === "string" ? t : JSON.stringify(t, null, 2)); }; mkdirSync(home); mkdirSync(dir);
  put(".claude/settings.json", { env: { ANTHROPIC_BASE_URL: AT, ANTHROPIC_AUTH_TOKEN: "nobody", CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", DISABLE_AUTOUPDATER: "1", CLAUDE_CODE_MAX_RETRIES: "0" }, permissions: { allow: ["Bash"] } }); put(".claude.json", { hasCompletedOnboarding: true, theme: "dark", projects: { [dir]: { hasTrustDialogAccepted: true } } });
  put(".codex/config.toml", `openai_base_url = "${AT}/v1"\ncheck_for_update_on_startup = false\n\n[projects."${dir}"]\ntrust_level = "trusted"\n`); put(".codex/auth.json", { auth_mode: "apikey", OPENAI_API_KEY: "nobody" });
  const two = Number((version("opencode") ?? "1").split(".")[0]) >= 2; put(".config/opencode/opencode.json", two ? { providers: { ours: { name: "Ours", package: "@opencode/ai/providers/openai-compatible", settings: { baseURL: `${AT}/v1`, apiKey: "nobody" }, models: { one: { name: "One" } } } }, model: "ours/one", autoupdate: false } : { provider: { ours: { npm: "@ai-sdk/openai-compatible", name: "Ours", options: { baseURL: `${AT}/v1`, apiKey: "nobody" }, models: { one: { name: "One" } } } }, model: "ours/one", small_model: "ours/one", autoupdate: false });
  put(".copilot/config.json", { trustedFolders: [dir], trusted_folders: [dir] }); put(".grok/config.toml", `[models]\ndefault = "ours"\n\n[model.ours]\nmodel = "three"\nname = "Ours"\nbase_url = "${AT}/v1"\napi_key = "nobody"\ncontext_window = 200000\n`);
  put(".hermes/config.yaml", `model:\n  default: four\n  provider: custom\n  base_url: ${AT}/v1\n  api_key: nobody\n  context_length: 200000\n`);
  // Copilot is sent to our pretend company by the settings round it, and Routes rightly passes none of those on. In this made-up home the command carries them itself.
  const copilot = where("copilot"); if (copilot) { put("bin/copilot", `#!/bin/sh\nexport COPILOT_OFFLINE=true COPILOT_PROVIDER_BASE_URL=${AT}/v1 COPILOT_PROVIDER_API_KEY=nobody COPILOT_MODEL=two\nexec '${copilot}' "$@"\n`); chmodSync(join(home, "bin/copilot"), 0o755); }
  const says = (cmd: string, set: Record<string, string>) => { const at = where(cmd); if (at) { put(`bin/${cmd}`, `#!/bin/sh\nexport ${Object.entries(set).map(([k, v]) => `${k}=${v}`).join(" ")}\nexec '${at}' "$@"\n`); chmodSync(join(home, "bin", cmd), 0o755); } };
  says("qwen", { OPENAI_API_KEY: "nobody", OPENAI_BASE_URL: `${AT}/v1`, OPENAI_MODEL: "five" }); put(".qwen/settings.json", { security: { auth: { selectedType: "openai" } }, model: { name: "five" }, general: { enableAutoUpdate: false }, privacy: { usageStatisticsEnabled: false } });
  says("goose", { GOOSE_PROVIDER: "openai", OPENAI_HOST: AT, OPENAI_API_KEY: "nobody", GOOSE_MODEL: "six", GOOSE_MODE: "approve", GOOSE_DISABLE_KEYRING: "1", GOOSE_TELEMETRY_ENABLED: "false" });
  put(".config/kilo/kilo.json", { provider: { ours: { npm: "@ai-sdk/openai-compatible", name: "Ours", options: { baseURL: `${AT}/v1`, apiKey: "nobody" }, models: { seven: { name: "Seven" } } } }, model: "ours/seven", small_model: "ours/seven", autoupdate: false, permission: { bash: "ask" } });
  put(".kimi-code/config.toml", `default_model = "eight"\n\n[providers.ours]\ntype = "openai"\nbase_url = "${AT}/v1"\napi_key = "nobody"\n\n[models.eight]\nprovider = "ours"\nmodel = "eight"\nmax_context_size = 200000\n`);
  const env: NodeJS.ProcessEnv = { ROUTES_QUIET: "15", PATH: `${join(home, "bin")}:${process.env.PATH}`, GROK_DISABLE_AUTOUPDATER: "1", HOME: home, ROUTES_HOME: join(home, ".routes"), TERM: "xterm-256color", LANG: "C.UTF-8", SHELL: "/bin/bash", NODE_NO_WARNINGS: "1", ROUTES_DEBUG: "1", ROUTES_OPEN: "/bin/true" };
  if (existsSync(KEPT)) cpSync(KEPT, join(home, ".config/opencode"), { recursive: true });
  writeFileSync(join(dir, "README.md"), "# Shop\n"); for (const a of [["init", "-q"], ["add", "."], ["-c", "user.name=n", "-c", "user.email=n@example.com", "commit", "-qm", "Start"]]) spawnSync("git", a, { cwd: dir, env });
  const routes = (...a: string[]) => { const r = spawnSync(process.execPath, [CLI, ...a], { cwd: dir, env, encoding: "utf8", timeout: 90_000, input: "" }); return { code: r.status, out: `${r.stdout}${r.stderr}` }; };
  return { home, dir, env, routes };
}
/** OpenCode 1 fetches its own plugin package before its first start with any plugin, and shows nothing until it has it. Once is enough here. */
const KEPT = join(homedir(), `routes-real-kept-${process.pid}`), OWN = ["node_modules", "package.json", "package-lock.json"];
/** Every process that was started for this made-up person. A Mac has no /proc: there `ps` shows what each of one's own was started with. */
const own = (home: string): { pid: number; command: string }[] => process.platform === "linux"
  ? readdirSync("/proc").filter((n) => /^\d+$/.test(n)).flatMap((n) => { try { return readFileSync(`/proc/${n}/environ`, "utf8").split("\0").includes(`HOME=${home}`) ? [{ pid: Number(n), command: readFileSync(`/proc/${n}/cmdline`, "utf8").replaceAll("\0", " ") }] : []; } catch { return []; /* gone, or not ours */ } })
  : spawnSync("ps", ["-axEww", "-o", "pid=,command="], { encoding: "utf8", maxBuffer: 50_000_000 }).stdout.split("\n").flatMap((l) => { const p = /^\s*(\d+) (.*)$/.exec(l); return p && ` ${p[2]} `.includes(` HOME=${home} `) ? [{ pid: Number(p[1]), command: p[2]!.split(/ [A-Z_]+=/)[0]! }] : []; });
/** Ends whatever was started for this made-up person, and nothing else: each process is known by its home. */
const tidy = (m: Machine) => { const at = join(m.home, ".config/opencode"); if (!existsSync(KEPT) && existsSync(join(at, "node_modules/@opencode-ai/plugin/package.json"))) { mkdirSync(KEPT); for (const f of OWN) if (existsSync(join(at, f))) cpSync(join(at, f), join(KEPT, f), { recursive: true }); }
  for (const p of own(m.home)) if (p.pid !== process.pid && !/^tmux/.test(p.command)) try { process.kill(p.pid, "SIGKILL"); } catch { /* gone */ } };
type Machine = ReturnType<typeof machine>;
/** A terminal with a program in it, kept by tmux, which draws the screen as a person would see it. What the program asks the person is answered by `says`, once each. */
function terminal(m: Machine, cmd: string[], says: [RegExp, string[]][]) {
  const name = `t${++serial}`, tmux = (...a: string[]) => spawnSync("tmux", ["-L", SOCKET, "-f", "/dev/null", ...a], { cwd: m.dir, env: m.env, encoding: "utf8", timeout: 10_000 }), used = new Set<number>(), seen: string[] = []; let last = "", busy = false;
  tmux("new-session", "-d", "-s", name, "-x", "130", "-y", "45", ...Object.entries(m.env).flatMap(([k, v]) => ["-e", `${k}=${v}`]), `sleep 0.7; ${cmd.map((c) => `'${c.replaceAll("'", `'\\''`)}'`).join(" ")}; sleep 0.3`); tmux("set-option", "-t", name, "remain-on-exit", "on");
  const over = () => tmux("display-message", "-p", "-t", name, "#{pane_dead}").stdout.trim() !== "0", press = async (keys: string[]) => { for (const k of keys) { tmux("send-keys", "-t", name, ...(k.length > 1 && !/^(?:Enter|Escape|Up|Down|C-c|Space)$/.test(k) ? ["-l", k] : [k])); await nap(350); } };
  const look = () => { const t = tmux("capture-pane", "-p", "-J", "-t", name, "-S", "-200").stdout.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n"); if (t.trim() && t !== last) { last = t; seen.push(t); } if (!busy) { const i = says.findIndex(([r], n) => !used.has(n) && r.test(t.split("\n").slice(-45).join(" ").replace(/\s+/g, " "))); if (i >= 0) { used.add(i); busy = true; void nap(600).then(() => press(says[i]![1])).then(() => { busy = false; }); } } return last; };
  const clock = setInterval(look, 400); return { press, over, text: () => look(), all: () => seen.join("\n"), end: () => { clearInterval(clock); tmux("kill-session", "-t", name); } };
}
const until = async (f: () => boolean, ms: number) => { for (const end = Date.now() + ms; Date.now() < end; await nap(250)) if (f()) return true; return f(); };
/** What a person says yes to, as the program asks it, before each command that it runs. */
const YES: [RegExp, string[]][] = [...[0, 1, 2].flatMap((): [RegExp, string[]][] => [[/Do you want to run this command\?/, ["Enter"]], [/Yes, proceed .*No, reject/, ["Enter"]]]), [/hand its work on to another AI\? \[w\/h\]\s*$/, ["h", "Enter"]], ...Array.from({ length: 6 }, (): [RegExp, string[]] => [/Which\? \[y[^\]]*\]\s*$/, ["y", "Enter"]])];
const TRUST: [RegExp, string[]][] = [[/Trust all and continue/, ["Down", "Enter"]], [/Do you trust the (?:files|contents)|Is this a project you (?:created|trust)/, ["Enter"]]];
/** What the programs wrote down of themselves, when something went wrong. */
const logs = (m: Machine) => spawnSync("sh", ["-c", "find .codex/log .local/share/opencode/log .local/state/opencode .codex/app-server* .copilot/logs .qwen .kimi-code/logs .local/share/kilo/log .local/state/goose/logs .grok/logs .hermes/logs -type f -name '*.log' 2>/dev/null | head -8 | while read f; do echo \"── $f\"; tail -c 2500 \"$f\"; done"], { cwd: m.home, encoding: "utf8" }).stdout;
const kept = (m: Machine, d: string): any[] => { const at = join(m.home, ".routes", d); return existsSync(at) ? readdirSync(at).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(at, f), "utf8"))) : []; };

// ── One whole handover ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
interface Step { step: string; ok: boolean; say?: string }
async function handover(from: string, to: string, moving = false): Promise<{ steps: Step[]; log: string }> {
  const m = machine(), steps: Step[] = [], log: string[] = [], add = (step: string, ok: boolean, say?: string) => { steps.push({ step, ok, ...(say ? { say } : {}) }); return ok; }, done = () => ({ steps, log: log.join("\n") }); play.out = from; play.still = moving; play.did = {}; play.calls = []; play.told = {};
  const c = m.routes("connect", ...[from, to].filter((p) => !driven(p)).map((p) => COMMAND[p]!), "--yes"); log.push(c.out); add(driven(from) || driven(to) ? "The other lets Routes in" : "Both let Routes in", c.code === 0 && !/left alone|it gave no reason|✕/.test(c.out));
  m.routes("mine", "add", "Claude Pro"); m.routes("mine", "add", "ChatGPT Plus");
  // What is left of its plan can't be known here, as nobody is signed in. So it is put where Routes keeps it, and the program's own foot must show it.
  const footed = ({ copilot: "github-copilot", "grok-build": "x-subscription" } as Record<string, string>)[from]; if (footed) { const f = join(m.home, ".routes/state.json"), s = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : { version: 1, out: {}, left: {}, seen: {}, kinds: {}, spent: {} }; s.left[footed] = { meters: [{ window: "month", used: 0.36, resets: new Date(Date.now() + 5 * 864e5).toISOString() }], at: new Date().toISOString() }; writeFileSync(f, JSON.stringify(s)); }
  const task = "Write price.mjs with total and withDelivery. Under 50 pounds, delivery is 3.99.", first = terminal(m, fill(plug(from)!.start.open, { task }), [...TRUST, ...YES]);
  try {
    const half = await until(() => existsSync(join(m.dir, "price.mjs")), 240_000); add(`${from} did half of the job`, half); if (footed) add("The line at its foot says what is left", /64% left of the month/.test(first.all())); if (moving && half) { await nap(4000); add("Nothing has run out", kept(m, "handovers").length === 0); } const heard = !moving && half && await until(() => kept(m, "handovers").length > 0, 45_000), h = kept(m, "handovers")[0];
    if (!moving && !add(h?.why === "stalled" ? `${from} went quiet, and its owner was asked` : `${from} said that it had run out`, heard && h.program === from && (h.why === "limit" || (driven(from) && h.why === "stalled")), h ? `${h.program}: ${h.why}${h.until ? `, until ${h.until}` : ""}${h.proc ? "" : ", process not known"}${h.proc?.shared ? ", in the background" : ""}` : undefined)) { log.push(`── ${from}\n${first.text()}`, logs(m)); return done(); }
    // Only its owner can stop Hermes, in its own window. Routes then sees by itself that it has.
    if (plug(from)!.stop === "person") { await first.press(["/stop", "Enter"]); add(`${from} was seen to have stopped, without a question`, await until(() => kept(m, "hermes").length === 0, 30_000)); }
    // Codex works in a server that all its windows share, which is never closed from here. Its owner stops the task, and Routes then sees by itself that nothing of it is at work.
    if (moving && from === "codex") { await first.press(["Escape"]); await nap(2500); }
    const second = terminal(m, [process.execPath, CLI, ...(moving ? ["move"] : ["resume", h.id]), "--yes", "--with", to], [[/Has it stopped working in this folder\?/, ["y", "Enter"]], [/must not change files while/, ["y", "Enter"]], [/Has it stopped\?/, ["y", "Enter"]], [/all right to leave running\?/, ["y", "Enter"]], ...TRUST, ...YES, [/Do you want to proceed\?|Would you like to run/, ["Enter"]]]);
    try {
      const whole = await until(() => /withDelivery/.test(readFileSync(join(m.dir, "price.mjs"), "utf8")) || second.over(), 240_000), good = spawnSync(process.execPath, ["-e", `import(${JSON.stringify(join(m.dir, "price.mjs"))}).then((p) => process.exit(p.withDelivery([{ price: 100, count: 2 }]) === 599 && p.withDelivery([{ price: 5000, count: 1 }]) === 5000 ? 0 : 1), () => process.exit(1))`]).status === 0;
      add(`${to} was given the note`, /What the person asked|price\.mjs/.test(play.told[to] ?? "") && /Carry this on/.test(play.told[to] ?? "")); add("The note holds what was asked", existsSync(join(m.dir, ".routes/handover.md")) && readFileSync(join(m.dir, ".routes/handover.md"), "utf8").includes("delivery is 3.99")); { const note = existsSync(join(m.dir, ".routes/handover.md")) ? readFileSync(join(m.dir, ".routes/handover.md"), "utf8") : "", r = m.routes("recall", "price pence", "--json"); add("The note holds what had been run", /## What it ran|## What it changed/.test(note) && /price\.mjs/.test(note.split("## What it ")[1] ?? "")); add("What was said and done before can be looked up", /"words":/.test(r.out) && /price\.mjs/.test(r.out)); if (SHOW || !/## What it ran/.test(note)) log.push(`── the note\n${note}`, r.out.slice(0, 1500)); } add(`${to} finished the job, and it works`, whole && good);
      const w = kept(m, "work")[0], what: string[] = (w?.events ?? []).map((e: any) => e.what); add(`${from} was stopped, and shown to be`, what.includes("closed") || what.includes("found_stopped") || what.includes("told_to_stop"), what.join(", "));
      await nap(2500); await second.press(["/exit", "Enter"]); if (!await until(() => second.over(), 10_000)) await second.press(["Enter", "C-c", "C-c"]); const left_ = await until(() => second.over(), 40_000); await nap(300); add(`${to} was left, and what it did was looked over`, left_ && /went on\./.test(second.text()));
      log.push(`\n── ${from}\n${first.text()}\n── ${to}\n${second.text()}`, logs(m));
    } finally { second.end(); }
  } finally { first.end(); tidy(m); log.push(`\n── what was asked of the companies\n${[...new Set(play.calls)].join("\n").slice(0, 5000)}`); }
  return done();
}

// ── What each says is left ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The server above can only answer while this isn't standing still, so here it doesn't. */
const run = (cmd: string, args: string[], m: Machine) => new Promise<{ stdout: string; stderr: string }>((f) => { const p = spawn(cmd, args, { cwd: m.dir, env: m.env, stdio: ["ignore", "pipe", "pipe"] }), o = { stdout: "", stderr: "" }, t = setTimeout(() => p.kill("SIGKILL"), 60_000); p.stdout.on("data", (d) => { o.stdout += d; }); p.stderr.on("data", (d) => { o.stderr += d; }); p.on("close", () => { clearTimeout(t); f(o); }); });
/** OpenCode 2, signed in to its Console with Go. The server above says 25% is used. */
async function left(program: string): Promise<{ steps: Step[]; log: string }> {
  const m = machine(), steps: Step[] = [], log: string[] = []; play.out = ""; play.calls = [];
  if (program === "opencode") { const f = join(m.home, "console.json"); writeFileSync(f, JSON.stringify([{ id: "cred_1", integrationID: "opencode", label: "Ours", active: true, value: { type: "key", key: "nobody", metadata: { server: `${AT}/console`, orgID: "wrk_1", orgName: "Ours" } } }])); for (const a of [["auth", "import", f], ["auth", "list"], ["service", "stop"], ["auth", "--standalone", "list"], ["api", "--standalone", "experimental.usage.limits"]]) { const t = Date.now(), r = await run("opencode", a, m); log.push(`$ opencode ${a.join(" ")}  [${Date.now() - t} ms]`, r.stdout, r.stderr); } }
  const u = await run(process.execPath, [CLI, "left"], m), r = { out: `${u.stdout}${u.stderr}` }; log.push(r.out, readdirSync(join(m.home, ".routes")).join(" ")); steps.push({ step: `${program} said what is left of the week, the month and the 5 hours, and the tightest is told`, ok: /40% left of the month/.test(r.out) });
  if (program === "opencode") steps.push({ step: "No server was left running for it", ok: !own(m.home).some((p) => /serve --service/.test(p.command)) });
  tidy(m); log.push([...new Set(play.calls)].join("\n")); return { steps, log: log.join("\n") };
}

/** Every direction between the first three. Each of the others goes both ways with Claude Code, and to the next of its kind. */
const together = (a: string, b: string) => { const x = (driven(a) ? DRIVEN : MORE).map((p) => p.id), i = x.indexOf(a), j = x.indexOf(b); return (i < 0 && j < 0) || a === "claude-code" || b === "claude-code" || (i >= 0 && j === (i + 1) % x.length); };
/** Those that tell Routes at each question, so that their work can be moved before anything runs out: one way for each. */
const MOVES: [string, string][] = [["claude-code", "codex"], ["codex", "claude-code"], ["copilot", "claude-code"], ["grok-build", "claude-code"]];
const has = ALL.filter((p) => version(COMMAND[p]!)), want = process.argv.slice(2).filter((a) => a.includes(":")), pairs = want.length ? want.filter((w) => !/^(?:left|move):/.test(w)).map((w) => w.split(":").map((x) => OF[x] ?? x) as [string, string]) : has.flatMap((a) => has.filter((b) => b !== a && together(a, b)).map((b): [string, string] => [a, b]));
console.log(has.map((p) => `${p} ${version(COMMAND[p]!)}`).join(", ")); let bad = 0;
const tell = (name: string, t: number, r: { steps: Step[]; log: string }, ok: boolean) => { if (!ok) bad++; console.log(`\n${ok ? "PASSED" : "FAILED"}  ${name}, ${Math.round((Date.now() - t) / 1000)} s`); for (const s of r.steps) console.log(`  ${s.ok ? "yes" : "NO "}  ${s.step}${s.say ? ` (${s.say})` : ""}`); if (!ok || SHOW) console.log(r.log.replace(/\n{3,}/g, "\n\n")); };
const says = want.length && !process.argv.includes("left:opencode") ? [] : has.filter((p) => p === "opencode" && !version("opencode")!.startsWith("1.")); for (const p of says) { const t = Date.now(), r = await left(p); tell(`${p} says what is left`, t, r, r.steps.every((s) => s.ok)); }
const good = (r: { steps: Step[] }) => r.steps.length > 6 && r.steps.every((s) => s.ok);
for (const [a, b] of pairs) { const t = Date.now(); let r = await handover(a, b), again = ""; if (!good(r)) { console.log(`\n${a} to ${b} is tried once more. The first time: ${r.steps.filter((s) => !s.ok).map((s) => s.step).join("; ") || "it stopped half way"}`); again = ", at the second try"; r = await handover(a, b); } tell(`${a} to ${b}${again}`, t, r, good(r)); }
const moves = want.length ? want.filter((w) => w.startsWith("move:")).map((w) => w.split(":").slice(1).map((x) => OF[x] ?? x) as [string, string]) : MOVES.filter((m) => m.every((p) => has.includes(p)));
for (const [a, b] of moves) { const t = Date.now(); let r = await handover(a, b, true), again = ""; if (!good(r)) { console.log(`\n${a} to ${b}, moved, is tried once more. The first time: ${r.steps.filter((s) => !s.ok).map((s) => s.step).join("; ") || "it stopped half way"}`); again = ", at the second try"; r = await handover(a, b, true); } tell(`${a} to ${b}, moved before anything ran out${again}`, t, r, good(r)); }
const every = pairs.length + says.length + moves.length; console.log(`\n${every - bad} of ${every} passed`); spawnSync("tmux", ["-L", SOCKET, "kill-server"]); rmSync(KEPT, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
