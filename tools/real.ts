// Whole handovers between the real programs: Claude Code, Codex and OpenCode as anybody installs them, in a terminal of their own, with a job half done.
// Their companies are played by a small server here, so there is no account, no model and no cost. What the "AI" says is written down below; everything else,
// from hearing the limit to closing one and starting the next, is the real thing. Linux only. Usage: node tools/real.ts [claude-code:codex ...] [--show]
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../src/cli.ts", import.meta.url)), SHOW = process.argv.includes("--show"), nap = (ms: number) => new Promise((f) => setTimeout(f, ms));
const ALL = ["claude-code", "codex", "opencode"], COMMAND: Record<string, string> = { "claude-code": "claude", codex: "codex", opencode: "opencode" }, OF = Object.fromEntries(Object.entries(COMMAND).map(([a, b]) => [b, a]));
const version = (cmd: string) => /\d+\.\d+\.\d+/.exec(spawnSync(cmd, ["--version"], { encoding: "utf8", timeout: 30_000 }).stdout ?? "")?.[0];

// ── The companies ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Who has run out, and how many things each has done. */
const play = { out: "", did: {} as Record<string, number>, calls: [] as string[], told: {} as Record<string, string> };
const HALF = `cat > price.mjs <<'EOF'\n// Prices are in pence.\nexport const total = (items) => items.reduce((sum, i) => sum + i.price * i.count, 0);\nEOF`;
const REST = `cat >> price.mjs <<'EOF'\nexport const withDelivery = (items) => { const t = total(items); return t < 5000 ? t + 399 : t; };\nEOF`;
/** The next thing an AI does: a command, or its last words. Undefined: its plan has run out. */
const next = (who: string, n: number): { run: string } | { say: string } | undefined => play.out === who ? (n === 0 ? { run: HALF } : undefined) : n === 0 ? { run: "cat .routes/handover.md price.mjs" } : n === 1 ? { run: REST } : { say: "withDelivery is written." };
const sse = (s: ServerResponse, l: any[], named = true) => { s.writeHead(200, { "content-type": "text/event-stream" }); for (const e of l) s.write(`${named ? `event: ${e.type}\n` : ""}data: ${typeof e === "string" ? e : JSON.stringify(e)}\n\n`); s.end(); };
const json = (s: ServerResponse, code: number, o: unknown, h: Record<string, string> = {}) => { s.writeHead(code, { "content-type": "application/json", ...h }); s.end(JSON.stringify(o)); };
const soon = () => Math.floor(Date.now() / 1000) + 7200;
let serial = 0;
const server = createServer((q, s) => { let b = ""; q.on("data", (d) => { b += d; }); q.on("end", () => {
  const url = q.url ?? "", o = (() => { try { return JSON.parse(b); } catch { return {}; } })(), names: string[] = (o.tools ?? []).map((t: any) => t.name ?? t.function?.name ?? t.type); play.calls.push(`${q.method} ${url} ${o.model ?? ""} [${names.slice(0, 40).join(" ")}]`);
  const id = `x${++serial}`, tool = names.find((n) => /^(?:Bash|bash|shell|exec_command|shell_command)$/.test(n));
  if (/\/messages(?:\?|$)/.test(url)) { // Anthropic
    const start = { type: "message_start", message: { id, type: "message", role: "assistant", model: o.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 9, output_tokens: 1 } } }, done = (r: string) => [{ type: "content_block_stop", index: 0 }, { type: "message_delta", delta: { stop_reason: r, stop_sequence: null }, usage: { output_tokens: 9 } }, { type: "message_stop" }], text = (t: string) => sse(s, [start, { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }, { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t } }, ...done("end_turn")]);
    if (!tool) return text("ok"); const x = next("claude-code", (b.match(/"type":"tool_result"/g) ?? []).length); play.did["claude-code"] = (play.did["claude-code"] ?? 0) + 1; play.told["claude-code"] = b;
    if (!x) return json(s, 429, { type: "error", error: { type: "rate_limit_error", message: "You've hit your session limit" } }, { "anthropic-ratelimit-unified-status": "rejected", "anthropic-ratelimit-unified-reset": String(soon()), "anthropic-ratelimit-unified-representative-claim": "five_hour", "x-should-retry": "false" });
    return "say" in x ? text(x.say) : sse(s, [start, { type: "content_block_start", index: 0, content_block: { type: "tool_use", id: `toolu_${id}`, name: tool, input: {} } }, { type: "content_block_delta", index: 0, delta: { type: "input_json_delta", partial_json: JSON.stringify({ command: x.run, description: "Work" }) } }, ...done("tool_use")]);
  }
  if (/\/responses(?:\?|$)/.test(url)) { // OpenAI
    if (q.method === "GET") return json(s, 426, {}); const base = { id: `resp_${id}`, object: "response", created_at: soon(), model: o.model, output: [] as any[] }, end = (items: any[]) => sse(s, [{ type: "response.created", response: { ...base, status: "in_progress" } }, ...items.map((item, i) => ({ type: "response.output_item.done", output_index: i, item })), { type: "response.completed", response: { ...base, status: "completed", output: items, usage: { input_tokens: 9, input_tokens_details: { cached_tokens: 0 }, output_tokens: 9, output_tokens_details: { reasoning_tokens: 0 }, total_tokens: 18 } } }]), text = (t: string) => end([{ type: "message", id: `msg_${id}`, role: "assistant", status: "completed", content: [{ type: "output_text", text: t, annotations: [] }] }]);
    const code = !tool && names.includes("exec"); if (!tool && !code) return text("ok"); const x = next("codex", (b.match(/"type":"(?:function_call_output|custom_tool_call_output|local_shell_call_output)"/g) ?? []).length); play.did.codex = (play.did.codex ?? 0) + 1; play.told.codex = b;
    if (!x) return json(s, 429, { error: { type: "usage_limit_reached", message: "The usage limit has been reached", plan_type: "plus", resets_at: soon() } }); if ("say" in x) return text(x.say);
    return end([code ? { type: "custom_tool_call", id: `ctc_${id}`, call_id: `call_${id}`, name: "exec", input: `text(await tools.exec_command({ cmd: ${JSON.stringify(x.run)} }))` } : { type: "function_call", id: `fc_${id}`, call_id: `call_${id}`, name: tool, arguments: JSON.stringify(tool === "shell" ? { command: ["bash", "-lc", x.run] } : tool === "shell_command" ? { command: x.run } : { cmd: x.run }) }]);
  }
  if (/\/chat\/completions/.test(url)) { // A seller that speaks the common form
    const part = (delta: object, finish: string | null = null) => ({ id, object: "chat.completion.chunk", created: soon(), model: o.model, choices: [{ index: 0, delta, finish_reason: finish }] }), text = (t: string) => sse(s, [part({ role: "assistant", content: t }), part({}, "stop"), "[DONE]"], false);
    if (!tool) return text("ok"); const x = next("opencode", (o.messages ?? []).filter((m: any) => m.role === "tool").length); play.did.opencode = (play.did.opencode ?? 0) + 1; play.told.opencode = b;
    if (!x) return json(s, 429, { error: { type: "usage_limit_reached", message: "Usage limit reached. It resets in 2 hours." } }, { "retry-after": "7200" }); if ("say" in x) return text(x.say);
    return sse(s, [part({ role: "assistant", tool_calls: [{ index: 0, id: `call_${id}`, type: "function", function: { name: tool, arguments: JSON.stringify({ command: x.run, description: "Work" }) } }] }), part({}, "tool_calls"), "[DONE]"], false);
  }
  if (/\/usage$/.test(url)) return json(s, 200, { user_id: "u", account_id: "a", email: "nobody@example.com", plan_type: "plus", rate_limit: { allowed: true, limit_reached: false, primary_window: { used_percent: 25, limit_window_seconds: 18000, reset_after_seconds: 7200, reset_at: soon() }, secondary_window: { used_percent: 40, limit_window_seconds: 604800, reset_after_seconds: 90000, reset_at: soon() } }, credits: { has_credits: false, unlimited: false, balance: "0" } });
  return json(s, q.method === "GET" ? 404 : 200, {});
}); });
await new Promise<void>((f) => server.listen(0, "127.0.0.1", f)); const PORT = (server.address() as any).port, AT = `http://127.0.0.1:${PORT}`;

// ── A person's machine, made up ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** A sign-in that is nobody's. */
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url"), JWT = `${b64({ alg: "none", typ: "JWT" })}.${b64({ email: "nobody@example.com", exp: soon() + 864000, "https://api.openai.com/auth": { chatgpt_plan_type: "plus", chatgpt_user_id: "u", chatgpt_account_id: "a", user_id: "u" } })}.${b64({ no: 1 })}`;
function machine() {
  const root = mkdtempSync(join(tmpdir(), "routes-real-")), home = join(root, "home"), dir = join(root, "shop"), put = (f: string, t: string | object) => { mkdirSync(join(home, f, ".."), { recursive: true }); writeFileSync(join(home, f), typeof t === "string" ? t : JSON.stringify(t, null, 2)); }; mkdirSync(home); mkdirSync(dir);
  put(".claude/settings.json", { env: { ANTHROPIC_BASE_URL: AT, ANTHROPIC_AUTH_TOKEN: "nobody", CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", DISABLE_AUTOUPDATER: "1", CLAUDE_CODE_MAX_RETRIES: "0" }, permissions: { allow: ["Bash"] } }); put(".claude.json", { hasCompletedOnboarding: true, theme: "dark", projects: { [dir]: { hasTrustDialogAccepted: true } } });
  put(".codex/config.toml", `openai_base_url = "${AT}/v1"\nchatgpt_base_url = "${AT}/backend-api/"\ncheck_for_update_on_startup = false\n\n[projects."${dir}"]\ntrust_level = "trusted"\n`); put(".codex/auth.json", { auth_mode: "chatgpt", OPENAI_API_KEY: null, tokens: { id_token: JWT, access_token: JWT, refresh_token: "nobody", account_id: "a" }, last_refresh: new Date().toISOString() });
  const two = Number((version("opencode") ?? "1").split(".")[0]) >= 2; put(".config/opencode/opencode.json", two ? { providers: { ours: { name: "Ours", package: "@opencode/ai/providers/openai-compatible", settings: { baseURL: `${AT}/v1`, apiKey: "nobody" }, models: { one: { name: "One" } } } }, model: "ours/one", autoupdate: false } : { provider: { ours: { npm: "@ai-sdk/openai-compatible", name: "Ours", options: { baseURL: `${AT}/v1`, apiKey: "nobody" }, models: { one: { name: "One" } } } }, model: "ours/one", small_model: "ours/one", autoupdate: false });
  const env: NodeJS.ProcessEnv = { PATH: process.env.PATH, HOME: home, ROUTES_HOME: join(home, ".routes"), TERM: "xterm-256color", LANG: "C.UTF-8", SHELL: "/bin/bash", NODE_NO_WARNINGS: "1", ROUTES_DEBUG: "1", ROUTES_OPEN: "/bin/true" };
  writeFileSync(join(dir, "README.md"), "# Shop\n"); for (const a of [["init", "-q"], ["add", "."], ["-c", "user.name=n", "-c", "user.email=n@example.com", "commit", "-qm", "Start"]]) spawnSync("git", a, { cwd: dir, env });
  const routes = (...a: string[]) => { const r = spawnSync(process.execPath, [CLI, ...a], { cwd: dir, env, encoding: "utf8", timeout: 90_000, input: "" }); return { code: r.status, out: `${r.stdout}${r.stderr}` }; };
  return { home, dir, env, routes };
}
type Machine = ReturnType<typeof machine>;
/** A terminal with a program in it. What the program asks the terminal is answered, and what it asks the person is answered by `says`. */
function terminal(m: Machine, cmd: string[], says: [RegExp, string][]) {
  const line = `stty rows 45 cols 130; exec ${cmd.map((c) => `'${c.replaceAll("'", `'\\''`)}'`).join(" ")}`, p = spawn("script", ["-qfec", line, "/dev/null"], { cwd: m.dir, env: m.env, stdio: ["pipe", "pipe", "pipe"], detached: true }); let raw = "", seen = 0, over = false; const used = new Set<number>(), type = (t: string) => { if (!over) p.stdin.write(t); }; p.stdin.on("error", () => {});
  const plain = (t: string) => t.replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, "").replace(/\x1b\[(\d*)C/g, " ").replace(/\x1b\[[0-9;?<>=]*[ -\/]*[@-~]/g, " ").replace(/\x1b[PX^_][\s\S]*?\x1b\\/g, "").replace(/\x1b./g, "").replace(/[\r\x00-\x08]/g, "");
  p.stdout.on("data", (d) => { const t = d.toString("utf8"); raw += t; if (/\x1b\[6n/.test(t)) type("\x1b[1;1R"); if (/\x1b\[0?c/.test(t)) type("\x1b[?62;c"); if (/\x1b\]1([01]);\?/.test(t)) type("\x1b]10;rgb:ffff/ffff/ffff\x1b\\\x1b]11;rgb:0000/0000/0000\x1b\\");
    const now = plain(raw.slice(seen)).replace(/\s+/g, " "); says.forEach(([r, k], i) => { if (!used.has(i) && r.test(now)) { used.add(i); setTimeout(() => type(k), 700); } }); });
  p.on("close", () => { over = true; });
  return { type, text: () => plain(raw), over: () => over, pid: p.pid!, mark: () => { seen = raw.length; }, end: () => { if (!over) try { process.kill(-p.pid!, "SIGKILL"); } catch { /* gone */ } } };
}
const until = async (f: () => boolean, ms: number) => { for (const end = Date.now() + ms; Date.now() < end; await nap(250)) if (f()) return true; return f(); };
const TRUST: [RegExp, string][] = [[/Trust all and continue/, "\x1b[B\r"], [/Do you trust the (?:files|contents)|Is this a project you (?:created|trust)/, "\r"]];
const kept = (m: Machine, d: string): any[] => { const at = join(m.home, ".routes", d); return existsSync(at) ? readdirSync(at).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(at, f), "utf8"))) : []; };

// ── One whole handover ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
interface Step { step: string; ok: boolean; say?: string }
async function handover(from: string, to: string): Promise<{ steps: Step[]; log: string }> {
  const m = machine(), steps: Step[] = [], log: string[] = [], add = (step: string, ok: boolean, say?: string) => { steps.push({ step, ok, ...(say ? { say } : {}) }); return ok; }, done = () => ({ steps, log: log.join("\n") }); play.out = from; play.did = {}; play.calls = []; play.told = {};
  const c = m.routes("connect", COMMAND[from]!, COMMAND[to]!, "--yes"); log.push(c.out); add("Both let Routes in", c.code === 0 && !/left alone|it gave no reason|✕/.test(c.out));
  m.routes("mine", "add", "Claude Pro"); m.routes("mine", "add", "ChatGPT Plus");
  const task = "Write price.mjs with total and withDelivery. Under 50 pounds, delivery is 3.99.", first = terminal(m, from === "opencode" ? ["opencode", "--prompt", task] : [COMMAND[from]!, task], TRUST);
  try {
    const half = await until(() => existsSync(join(m.dir, "price.mjs")), 60_000); add(`${from} did half of the job`, half); const heard = half && await until(() => kept(m, "handovers").length > 0, 45_000), h = kept(m, "handovers")[0];
    if (!add(`${from} said that it had run out`, heard && h.program === from && h.why === "limit", h ? `${h.program}: ${h.why}${h.until ? `, until ${h.until}` : ""}${h.proc ? "" : ", process not known"}${h.proc?.shared ? ", in the background" : ""}` : undefined)) { log.push(first.text().slice(-6000)); return done(); }
    const second = terminal(m, [process.execPath, CLI, "resume", h.id, "--yes", "--with", to], [[/Has it stopped working in this folder\?/, "y\n"], [/must not change files while/, "y\n"], [/Has it stopped\?/, "y\n"], [/all right to leave running\?/, "y\n"], ...TRUST, [/Do you want to proceed\?|Would you like to run/, "\r"]]);
    try {
      const whole = await until(() => /withDelivery/.test(readFileSync(join(m.dir, "price.mjs"), "utf8")) || second.over(), 90_000), good = spawnSync(process.execPath, ["-e", `import(${JSON.stringify(join(m.dir, "price.mjs"))}).then((p) => process.exit(p.withDelivery([{ price: 100, count: 2 }]) === 599 && p.withDelivery([{ price: 5000, count: 1 }]) === 5000 ? 0 : 1), () => process.exit(1))`]).status === 0;
      add(`${to} was given the note`, /What the person asked|price\.mjs/.test(play.told[to] ?? "") && /Carry this on/.test(play.told[to] ?? "")); add("The note holds what was asked", existsSync(join(m.dir, ".routes/handover.md")) && readFileSync(join(m.dir, ".routes/handover.md"), "utf8").includes("delivery is 3.99")); add(`${to} finished the job, and it works`, whole && good);
      const w = kept(m, "work")[0], what: string[] = (w?.events ?? []).map((e: any) => e.what); add(`${from} was stopped, and shown to be`, what.includes("closed") || what.includes("found_stopped") || what.includes("said_stopped"), what.join(", "));
      await nap(2500); for (const k of ["/exit", "\r", "\r"]) { second.type(k); await nap(900); } if (!await until(() => second.over(), 8000)) { second.type("\x03"); await nap(300); second.type("\x03"); } add(`${to} was left, and what it did was looked over`, await until(() => second.over(), 15_000) && /went on\./.test(second.text()));
      log.push(`\n── ${from}\n${first.text().slice(-3500)}\n── ${to}\n${second.text().slice(0, 2500)}\n…\n${second.text().slice(-3500)}`);
    } finally { second.end(); }
  } finally { first.end(); for (const cmd of [["codex", "app-server", "daemon", "stop"], ["opencode", "service", "stop"]]) if (steps.length && spawnSync("which", [cmd[0]!]).status === 0) spawnSync(cmd[0]!, cmd.slice(1), { env: m.env, timeout: 15_000 }); log.push(`\n── what was asked of the companies\n${[...new Set(play.calls)].join("\n").slice(0, 5000)}`); }
  return done();
}

const has = ALL.filter((p) => version(COMMAND[p]!)), want = process.argv.slice(2).filter((a) => a.includes(":")), pairs = want.length ? want.map((w) => w.split(":").map((x) => OF[x] ?? x) as [string, string]) : has.flatMap((a) => has.filter((b) => b !== a).map((b): [string, string] => [a, b]));
console.log(has.map((p) => `${p} ${version(COMMAND[p]!)}`).join(", ")); let bad = 0;
for (const [a, b] of pairs) { const t = Date.now(), r = await handover(a, b), ok = r.steps.length > 6 && r.steps.every((s) => s.ok); if (!ok) bad++; console.log(`\n${ok ? "PASSED" : "FAILED"}  ${a} to ${b}, ${Math.round((Date.now() - t) / 1000)} s`); for (const s of r.steps) console.log(`  ${s.ok ? "yes" : "NO "}  ${s.step}${s.say ? ` (${s.say})` : ""}`); if (!ok || SHOW) console.log(r.log.replace(/\n{3,}/g, "\n\n")); }
console.log(`\n${pairs.length - bad} of ${pairs.length} handovers passed`); process.exit(bad ? 1 : 0);
