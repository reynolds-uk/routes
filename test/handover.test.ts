// A handover from end to end: the first is closed, the files are copied, one AI at a time, the check is run and the record says what was seen.
// And the open plug: any tool may join, none is preferred, and nobody but its owner can let one in.
import "./held/use.ts";
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { listening, trusted } from "../src/connect.ts";
import { handover, handovers, recordLeft, type Left } from "../src/handover.ts";
import { Routes } from "../src/index.ts";
import { memoryLedger } from "../src/ledger.ts";
import { addPlug, dropPlug, fill, OURS, ownServer, plugs, wrong, type Plug } from "../src/plugs.ts";
import { choice, goOn, move } from "../src/resume.ts";
import { DEFAULT, parse, type Rules } from "../src/rules.ts";
import type { Ctx } from "../src/run.ts";
import { atWork, keepTalk, lastTalk, lately, note, results, times, work, works } from "../src/work.ts";
import { caller, hold, processes } from "../src/writer.ts";

const D = realpathSync(mkdtempSync(join(tmpdir(), "routes-keep-"))), bin = join(D, "bin"), src = (f: string) => fileURLToPath(new URL(`../src/${f}`, import.meta.url)), nap = (ms: number) => new Promise((f) => setTimeout(f, ms));
mkdirSync(bin); process.env.ROUTES_HOME = join(D, "home/.routes"); mkdirSync(process.env.ROUTES_HOME, { recursive: true }); process.env.ROUTES_TELL = "off"; process.env.PATH = `${bin}:${join(process.execPath, "..")}:/usr/bin:/bin`;
const put = (n: string, b: string) => { writeFileSync(join(bin, n), b); chmodSync(join(bin, n), 0o755); }, read = (f: string) => existsSync(join(D, f)) ? readFileSync(join(D, f), "utf8") : "";
put("codex", `#!/bin/sh\ncase "$1" in login|app-server) exit 0;; esac\necho "$*" > "${D}/args"\necho theirs >> a.txt; echo new > b.txt\n`); put("opencode", "#!/bin/sh\nexit 0\n"); put("mytool", `#!/bin/sh\necho "$*" > "${D}/mine"\n`);
const R = new Routes(JSON.parse(readFileSync(new URL("./held/v2/registry.json", import.meta.url), "utf8")), new Date("2026-12-30T12:00:00Z")), codes = [...Object.keys(R.registry.needs), ...R.registry.plans.flatMap((p) => p.routes.flatMap((r) => (r.spending.prevent ?? []).map((s) => s.code)))];
const mine = { tiers: ["openai-chatgpt-plus", "anthropic-claude-ultra"], met: codes, found: [{ tier: "openai-chatgpt-plus", by: "Codex" }, { tier: "anthropic-claude-ultra", by: "Claude Code" }] };
const project = () => { const d = realpathSync(mkdtempSync(join(tmpdir(), "routes-proj-"))), git = (...a: string[]) => execFileSync("git", ["-c", "user.name=a", "-c", "user.email=a@b", ...a], { cwd: d, stdio: "ignore" }); writeFileSync(join(d, "a.txt"), "one\n"); git("init", "-q"); git("add", "-A"); git("commit", "-qm", "a"); writeFileSync(join(d, "a.txt"), "half\n"); return d; };
const ctx = (answers: string[] | undefined) => { const said: string[] = []; return { said, x: { routes: () => R, mine, look: { colour: false, width: 200 }, json: false, say: (s = "") => said.push(s), note: (s: string) => said.push(s), file: "", dry: false, again: false, ...(answers ? { ask: async (q: string) => { said.push(q); return answers.shift() ?? ""; } } : {}) } as unknown as Ctx }; };
const rules = (more: Partial<Rules> = {}): Rules => ({ ...structuredClone(DEFAULT), next: [{ program: "codex" }], ...more });
const pretend = (cwd: string) => { const b = mkdtempSync(join(tmpdir(), "routes-first-")), f = join(b, "claude"); writeFileSync(f, `#!${process.execPath}\nsetInterval(()=>{},1e3)\n`); chmodSync(f, 0o755); return spawn(process.execPath, [f], { cwd, stdio: "ignore" }); };
const gone = { pid: 4194999, started: "", command: "claude" };

test("the first is closed, the files are copied, the next begins, the check is run, and the files can be put back", async () => {
  const d = project(), first = pretend(d); await nap(400); const h = recordLeft({ program: "claude-code", cwd: d, why: "limit", session: "s-1", proc: caller(first.pid!, "claude")! })!, { x, said } = ctx(["y"]);
  assert.equal(await goOn(h, rules({ check: "grep -q theirs a.txt" }), x, { yes: false }), 0, said.join("\n")); const w = work(h.id)!; assert.deepEqual(w.events.map((e) => e.what), ["ran_out", "asked", "yes", "closed", "copied", "started", "ended", "checked"]); assert.deepEqual(w.check, { command: "grep -q theirs a.txt", passed: true }); assert.deepEqual(w.since, { changed: 1, added: 1, gone: [] }); assert.equal(typeof times(w).to_start, "number"); assert.equal(times(w).to_work, undefined, "what wasn't seen isn't said"); assert.equal(processes()!.some((p) => p.pid === first.pid), false);
  const all = said.join("\n"); assert.match(all, /Claude Code is closed first.*two AIs/); assert.match(all, /claude --resume s-1/); assert.match(read("args"), /^Read \.routes\/handover\.md/); assert.equal(handover(h.id)!.state, "taken"); assert.ok(!JSON.stringify(w).includes("half"), "the record holds none of the work");
  const back = spawnSync(process.execPath, [src("cli.ts"), "work", "back", h.id, "--yes"], { encoding: "utf8", env: { ...process.env, ROUTES_ADDRESS: "off" } }); assert.equal(back.status, 1); assert.match(back.stderr, /takes a person/); assert.equal(readFileSync(join(d, "a.txt"), "utf8"), "half\ntheirs\n");
  const { showWork } = await import("../src/show.ts"), b = ctx(["y", "y"]); assert.equal(await showWork(["back", h.id], b.x), 0, b.said.join("\n")); assert.equal(readFileSync(join(d, "a.txt"), "utf8"), "half\n"); assert.ok(!existsSync(join(d, "b.txt"))); assert.equal(await showWork(["back", h.id], b.x), 0); assert.equal(readFileSync(join(d, "a.txt"), "utf8"), "half\ntheirs\n");
});
test("work can be moved before anything runs out: the same steps, and nothing is said to have run out", async () => {
  const here = process.cwd(), at = async (d: string, argv: string[], answers?: string[], more: object = {}) => { const c = ctx(answers); process.chdir(d); try { return { code: await move(argv, { ...c.x, ...more } as Ctx, !answers), said: c.said.join("\n") }; } finally { process.chdir(here); } };
  const d = project(), t = join(D, "talk.jsonl"); writeFileSync(t, `${JSON.stringify({ type: "user", message: { role: "user", content: "Add a second line to a.txt" } })}\n`);
  let r = await at(d, []); assert.equal(r.code, 1); assert.match(r.said, /No AI has told Routes of work in this folder/);
  const first = pretend(d); await nap(400); keepTalk({ program: "claude-code", cwd: d, session: "m-1", transcript: t, pid: first.pid! }); assert.equal(lastTalk(d)!.session, "m-1"); assert.equal(lastTalk(join(d, "deeper"))!.session, "m-1");
  const n = handovers().length; r = await at(d, ["--with", "codex"], undefined, { dry: true }); assert.match(r.said, /because the person wanted another AI to go on[\s\S]*Add a second line to a\.txt/); assert.equal(handovers().length, n, "a look writes nothing");
  // A no leaves the first at its work, and nothing waits.
  r = await at(d, ["--with", "codex"], ["n"]); assert.equal(r.code, 1); assert.match(r.said, /hands its work on[\s\S]*Left as it is\.$/); assert.ok(processes()!.some((p) => p.pid === first.pid)); assert.ok(!handovers().some((h) => h.why === "moved" && h.state === "waiting"));
  // A yes, straight after it, moves the same work.
  r = await at(d, ["--with", "codex"], ["y"]); assert.equal(r.code, 0, r.said); const h = handovers().find((y) => y.session === "m-1")!, w = work(h.id)!; assert.equal(h.state, "taken"); assert.equal(h.to, "codex"); assert.equal(processes()!.some((p) => p.pid === first.pid), false); assert.deepEqual(w.events.map((e) => e.what).slice(-6), ["asked", "yes", "closed", "copied", "started", "ended"]); assert.ok(!w.events.some((e) => e.what === "ran_out")); assert.match(readFileSync(join(d, ".routes/handover.md"), "utf8"), /^Claude Code was working in this folder and was stopped on /m); assert.match(r.said, /claude --resume m-1/);
  // Where the number it gave was a helper's that has gone, the program that is open in the folder is the one.
  const e = project(), again = pretend(e); await nap(400); keepTalk({ program: "claude-code", cwd: e, session: "m-2", pid: 4194997 }); r = await at(e, ["--with", "codex"]); assert.equal(r.code, 0, r.said); assert.equal(processes()!.some((p) => p.pid === again.pid), false); assert.ok(works().find((y) => y.folder === e)!.events.some((y) => y.what === "closed"));
});
test("what can't be shown is asked, and with nobody there it stops", async () => {
  const go = async (h: Left, a?: string[]) => { writeFileSync(join(D, "args"), ""); const c = ctx(a), code = await goOn(h, rules(), c.x, { yes: true }); return { code, said: c.said.join("\n"), ran: read("args") !== "", w: work(h.id)! }; }, rec = (d: string, proc?: Left["proc"], program = "claude-code") => recordLeft({ program, cwd: d, why: "limit", session: `s${Math.random()}`.replace(".", ""), ...(proc ? { proc } : {}) })!;
  // Not known whether the first has stopped.
  let r = await go(rec(project())); assert.equal(r.ran, false); assert.match(r.said, /can't be seen from here.*nothing went on/s); assert.equal(r.w.events.at(-1)!.what, "refused"); r = await go(rec(project()), ["n"]); assert.equal(r.ran, false); r = await go(rec(project()), ["y"]); assert.equal(r.ran, true); assert.ok(r.w.events.some((e) => e.what === "said_stopped"));
  // It is known to have gone.
  r = await go(rec(project(), gone)); assert.equal(r.ran, true); assert.ok(r.w.events.some((e) => e.what === "found_stopped"));
  // Another AI has the folder open.
  const d = project(), other = pretend(d); await nap(400); r = await go(rec(d, gone)); assert.equal(r.ran, false); assert.match(r.said, /Claude Code is open in this folder too/); other.kill("SIGKILL");
  // Another holds it.
  const e = project(), l = hold(e, "opencode", "z"); r = await go(rec(e, gone), ["y", "y"]); assert.equal(r.ran, false); assert.match(r.said, /OpenCode is at work in .* already/); (l as any).free();
  // No copy could be made.
  const f = project(); writeFileSync(join(f, ".git/index"), "nonsense"); r = await go(rec(f, gone)); assert.equal(r.ran, false); assert.match(r.said, /couldn't be copied first/); r = await go(rec(f, gone), ["y"]); assert.equal(r.ran, true); assert.ok(r.w.events.some((y) => y.what === "not_copied"));
  // One that serves others too is never closed. One with a window of its own is, whichever it is.
  const o = project(), p = spawn(process.execPath, ["-e", "setInterval(()=>{},1e3)"], { cwd: o, stdio: "ignore" }); await nap(300); const row = processes()!.find((y) => y.pid === p.pid)!; r = await go(rec(o, { pid: row.pid, started: row.started, command: "opencode" }, "opencode")); assert.equal(r.ran, true, r.said); assert.ok(r.w.events.some((e) => e.what === "closed")); assert.ok(!processes()!.some((y) => y.pid === p.pid)); p.kill("SIGKILL");
});
test("none is preferred: rules first, then the owner's own results, and until there is enough to go by the person picks", async () => {
  const h = { id: "a", at: "", program: "claude-code", cwd: D, why: "limit", state: "waiting" } as Left, s = memoryLedger().read(), c = (r: Rules) => choice(R, h, r, mine, s); let x = c(rules({ next: [] }));
  assert.deepEqual(x.pick.map((o) => o.program), ["codex", "opencode"], "by name, and the order means nothing"); assert.equal(x.first, undefined); assert.match(x.why, /so you pick/); assert.equal(c(rules({ next: [{ program: "opencode" }, { program: "codex" }] })).first!.program, "opencode"); assert.match(c(rules()).why, /first in your rules/);
  const tried = (to: string, passed: boolean, n: number, more = {}) => { for (let i = 0; i < n; i++) note(`t${to}${passed}${i}${Object.keys(more).length}`, (w) => { w.to = to; w.check = { command: "c", passed }; w.events.push({ at: new Date().toISOString(), what: "ran_out" }); }, { id: `t${to}${passed}${i}${Object.keys(more).length}`, folder: D, from: "claude-code", alone: false, ...more }); };
  tried("codex", true, 2); tried("opencode", true, 3); tried("codex", false, 5, { rehearsal: true }); const had = results(); assert.equal(had.codex!.of, 3, "with the one above; rehearsals don't count"); tried("codex", false, 3); x = c(rules({ next: [] })); assert.equal(x.first!.program, "opencode"); assert.match(x.why, /your own results: OpenCode passed your check 3 times of 3, Codex/);
  const p = ctx(["2"]), d = project(), k = recordLeft({ program: "claude-code", cwd: d, why: "limit", proc: gone })!; process.env.ROUTES_HOME = join(D, "home2/.routes"); mkdirSync(process.env.ROUTES_HOME, { recursive: true }); assert.equal((await goOn(k, rules({ next: [] }), p.x, { yes: true })), 0, p.said.join("\n")); assert.match(p.said.join("\n"), /1 {2}Codex\n {2}2 {2}OpenCode/); process.env.ROUTES_HOME = join(D, "home/.routes");
});
const MINE: Plug = { routes_plug: "0.1", id: "my-tool", name: "My Tool", command: "mytool", start: { open: ["mytool", ["--model", "{model}"], "{task}"] }, stop: "person", tells: ["ran_out", "left"], draws_on: "openai-chatgpt" };
test("the plug: the same form and the same tests for every tool, ours too", async () => {
  for (const p of OURS) assert.deepEqual(wrong(p), [], p.id); assert.deepEqual(wrong(MINE), []); const bad = (f: (p: any) => void) => { const p = structuredClone(MINE) as any; f(p); return wrong(p).length > 0; };
  for (const f of [(p: any) => { p.command = "../x"; }, (p: any) => { p.start.open = ["sh", "-c", "{task}"]; }, (p: any) => { p.start.open = ["mytool"]; }, (p: any) => { p.start.open = ["mytool", "{task}", "{secret}"]; }, (p: any) => { p.start.open.push("--m={model}"); }, (p: any) => { p.id = "Bad Id"; }, (p: any) => { p.run = "x"; }, (p: any) => { p.left = ["curl", "x"]; }, (p: any) => { p.name = "x\u001b[2J"; }, (p: any) => { p.not_passed_on = ["a b"]; }]) assert.ok(bad(f), f.toString());
  assert.deepEqual(fill(MINE.start.open, { task: 'a "b" $(c)' }), ["mytool", 'a "b" $(c)']); assert.deepEqual(fill(MINE.start.open, { task: "t", model: "m" }), ["mytool", "--model", "m", "t"]);
  const F = "```", said = (s: string) => parse(`${F}routes\n${s}\n${F}`); assert.match(said("go on with: my-tool with x").faults[0]!, /isn't a program/); addPlug(MINE); assert.deepEqual(said("go on with: My Tool, codex").rules!.next, [{ program: "my-tool" }, { program: "codex" }]); assert.throws(() => addPlug({ ...MINE, id: "codex2", command: "codex", start: { open: ["codex", "{task}"] } })); assert.equal(dropPlug("codex"), false);
  // Named by its owner, it is started the same way, and nothing is made up about who pays.
  const d = project(), h = recordLeft({ program: "claude-code", cwd: d, why: "limit", proc: gone })!, c = ctx(["y"]); assert.equal(await goOn(h, rules({ next: [{ program: "my-tool" }] }), c.x, { yes: false }), 0, c.said.join("\n")); assert.match(read("mine"), /^Read \.routes\/handover\.md/); assert.match(c.said.join("\n"), /added by you.*who pays/);
  const tell = (o: object) => spawnSync(process.execPath, [src("cli.ts"), "plug", "tell", "my-tool"], { input: JSON.stringify(o), encoding: "utf8", env: { ...process.env, ROUTES_ADDRESS: "off" } }).status, e = project(), n = () => readdirSync(join(process.env.ROUTES_HOME!, "handovers")).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(process.env.ROUTES_HOME!, "handovers", f), "utf8")) as Left);
  assert.equal(tell({ event: "ran_out", folder: e, session: "q1", until: "2030-01-01T10:00:00Z", pid: 4194998, words: "my secret work" }), 0); const got = n().find((y) => y.cwd === e)!; assert.equal(got.program, "my-tool"); assert.equal(got.until, "2030-01-01T10:00:00.000Z"); assert.equal(got.proc!.pid, 4194998); assert.ok(!JSON.stringify(got).includes("secret")); assert.equal(tell({ event: "left", left: 0.25, window: "week" }), 0); assert.equal(JSON.parse(read("home/.routes/state.json")).left["openai-chatgpt"].meters[0].used, 0.75); assert.notEqual(tell({ event: "left", left: 9 }), 0); assert.notEqual(tell({ event: "anything" }), 0);
  assert.equal(spawnSync(process.execPath, [src("cli.ts"), "plug", "tell", "nobody"], { input: "{}", env: process.env }).status, 1); const f = join(D, "t.json"); writeFileSync(f, JSON.stringify({ ...MINE, id: "sly", command: "sly", start: { open: ["sly", "{task}"] } })); const a = spawnSync(process.execPath, [src("cli.ts"), "plug", "add", f, "--yes"], { encoding: "utf8", env: process.env }); assert.equal(a.status, 1); assert.match(a.stderr, /sly \{task\}[\s\S]*takes a person at a terminal/); assert.ok(!plugs().some((p) => p.id === "sly")); assert.ok(dropPlug("my-tool"));
});
delete process.env.NODE_TEST_CONTEXT; // or a check run from inside this test would report to it, and end well whatever it found
test("a rehearsal goes through the same steps, and says what it didn't see", async () => {
  rmSync(join(process.env.ROUTES_HOME!, "state.json"), { force: true });
  const { rehearse, doctor } = await import("../src/show.ts"), c = ctx([]); put("codex", `#!/bin/sh\nprintf '{"hook_event_name":"PostToolUse","session_id":"c1","cwd":"%s"}' "$PWD" | "${process.execPath}" "${src("heard.ts")}" codex\nmkdir -p x; echo 'export const withDelivery = (i) => total(i) < 5000 ? total(i) + 399 : total(i);' >> price.mjs\n`);
  assert.equal(await rehearse(["--with", "codex"], c.x, true), 0, c.said.join("\n")); assert.match(c.said.join("\n"), /● Codex was seen at work[\s\S]*It works here, from Claude Code to Codex/); put("codex", "#!/bin/sh\nexit 0\n"); const e = ctx([]); assert.equal(await rehearse(["--with", "codex"], e.x, true), 1); assert.match(e.said.join("\n"), /✕ Codex was seen at work[\s\S]*✕ The job was finished/); assert.equal(await rehearse([], ctx(undefined).x, false), 1, "nobody there, no yes");
  const f = ctx([]); doctor(f.x, { home: join(D, "home"), path: process.env.PATH!, run: [] }, "9.9.9"); assert.match(f.said.join("\n"), /Routes 9\.9\.9[\s\S]*It has been rehearsed: Codex/); const g = ctx([]); g.x.mine = { ...g.x.mine, found: g.x.mine.found!.filter((y) => y.by !== "Codex") }; doctor(g.x, { home: join(D, "home"), path: process.env.PATH!, run: [] }, "9.9.9"); assert.match(g.said.join("\n"), /○ Codex didn't say it is signed in: so work can't go on there/); assert.doesNotMatch(f.said.join("\n"), /Codex didn't say/); assert.equal(listening({ home: join(D, "home"), path: "", run: [] }, "codex"), false);
});
test("two jobs in one folder: the second waits its turn", () => {
  const d = project(), l = hold(d, "codex", "w"); assert.ok("free" in l); const r = spawnSync(process.execPath, [src("cli.ts"), "do", "Sum up", "--models", "local/x", "--for", "me"], { cwd: d, encoding: "utf8", env: { ...process.env, ROUTES_ADDRESS: "off", ROUTES_SEED: process.env.ROUTES_SEED } }); assert.equal(r.status, 75, r.stderr); assert.match(r.stderr, /Codex is at work in/); (l as any).free();
});
test("Codex and OpenCode are started with a server of their own where they have one, so that leaving them is stopping them", async () => {
  const b = mkdtempSync(join(tmpdir(), "routes-own-")), old = mkdtempSync(join(tmpdir(), "routes-old-")), at = (d: string, n: string, help: string) => { writeFileSync(join(d, n), `#!/bin/sh\n[ "$1" = --help ] && echo "${help}"\nexit 0\n`); chmodSync(join(d, n), 0o755); };
  at(b, "codex", "      --no-daemon  Run without the shared background server"); at(b, "opencode", "  --standalone  Run with a private server"); at(old, "codex", "Usage: codex"); at(old, "opencode", "Usage: opencode"); const P = `${b}:/usr/bin:/bin`, O = `${old}:/usr/bin:/bin`;
  assert.deepEqual(ownServer("codex", ["codex", "--model", "m", "do it"], P), ["codex", "--no-daemon", "--model", "m", "do it"]); assert.deepEqual(ownServer("opencode", ["opencode", "run", "x"], P), ["opencode", "run", "--standalone", "x"]); assert.deepEqual(ownServer("opencode", ["opencode", "--prompt", "x"], P), ["opencode", "--standalone", "--prompt", "x"]);
  assert.deepEqual(ownServer("codex", ["codex", "x"], O), ["codex", "x"], "an older one isn't given a word it doesn't know"); assert.deepEqual(ownServer("claude-code", ["claude", "x"], P), ["claude", "x"]);
});
test("where the first works in the background and its server doesn't answer, only its owner can say that it has stopped. With nobody there, nothing goes on", async () => {
  const b = mkdtempSync(join(tmpdir(), "routes-bin-")), f = join(b, "codex"); writeFileSync(f, "setInterval(()=>{},1e3)\n"); const serves = spawn(process.execPath, [f, "app-server", "--listen", "unix://", "--managed-daemon"], { stdio: "ignore" }); await nap(400); try {
  const d = project(), left = () => recordLeft({ program: "codex", cwd: d, why: "limit", proc: { pid: 999_999, started: "x", command: "codex", shared: true } })!, to = rules({ next: [{ program: "claude-code" }] }); put("claude", "#!/bin/sh\nexit 0\n");
  const no = ctx(["n"]); let h = left(); assert.equal(await goOn(h, to, no.x, { yes: true }), 1); assert.match(no.said.join("\n"), /keeps its work in the background[\s\S]*codex agents[\s\S]*Has it stopped working in this folder\?/); assert.ok(!work(h.id)!.events.some((e) => e.what === "started"));
  const nobody = ctx(undefined); assert.equal(await goOn(h, to, nobody.x, { yes: true }), 1); assert.match(nobody.said.join("\n"), /nothing went on/);
  const yes = ctx(["y"]); assert.equal(await goOn(h, to, yes.x, { yes: true }), 0, yes.said.join("\n")); assert.ok(work(h.id)!.events.some((e) => e.what === "said_stopped")); assert.ok(!work(h.id)!.events.some((e) => e.what === "closed"));
  } finally { serves.kill("SIGKILL"); } await nap(100); const none = ctx(undefined), h2 = recordLeft({ program: "codex", cwd: project(), why: "limit", proc: { pid: 999_999, started: "x", command: "codex", shared: true } })!; assert.equal(await goOn(h2, rules({ next: [{ program: "claude-code" }] }), none.x, { yes: true }), 0, none.said.join("\n")); assert.ok(work(h2.id)!.events.some((e) => e.what === "found_stopped"), "with no server running, nothing of it can be at work");
});
test("which program was at work in a folder is known for a few minutes, above it and below it, and then forgotten", () => {
  const d = project(), sub = join(d, "sub"); mkdirSync(sub); const t = Date.now(); atWork(sub, "codex", t); assert.deepEqual(lately(d, t + 1000), ["codex"]); assert.deepEqual(lately(project(), t + 1000), []); assert.deepEqual(lately(d, t + 6 * 6e4), []);
});
test("whether Codex trusts the listener is read from its settings, in either way of writing them, and how many of the three is told", () => {
  const h = mkdtempSync(join(tmpdir(), "routes-trust-")), p = { home: h, path: "", run: [] } as any, E = ["post_model_request", "user_prompt_submit", "post_tool_use"], say = (t: string) => writeFileSync(join(h, ".codex/config.toml"), t); mkdirSync(join(h, ".codex")); assert.equal(trusted(p), 0);
  say(E.map((e) => `[hooks.state."/Users/a/.codex/hooks.json:${e}:0:0"]\ntrusted_hash = "sha256:x"\n`).join("\n")); assert.equal(trusted(p), 3); say(`[hooks.state]\n${E.map((e) => `"/Users/a/.codex/hooks.json:${e}:0:0" = { trusted_hash = "sha256:x" }`).join("\n")}\n`); assert.equal(trusted(p), 3);
  say(E.slice(1).map((e) => `[hooks.state."/Users/a/.codex/hooks.json:${e}:0:0"]\ntrusted_hash = "sha256:x"\n`).join("\n")); assert.equal(trusted(p), 2); say(E.map((e) => `[hooks.state."/Users/a/.codex/hooks.json:${e}:0:0"]\nenabled = true\n`).join("\n") + '[other]\ntrusted_hash = "y"\n'); assert.equal(trusted(p), 0);
});
test("the time to the start is counted from the last thing its owner was asked, and its own open window isn't asked about after a yes", async () => {
  const t = (n: number) => new Date(Date.UTC(2026, 11, 31, 11, 17, n)).toISOString(), w = { events: [{ at: t(0), what: "yes" }, { at: t(50), what: "said_stopped" }, { at: t(52), what: "started" }] } as any; assert.equal(times(w).to_start, 2);
  const d = project(), other = pretend(d); await nap(400); const h = recordLeft({ program: "claude-code", cwd: d, why: "limit", proc: { pid: 999_999, started: "x", command: "claude", shared: true } })!; put("codex", "#!/bin/sh\nexit 0\n"); const c = ctx(["y"]);
  assert.equal(await goOn(h, rules({ next: [{ program: "codex" }] }), c.x, { yes: true }), 0, c.said.join("\n")); assert.ok(!/is open in this folder too/.test(c.said.join("\n"))); other.kill();
});
