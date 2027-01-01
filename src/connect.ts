// Puts Routes into the AI programs on this machine, and takes it out again. Each program's own command is used where it has one.
// Every change is shown before it is made. Three kinds of thing are ever written: the program's entry for Routes, one short skill file
// that tells it when to ask, and a few lines that let it tell Routes when it has run out. All of it comes out again with `routes disconnect`.
import { spawnSync } from "./later.ts";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { openCodeIs } from "./plugs.ts";
import { WHAT } from "./say.ts";

export interface Place { home: string; path: string; run: string[]; /** The words that start the small listener. Not there: no listener is put in. */ hear?: string[] }
export interface Step { program: string; say: string; do: () => string | undefined }
const has = (p: Place, cmd: string) => p.path.split(delimiter).some((d) => d && existsSync(join(d, cmd)));
const call = (p: Place, cmd: string[]) => { const r = spawnSync(cmd[0]!, cmd.slice(1), { env: { ...process.env, HOME: p.home, PATH: p.path }, encoding: "utf8", timeout: 60_000 }); return r.status === 0 ? undefined : (r.stderr || r.stdout || r.error?.message || "it gave no reason").trim().split("\n").at(-1)!.slice(0, 200); };

export const SKILL = `---
name: routes
description: Use before choosing, recommending or starting work on an AI model, plan or subscription; when a usage limit, quota, rate-limit or credit error appears; when a model is retired, missing or renamed; and before running anything on an AI plan with nobody watching or for a business. Also for what somebody can do with the AI they pay for, or whether they pay for a model twice. Gives current rules, limits, end dates and other ways to carry on.
---

# Routes

${WHAT} It runs on this machine, and answers from company pages, each with the day it was read. What you remember of AI plans, prices and models is likely out of date.

**Somebody asks which of their plans can do something?** Call \`can_i_use\` at once with only what they said, and pass on its answer. Ask them nothing first: no form, no list of plans. It sees which plans this machine is signed in to, works through whatever they left out, and says if it matters.

**What can they do with what they pay for, with no model named?** \`my_ai\`: what they have, what each plan allows, what is left where it is known, and what they pay for twice. An API account is a second bill, in \`by_use\`: never offer it in place of a plan they already pay for. Allowed, signed in, left and ready are four things: never say one for another.

Ask it without being told to:

- **When you run out yourself,** Routes hears it and asks the person whether another AI may go on. Never start \`routes resume\` or \`routes move\` for them: each closes the AI that was at work, which may be you. \`routes doctor\` says what is ready here.
- **Before a job** that will use a plan or a model: \`check_use\` with the whole job. Only \`ready\` means go.
- **Before you hand work to another agent, or start one:** \`who_can_work\` says which AI on this machine can take it now. \`unknown\` is never a yes.
- **At a limit:** \`check_use\` again with \`used_up\`. \`whats_left\` says when each plan opens again. Say what else could carry on, first what they already pay for (\`instead\`). No plan can? \`pay_by_use\` says what the model costs without one. Don't switch, spend or buy without a yes.
- **Work that should go on by itself,** through limits, busy times and models that go: offer \`routes do "the task" --models a,b --for me\`, and start it only with a yes, because it uses their plans. See https://routes.sh/docs/carry-on.md
- **When you take over from another AI:** read \`.routes/handover.md\`, then ask \`recall\` before you guess why something was done or try what may have failed already.
- **When you are asked to keep a note:** write what was decided, what didn't work and what is left in \`.routes/note.md\`, briefly, and go on with the work. If \`ROUTES.md\` is in the project, it is the owner's own rules for what happens then: read it, and never change its settings.
- **When a model fails, or before building on one:** \`whats_ending\`.

Do the steps marked \`app\` yourself. Put only those marked \`person\` to the person. Pass on the source and the day.

No Routes tools here? The same questions work from a terminal: \`routes glm-5.4 overnight\`, or \`routes help\`.

No \`routes\` command either? Ask once with nothing installed: \`curl -fsSL https://routes.sh/try | sh -s -- glm-5.4 overnight\`, or \`npx routes.sh glm-5.4 overnight\`. Or read https://routes.sh and a model's name, such as https://routes.sh/glm-5.4. To keep it, the person can agree to what https://routes.sh says.
`;
const skill = (p: Place, program: string, dir: string): Step => { const f = join(p.home, dir, "skills/routes/SKILL.md"); return { program, say: `Write ~/${dir}/skills/routes/SKILL.md, which says when to ask`, do: () => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, SKILL); return undefined; } }; };
/** For programs that keep a JSON file and have no command of their own. A file that isn't plain JSON is left alone. */
const entry = (p: Place, program: string, file: string, value: unknown | undefined): Step => ({ program, say: `${value ? "Add routes to" : "Take routes out of"} ~/${file}`, do: () => {
  const f = join(p.home, file); let o: any = {}; if (existsSync(f)) { try { o = JSON.parse(readFileSync(f, "utf8") || "{}"); } catch { return `~/${file} isn't plain JSON, so it was left alone`; } copyFileSync(f, `${f}.before-routes`); }
  if (typeof o !== "object" || !o || Array.isArray(o)) return `~/${file} isn't what was expected, so it was left alone`;
  o.mcpServers = { ...o.mcpServers }; if (value) o.mcpServers.routes = value; else delete o.mcpServers.routes; mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, `${JSON.stringify(o, null, 2)}\n`); return undefined; } });

const LISTENER = /[\\/]heard\.(?:js|ts)/, quoted = (w: string[]) => w.map((x) => /^[\w@%+=:,./-]+$/.test(x) ? x : `'${x.replaceAll("'", `'\\''`)}'`).join(" ");
/** Changes one of a program's own JSON files. A file that isn't plain JSON is left alone, and the one before is kept beside it. */
const alter = (f: string, name: string, how: (o: any) => string | undefined | false): string | undefined => {
  let o: any = {}; const there = existsSync(f); if (there) { try { o = JSON.parse(readFileSync(f, "utf8") || "{}"); } catch { return `${name} isn't plain JSON, so it was left alone`; } } if (typeof o !== "object" || !o || Array.isArray(o)) return `${name} isn't what was expected, so it was left alone`;
  const e = how(o); if (e) return e; if (e === false) return undefined; if (there) copyFileSync(f, `${f}.before-routes`); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, `${JSON.stringify(o, null, 2)}\n`); return undefined; };
/** Everybody else's hooks stay as they are. Ours are taken out, and put in again only when asked. */
const hooks = (o: any, events: Record<string, object> | undefined): string | false | undefined => {
  if (o.hooks !== undefined && (typeof o.hooks !== "object" || !o.hooks || Array.isArray(o.hooks))) return "its hooks aren't in the form that was expected, so they were left alone"; let had = false; const all = { ...o.hooks };
  for (const [k, v] of Object.entries<any>(all)) { if (!Array.isArray(v)) continue; const rest = v.map((g: any) => Array.isArray(g?.hooks) ? { ...g, hooks: g.hooks.filter((h: any) => !(typeof h?.command === "string" && LISTENER.test(h.command))) } : g).filter((g: any, i: number) => { const lost = Array.isArray(g?.hooks) && g.hooks.length < v[i].hooks.length; had ||= lost; return !lost || g.hooks.length; }); if (rest.length) all[k] = rest; else delete all[k]; }
  if (!events && !had) return false; for (const [k, h] of Object.entries(events ?? {})) all[k] = [...(Array.isArray(all[k]) ? all[k] : []), { hooks: [h] }]; if (Object.keys(all).length) o.hooks = all; else delete o.hooks; return undefined; };
const line = (o: any, hear: string[] | undefined, what = ["line"]): false | undefined => { const now = o.statusLine?.command, ours = typeof now === "string" && LISTENER.test(now), old = ours ? /--before (\S+)$/.exec(now)?.[1] : typeof now === "string" ? Buffer.from(now).toString("base64url") : undefined;
  if (!hear) { if (!ours) return false; if (old) o.statusLine.command = Buffer.from(old, "base64url").toString(); else delete o.statusLine; return undefined; }
  o.statusLine = { ...(o.statusLine ?? {}), type: "command", command: `${quoted([...hear, ...what])}${old ? ` --before ${old}` : ""}` }; return undefined; };
/** Grok Build keeps its own in TOML, and has it off. Only a few lines of ours are added at the end, between two marks, and only where nothing is said of it yet. */
const MARKS = ["# Put here by Routes (https://routes.sh). To take it out: routes disconnect", "# The end of what Routes put here"] as const;
const grokLine = (f: string, hear: string[] | undefined): string | undefined => { let t = ""; try { t = readFileSync(f, "utf8"); } catch { if (!hear) return undefined; } const i = t.indexOf(MARKS[0]), j = t.indexOf(MARKS[1]), rest = i >= 0 && j > i ? `${t.slice(0, i).trimEnd()}\n${t.slice(j + MARKS[1].length).replace(/^\n/, "")}`.replace(/^\n+/, "") : t; if (hear && /^\s*(?:\[\s*ui\s*\.\s*status_line\s*\]|status_line\s*=|ui\.status_line)/m.test(rest)) return "You have a line of your own there already, so it was left alone"; const next = hear ? `${rest.trimEnd()}${rest.trim() ? "\n\n" : ""}${MARKS[0]}\n[ui.status_line]\ntype = "command"\ncommand = ${JSON.stringify(quoted([...hear, "foot", "grok-build"]))}\n${MARKS[1]}\n` : rest; if (next === t) return undefined; if (t) copyFileSync(f, `${f}.before-routes`); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, next); return undefined; };
/** OpenCode 2 reads `setup`, version 1 reads `server`, and the oldest want a plain function. */
export const plugin = (hear: string[], old = false) => `// Put here by Routes (https://routes.sh), so that it hears when OpenCode has run out. It passes on the error, the folder and the session's number, on this
// machine only, and changes nothing. To take it out: routes disconnect
import { spawn } from "node:child_process";
const [command, ...args] = ${JSON.stringify([...hear, "opencode"])};
const tell = (o) => { try { const p = spawn(command, args, { stdio: ["pipe", "ignore", "ignore"] }); p.on("error", () => {}); p.stdin.on("error", () => {}); p.stdin.end(JSON.stringify({ hook_event_name: "SessionError", pid: process.pid, ...o })); p.unref(); } catch {} };
const waits = new Map();
const server = async (input) => ({ event: async ({ event }) => {
  // At a limit, version 1 doesn't end with an error. It waits, for hours if need be, and tries again. A short wait is its own affair.
  if (event?.type === "session.status") { const s = event.properties?.status, id = event.properties?.sessionID; if (s?.type !== "retry" || !(s.next - Date.now() > 3 * 6e4) || waits.get(id) === s.next) return; waits.set(id, s.next); return tell({ session_id: id, cwd: input?.directory, provider: s.action?.provider, error: { status: 429, headers: { "retry-after": String(Math.ceil((s.next - Date.now()) / 1000)) }, message: s.message } }); }
  if (event?.type !== "session.error") return; const e = event.properties?.error, d = e?.data ?? {}; if (!e || e.name === "MessageAbortedError") return; tell({ session_id: event.properties?.sessionID, cwd: input?.directory, provider: d.providerID, error: { status: d.statusCode, headers: d.responseHeaders, message: [d.message, d.responseBody].filter(Boolean).join(" ") } }); } });
${old ? "export const Routes = server;" : `const setup = (ctx) => {
  const stop = new AbortController();
  void (async () => { try { for await (const event of ctx.event.subscribe({ signal: stop.signal })) {
    if (event?.type !== "session.execution.failed") continue; const d = event.data ?? {}; let cwd = ctx.location?.directory, provider;
    try { const got = await ctx.session.get({ sessionID: d.sessionID }), s = got?.data ?? got; cwd = s?.location?.directory ?? s?.directory ?? cwd; provider = s?.model?.providerID; } catch {}
    tell({ session_id: d.sessionID, cwd, provider, error: { status: d.error?.status, message: [d.error?.type, d.error?.message].filter(Boolean).join(" ") } });
  } } catch {} })();
  return () => stop.abort();
};
export default { id: "routes", setup, server };`}
`;
/** Hermes keeps its conversations in one gateway, so the program that calls says nothing of the folder. It knows both, and which conversations are at work, and that is all that is kept. */
export const hermesPlugin = (hear: string[]) => `# Put here by Routes (https://routes.sh), so that it hears when Hermes has run out. It passes on the error, the folder and the conversation's number,
# on this machine only, and changes nothing. To take it out: routes disconnect
import json, os, re, subprocess, time

COMMAND = ${JSON.stringify([...hear, "hermes"])}
AT = os.path.join(os.environ.get("ROUTES_HOME") or os.path.join(os.path.expanduser("~"), ".routes"), "hermes")


def register(ctx):
    told = set()

    def folder():
        try:
            return ctx.session_cwd() or None
        except Exception:
            return None

    def mark(session, on):
        try:
            f = os.path.join(AT, re.sub(r"[^\\w-]", "_", str(session)) + ".json")
            if on:
                os.makedirs(AT, mode=0o700, exist_ok=True)
                with open(f, "w") as o:
                    json.dump({"id": session, "folder": folder(), "pid": os.getpid()}, o)
            elif os.path.exists(f):
                os.remove(f)
        except Exception:
            pass

    def began(**k):
        mark(k.get("session_id"), True)

    def ended(**k):
        mark(k.get("session_id"), False)

    def failed(**k):
        try:
            turn = k.get("turn_id") or k.get("session_id")
            if k.get("reason") not in ("rate_limit", "billing") or turn in told:
                return
            told.add(turn)
            e = k.get("error") or {}
            p = subprocess.Popen(COMMAND, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
            p.stdin.write(json.dumps({"hook_event_name": "SessionError", "pid": os.getpid(), "session_id": k.get("session_id"), "cwd": folder(), "provider": k.get("provider"),
                                      "error": {"status": k.get("status_code"), "message": str(e.get("message") if isinstance(e, dict) else e)[:4000]}}).encode())
            p.stdin.close()
        except Exception:
            pass

    ctx.register_hook("pre_llm_call", began)
    ctx.register_hook("on_session_end", ended)
    ctx.register_hook("api_request_error", failed)
`;
const YAML = `name: routes
version: "1.0"
description: Lets Routes hear when Hermes has run out
provides_hooks:
  - pre_llm_call
  - on_session_end
  - api_request_error
`;
/** What lets each program say that it has run out, and lets little being left be known in time. */
const ID: Record<string, string> = { claude: "claude-code", grok: "grok-build" };
/** Where each keeps the listener. */
const EAR: Record<string, string> = { claude: ".claude/settings.json", codex: ".codex/hooks.json", opencode: ".config/opencode/plugins/routes.js", copilot: ".copilot/hooks/routes.json", grok: ".grok/hooks/routes.json", hermes: ".hermes/plugins/routes/__init__.py" };
function listen(p: Place, id: string, on: boolean): Step[] {
  const hear = p.hear; if (on && !hear) return []; const h = (more: object = {}) => ({ type: "command", command: quoted([...hear!, ID[id] ?? id]), timeout: 20, ...more }),
    // A program run for one answer leaves straight after it says that it ended badly, and takes a slow listener with it. So the shell takes the message at once, and the listener works on behind it.
    quick = (more: object = {}) => ({ ...h(more), command: `i=$(cat); (printf %s "$i" | ROUTES_PARENT=$PPID nohup ${h().command} >/dev/null 2>&1 &)` });
  if (id === "claude") { const f = join(p.home, ".claude/settings.json"), name = "~/.claude/settings.json"; return on ? [
    { program: "Claude Code", say: `Let it tell Routes when it has run out, or little is left (hooks in ${name})`, do: () => alter(f, name, (o) => hooks(o, { StopFailure: quick(), UserPromptSubmit: h(), PostToolBatch: h() })) },
    { program: "Claude Code", say: `Read what is left from the line at its foot. A line of your own stays as it is`, do: () => alter(f, name, (o) => line(o, hear)) }] : existsSync(f) && LISTENER.test(readFileSync(f, "utf8")) ? [{ program: "Claude Code", say: `Take the listener out of ${name}`, do: () => alter(f, name, (o) => { const a = hooks(o, undefined), b = line(o, undefined); return typeof a === "string" ? a : a === false && b === false ? false : undefined; }) }] : []; }
  if (id === "codex") { const f = join(p.home, ".codex/hooks.json"), name = "~/.codex/hooks.json"; return on ? [{ program: "Codex", say: `Let it tell Routes when it has run out, or little is left (${name}). Codex asks you to trust this: type /hooks in it`, do: () => alter(f, name, (o) => hooks(o, { PostModelRequest: quick({ async: true }), UserPromptSubmit: h(), PostToolUse: h() })) }] : existsSync(f) && LISTENER.test(readFileSync(f, "utf8")) ? [{ program: "Codex", say: `Take the listener out of ${name}`, do: () => alter(f, name, (o) => hooks(o, undefined)) }] : []; }
  if (id === "opencode") { const f = join(p.home, ".config/opencode/plugins/routes.js"), name = "~/.config/opencode/plugins/routes.js"; return on ? [{ program: "OpenCode", say: `Let it tell Routes when it has run out (${name})`, do: () => { const v = spawnSync("opencode", ["--version"], { env: { ...process.env, HOME: p.home, PATH: p.path }, encoding: "utf8", timeout: 20_000 }), [a = 9, b = 0, c = 0] = (/(\d+)\.(\d+)\.(\d+)/.exec(v.stdout ?? "")?.slice(1) ?? []).map(Number); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, plugin(hear!, a < 1 || (a === 1 && (b < 18 || (b === 18 && c < 29))))); return undefined; } }] : existsSync(f) ? [{ program: "OpenCode", say: `Delete ${name}`, do: () => { rmSync(f); return undefined; } }] : []; }
  // These read every file in a folder of their own, so Routes has one to itself there.
  if (id === "copilot" || id === "grok") { const f = join(p.home, EAR[id]!), name = `~/${EAR[id]}`, program = id === "grok" ? "Grok Build" : "GitHub Copilot"; const g = join(p.home, id === "grok" ? ".grok/config.toml" : ".copilot/settings.json"), gn = g.replace(p.home, "~"), at = existsSync(g) && LISTENER.test(readFileSync(g, "utf8")); if (!on) return [...(existsSync(f) ? [{ program, say: `Delete ${name}`, do: () => { rmSync(f); return undefined; } }] : []), ...(at ? [{ program, say: `Take the line at its foot out of ${gn}`, do: () => id === "grok" ? grokLine(g, undefined) : alter(g, gn, (o) => line(o, undefined)) }] : [])];
    const own = (x: { command: string; timeout: number }) => ({ type: "command", bash: x.command, timeoutSec: x.timeout }), all = id === "grok" ? { hooks: { StopFailure: [{ hooks: [quick()] }], UserPromptSubmit: [{ hooks: [h()] }], PostToolUse: [{ hooks: [h()] }] } } : { version: 1, hooks: { ErrorOccurred: [own(quick())], PostToolUse: [own(h())] } };
    return [{ program, say: `Let it tell Routes when it has run out (${name})`, do: () => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, `${JSON.stringify(all, null, 2)}\n`); return undefined; } }, { program, say: `Show what is left of your plan in the line at its foot (${gn}). A line of your own stays as it is`, do: () => id === "grok" ? grokLine(g, hear) : alter(g, gn, (o) => line(o, hear, ["foot", "copilot"])) }]; }
  if (id === "hermes") { const d = join(p.home, ".hermes/plugins/routes"); return on ? [{ program: "Hermes", say: "Let it tell Routes when it has run out (~/.hermes/plugins/routes)", do: () => { mkdirSync(d, { recursive: true }); writeFileSync(join(d, "plugin.yaml"), YAML); writeFileSync(join(d, "__init__.py"), hermesPlugin(hear!)); return call(p, ["hermes", "plugins", "enable", "routes"]); } }]
    : existsSync(d) ? [{ program: "Hermes", say: "Delete ~/.hermes/plugins/routes", do: () => { const e = call(p, ["hermes", "plugins", "disable", "routes"]); rmSync(d, { recursive: true }); return e; } }] : []; }
  return [];
}
/** Whether a program here tells Routes when it has run out. */
/** How many of the three parts of the listener Codex has been told by its owner to trust. It keeps that beside its settings, by the name of the file and the event: codex-rs/hooks/src/lib.rs, 0.172.0. Nothing else is read. */
export const trusted = (p: Place): number => { let t = ""; try { t = readFileSync(join(p.home, ".codex/config.toml"), "utf8"); } catch { return 0; } return ["post_model_request", "user_prompt_submit", "post_tool_use"].filter((e) => new RegExp(`hooks\\.json:${e}:\\d+:\\d+"\\s*(?:\\]\\s*\\n(?:(?!\\s*\\[).*\\n)*?\\s*|=\\s*\\{[^}\\n]*|\\.)trusted_hash\\s*=`).test(t)).length; };
export const listening = (p: Place, id: string) => { const f = join(p.home, EAR[id] ?? "none"); return existsSync(f) && LISTENER.test(readFileSync(f, "utf8")); };

/** Amazon has a program by that name too. GitHub's says so when asked its version. */
const anotherCopilot = (p: Place) => !existsSync(join(p.home, ".copilot")) && !/github/i.test(spawnSync("copilot", ["--version"], { env: { ...process.env, HOME: p.home, PATH: p.path }, encoding: "utf8", timeout: 20_000, input: "" }).stdout ?? "");
/** Every program that Routes knows how to connect, by the word that is typed for it. */
export const CAN: [string, string][] = [["claude", "Claude Code"], ["opencode", "OpenCode"], ["codex", "Codex"], ["gemini", "Gemini CLI"], ["cursor", "Grok Build (Cursor)"], ["grok", "Grok Build"], ["copilot", "GitHub Copilot"], ["hermes", "Hermes"]];
/** Which of the words somebody gave are here, which aren't, and which mean nothing to Routes. The same tool under its longer name is the same tool. */
export function wanted(p: Place, words: string[]): { here: string[]; away: string[]; odd: string[] } {
  const l = [...new Set(words.map((w) => ({ "claude-code": "claude", "grok-build": "grok", "gemini-cli": "gemini", "github-copilot": "copilot", "hermes-agent": "hermes" } as Record<string, string>)[w.toLowerCase()] ?? w.toLowerCase()))], here = found(p).map((f) => f.id), known = l.filter((w) => CAN.some(([id]) => id === w));
  return { here: known.filter((w) => here.includes(w)), away: known.filter((w) => !here.includes(w)).map((w) => CAN.find(([id]) => id === w)![1]), odd: l.filter((w) => !known.includes(w)) };
}
export function found(p: Place) {
  return CAN.filter(([cmd]) => (has(p, cmd!) && (cmd !== "copilot" || !anotherCopilot(p))) || (cmd === "cursor" && existsSync(join(p.home, ".cursor")))).map(([id, name]) => ({ id: id!, name: name! }));
}
export function connect(p: Place, only?: string[]): Step[] {
  const on = found(p).filter((f) => !only?.length || only.includes(f.id)), is = (id: string) => on.some((f) => f.id === id), // An older entry by the same name is put right, not left pointing at something that has gone.
    run = (program: string, cmd: string[], out?: string[]): Step => ({ program, say: `Run: ${cmd.join(" ").replaceAll(p.home, "~")}`, do: () => { const e = call(p, cmd); return e && out && /exist/i.test(e) && !call(p, out) ? call(p, cmd) : e; } }), out: Step[] = [];
  if (is("claude")) out.push(run("Claude Code", ["claude", "mcp", "add", "--scope", "user", "routes", "--", ...p.run], ["claude", "mcp", "remove", "--scope", "user", "routes"]), skill(p, "Claude Code", ".claude"), ...listen(p, "claude", true));
  if (is("opencode")) out.push({ program: "OpenCode", say: `Run: opencode mcp add routes -- ${p.run.join(" ")}, for all your projects`.replaceAll(p.home, "~"), /* Version 1 always means all of them, and doesn't know the word. */ do: () => call(p, ["opencode", "mcp", "add", "routes", ...(openCodeIs(p.path, p.home) === 1 ? [] : ["--global"]), "--", ...p.run]) }, ...listen(p, "opencode", true));
  if (is("codex")) out.push(run("Codex", ["codex", "mcp", "add", "routes", "--", ...p.run], ["codex", "mcp", "remove", "routes"]), ...listen(p, "codex", true));
  const shared = [is("opencode") && "OpenCode", is("codex") && "Codex", (is("cursor") || is("grok")) && "Grok Build", is("copilot") && "GitHub Copilot"].filter((x): x is string => !!x); if (shared.length) out.push(skill(p, shared.join(", ").replace(/, ([^,]+)$/, " and $1"), ".agents"));
  if (is("gemini")) out.push(run("Gemini CLI", ["gemini", "mcp", "add", "--scope", "user", "routes", ...p.run]));
  // Grok Build was Cursor until November 2026. Its window keeps Cursor's file, and its terminal reads that file too.
  if (is("cursor")) out.push(entry(p, "Grok Build (Cursor)", ".cursor/mcp.json", { command: p.run[0], args: p.run.slice(1) }));
  else if (is("grok")) out.push(run("Grok Build", ["grok", "mcp", "add", "routes", "--", ...p.run], ["grok", "mcp", "remove", "routes"]));
  if (is("grok")) out.push(...listen(p, "grok", true));
  if (is("copilot")) out.push(run("GitHub Copilot", ["copilot", "mcp", "add", "routes", "--", ...p.run], ["copilot", "mcp", "remove", "routes"]), ...listen(p, "copilot", true));
  if (is("hermes")) out.push(run("Hermes", ["hermes", "mcp", "add", "routes", "--", ...p.run], ["hermes", "mcp", "remove", "routes"]), skill(p, "Hermes", ".hermes"), ...listen(p, "hermes", true));
  return out;
}
export function disconnect(p: Place): Step[] {
  const on = found(p), is = (id: string) => on.some((f) => f.id === id), out: Step[] = [];
  if (is("claude")) out.push({ program: "Claude Code", say: "Run: claude mcp remove --scope user routes", do: () => call(p, ["claude", "mcp", "remove", "--scope", "user", "routes"]) });
  if (is("codex")) out.push({ program: "Codex", say: "Run: codex mcp remove routes", do: () => call(p, ["codex", "mcp", "remove", "routes"]) });
  if (is("gemini")) out.push({ program: "Gemini CLI", say: "Run: gemini mcp remove --scope user routes", do: () => call(p, ["gemini", "mcp", "remove", "--scope", "user", "routes"]) });
  if (is("cursor") && existsSync(join(p.home, ".cursor/mcp.json"))) out.push(entry(p, "Grok Build (Cursor)", ".cursor/mcp.json", undefined));
  else if (is("grok")) out.push({ program: "Grok Build", say: "Run: grok mcp remove routes", do: () => call(p, ["grok", "mcp", "remove", "routes"]) });
  if (is("copilot")) out.push({ program: "GitHub Copilot", say: "Run: copilot mcp remove routes", do: () => call(p, ["copilot", "mcp", "remove", "routes"]) });
  if (is("hermes")) out.push({ program: "Hermes", say: "Run: hermes mcp remove routes", do: () => call(p, ["hermes", "mcp", "remove", "routes"]) });
  if (is("opencode")) out.push({ program: "OpenCode", say: "Its pages give no command for this", do: () => "take the routes entry out of ~/.config/opencode/opencode.json yourself" });
  for (const id of Object.keys(EAR)) out.push(...listen(p, id, false));
  for (const d of [".claude", ".agents", ".hermes"]) if (existsSync(join(p.home, d, "skills/routes/SKILL.md"))) out.push({ program: "Skill", say: `Delete ~/${d}/skills/routes`, do: () => { rmSync(join(p.home, d, "skills/routes"), { recursive: true }); return undefined; } });
  return out;
}
