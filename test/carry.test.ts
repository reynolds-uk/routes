// Carrying a job on: what an error means, where a job may go, when it stops, what is learnt, and what is never done.
import "./held/use.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { carry, ladder, Trouble, type Job, type Way } from "../src/carry.ts";
import { Routes, type Registry } from "../src/index.ts";
import { fileLedger, memoryLedger } from "../src/ledger.ts";
import { codexLeft, MONEY } from "../src/programs.ts";
import { jobRows, leftRows, once, wrongWith } from "../src/run.ts";
import { left, meters, signal, when } from "../src/signals.ts";

const registry: Registry = JSON.parse(readFileSync(new URL("./held/v2/registry.json", import.meta.url), "utf8")), T = Date.parse("2026-12-30T12:00:00Z"), R = new Routes(registry, new Date(T));
const codes = [...Object.keys(registry.needs), ...registry.plans.flatMap((p) => p.routes.flatMap((r) => (r.spending.prevent ?? []).map((s) => s.code)))];
const job = (more: Partial<Job> = {}): Job => ({ id: "j", models: ["glm-5.4"], unattended: false, business: false, programs: ["opencode"], mine: ["opencode-go-plus", "vercel-token-pass-plus"], have: codes, prefer: ["opencode-go"], ...more });
const at = (min: number) => new Date(T + min * 6e4).toISOString(), now = () => T, sleep = async () => {}, limit = (until?: string) => new Trouble({ kind: "limit", say: "x", ...(until ? { until } : {}) });

test("an error is read for what it is, whoever wrote it", () => {
  const is = (e: unknown) => signal(e, T).kind;
  assert.equal(is({ status: 429, body: { error: { type: "rate_limit_error" } } }), "busy"); assert.equal(is({ status: 429, headers: { "retry-after": "7200" } }), "limit"); assert.equal(is({ status: 529, body: { error: { type: "overloaded_error" } } }), "busy"); assert.equal(is({ status: 401 }), "sign_in"); assert.equal(is({ status: 402 }), "pay"); assert.equal(is({ status: 400, body: "max_tokens is wrong" }), "bad_request"); assert.equal(is({ status: 503 }), "busy");
  for (const s of ["You've hit your session limit · resets 3:45pm", "You've hit your weekly limit · resets Mon 12:00am", "You've hit your usage limit. Upgrade to Plus to continue using Codex, or try again at Jan 4th, 2027 3:36 PM.", "You’ve hit your usage limit. Try again in 1 day 23 hours 37 minutes."]) { const x = signal({ message: s }, T); assert.equal(x.kind, "limit", s); assert.ok(x.until && Date.parse(x.until) > T, s); }
  assert.equal(is({ message: "Credit balance is too low" }), "pay"); assert.equal(is({ message: "Not logged in · Please run /login" }), "sign_in"); assert.equal(is({ message: "Model claude-9 not found" }), "no_model"); assert.equal(is({ message: "Something odd" }), "failed"); assert.equal(signal({ message: "You've hit your Opus limit · resets 3:45pm" }, T).model_only, true);
  assert.equal(signal({ code: "rate_limit", usage_limit: { resets_at: T / 1000 + 3600 } }, T).until, at(60)); assert.equal(is(new Error("fetch failed")), "busy"); assert.equal(signal({ status: 429, headers: new Headers({ "retry-after-ms": "1500" }) }, T).until, new Date(T + 1500).toISOString()); for (const odd of [null, undefined, 5, [], {}, { status: "x" }]) assert.equal(typeof signal(odd, T).say, "string");
});
test("times are read as programs write them", () => {
  const d = new Date(T), local = (h: number, m: number, add = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + add, h, m).getTime();
  assert.equal(when("resets 11:45pm", T), local(23, 45)); assert.equal(when("resets 1:05am", T), local(1, 5, 1)); assert.equal(when("try again at Mar 20th, 2027 3:36 PM", T), new Date(2027, 2, 20, 15, 36).getTime()); assert.equal(when("resets Mon 12:00am", T), new Date(2027, 0, 4).getTime()); assert.equal(when("after Jan 2, 00:08", T), new Date(2027, 0, 2, 0, 8).getTime());
  assert.equal(when("try again after 60.6 seconds", T), T + 60600); assert.equal(when("in 1 day 2 hours", T), T + 26 * 36e5); assert.equal(when("2026-12-31T00:00:00Z", T), Date.parse("2026-12-31")); assert.equal(when("soon", T), undefined);
});
test("what is left is read from each company's own shape, and nothing is guessed", () => {
  assert.deepEqual(meters({ rate_limits: { five_hour: { used_percentage: 23.5, resets_at: T / 1000 + 60 }, seven_day: { used_percentage: 41 } } }, T), [{ window: "5 hours", used: 0.235, resets: at(1) }, { window: "week", used: 0.41 }]);
  assert.deepEqual(meters({ rateLimits: { primary: { usedPercent: 25, windowDurationMins: 300, resetsAt: T / 1000 + 60 }, secondary: null } }, T), [{ window: "5 hours", used: 0.25, resets: at(1) }]);
  const go = meters({ usage: { rolling: { status: "ok", percent: 1, resetsAt: at(5) }, weekly: { status: "rate-limited", percent: 100, resetsAt: at(90) } } }, T); assert.equal(go[0]!.used, 0.01); assert.deepEqual(left(go, T), { window: "week", left: 0, resets: at(90) }); assert.equal(left(go, T + 100 * 6e4)!.left, 1);
  assert.equal(meters({ headers: { "x-ratelimit-limit-tokens": "1000", "x-ratelimit-remaining-tokens": "250", "x-ratelimit-reset-tokens": "1m30s" } }, T)[0]!.used, 0.75); for (const odd of [null, 5, {}, { usage: 3 }, { rate_limits: { five_hour: { used_percentage: "a lot" } } }]) assert.deepEqual(meters(odd, T), []);
});
test("a plan runs out: the same model goes on elsewhere, the next one is told, and the plan is left alone until it opens", async () => {
  const l = memoryLedger(), went: string[] = [], notes: (string | undefined)[] = [], go = (w: Way, h: { note?: string }) => { went.push(w.plan); notes.push(h.note); if (w.plan === "opencode-go") throw limit(at(90)); return Promise.resolve("an answer of theirs"); };
  const x = await carry(R, job(), async (w, h) => go(w, h), { ledger: l, now, sleep }); assert.equal(x.ok, true); assert.deepEqual(went, ["opencode-go", "vercel-token-pass"]); assert.equal(notes[0], undefined); assert.match(notes[1]!, /already done/); assert.deepEqual(x.steps.map((s) => s.went), ["limit", "passed"]);
  await carry(R, job(), async (w, h) => go(w, h), { ledger: l, now, sleep }); assert.equal(went[2], "vercel-token-pass"); assert.equal(ladder(R, job(), l, T + 91 * 6e4)[0]!.ways[0]!.plan, "opencode-go");
  const s = l.read().seen; assert.equal(s["opencode-go/opencode"]!.limits, 1); assert.ok(!JSON.stringify(l.read()).includes("theirs"));
});
test("no plan the owner didn't name, no refused way, no spending, and silence is not a yes", async () => {
  const seen = new Set<string>(), all = async (j: Job) => { for (const g of ladder(R, j, memoryLedger(), T)) for (const w of g.ways) seen.add(w.route); return carry(R, j, async () => { throw limit(); }, { now, sleep }); };
  await all(job({ mine: ["opencode-go-plus"] })); assert.deepEqual([...seen], ["opencode-go/opencode", "opencode-go/key"].filter((x) => seen.has(x))); assert.ok(![...seen].some((x) => x.startsWith("vercel")));
  const night = ladder(R, job({ unattended: true, mine: ["opencode-go-plus"] }), memoryLedger(), T)[0]!; assert.equal(night.ways.length, 0); assert.match(night.shut[0]!.settle!, /^accept:opencode-go\//);
  const said = ladder(R, job({ unattended: true, mine: ["opencode-go-plus"], accept: ["opencode-go/opencode"] }), memoryLedger(), T)[0]!; assert.deepEqual(said.ways.map((w) => w.route), ["opencode-go/opencode"]); assert.ok(said.ways[0]!.accepted!.length);
  const ways = (j: Partial<Job>) => ladder(R, job({ mine: registry.plans.map((p) => p.tiers[0]!.id), accept: R.all().map((x) => x.route.id), programs: ["custom", "claude-code", "codex", "opencode"], unattended: true, business: true, ...j }), memoryLedger(), T).flatMap((g) => g.ways);
  for (const w of ways({})) { const a = R.one(w.route, { model: w.model, application: w.program, unattended: true, business: true, noExtraSpend: true, have: codes, mine: [{ tier: registry.plans.find((p) => p.id === w.plan)!.tiers[0]!.id }] })!; assert.equal(a.no.length, 0, w.route); assert.ok(a.may_spend_more === "no", `${w.route} may spend`); }
  assert.ok(!ways({}).some((w) => w.route === "vercel-token-pass/ordinary-key")); assert.ok(ways({ noExtraSpend: false }).some((w) => w.route === "vercel-token-pass/ordinary-key"));
  const nothing = await carry(R, job({ mine: [] }), async () => "x", { now, sleep }); assert.equal(nothing.why, "nothing_allowed"); assert.equal(nothing.steps.length, 0);
});
test("the small model first, the next one up only when the check fails, and the owner's words go with it", async () => {
  const j = job({ models: ["glm-5.3-flash", "glm-5.4"] }), l = memoryLedger(), tried: string[] = []; let note = "";
  const go = () => carry(R, j, async (w, h) => { tried.push(w.model); note = h.note ?? ""; return w.model; }, { ledger: l, now, sleep, check: (v) => v.endsWith("flash") ? "2 tests failed" : true });
  const x = await go(); assert.equal(x.ok, true); assert.deepEqual(tried, ["zhipuai/glm-5.3-flash", "zhipuai/glm-5.4"]); assert.match(note, /2 tests failed/);
  await go(); await go(); tried.length = 0; await go(); assert.deepEqual(tried, ["zhipuai/glm-5.4"], "after three misses it begins further up"); for (let i = 0; i < 12; i++) await go(); assert.ok(tried.includes("zhipuai/glm-5.3-flash"), "and the small one gets another go in time"); assert.ok(tried.filter((m) => m.endsWith("flash")).length <= 2);
  const bad = await carry(R, j, async (w) => w.model, { ledger: memoryLedger(), now, sleep, check: () => "no" }); assert.equal(bad.why, "not_good_enough"); assert.equal(bad.ok, false); assert.ok(bad.value);
});
test("a mistake in the request stops the job; a rush gets one more try; all shut says when, or waits", async () => {
  let n = 0; const wrong = await carry(R, job(), async () => { n++; throw { status: 400, body: "bad" }; }, { now, sleep }); assert.equal(n, 1); assert.equal(wrong.why, "stopped");
  const went: string[] = []; const rush = await carry(R, job(), async (w) => { went.push(w.plan); if (w.plan === "opencode-go") throw { status: 529 }; return 1; }, { now, sleep }); assert.equal(rush.ok, true); assert.deepEqual(went, ["opencode-go", "opencode-go", "vercel-token-pass"]);
  const shut = await carry(R, job(), async (w) => { throw limit(at(w.plan === "opencode-go" ? 120 : 30)); }, { now, sleep }); assert.equal(shut.why, "no_way_open"); assert.equal(shut.again, at(30));
  let t = T, waited = 0; const later = await carry(R, job({ wait: 60 }), async () => { if (t === T) throw limit(at(20)); return "done"; }, { now: () => t, sleep: async (ms) => { waited += ms; t += ms; } }); assert.equal(later.ok, true); assert.ok(waited >= 20 * 6e4 && waited < 21 * 6e4 + 2000);
  let k = 0; const mad = await carry(R, job({ wait: 1e6 }), async () => { k++; throw limit(); }, { now: () => t, sleep: async (ms) => { t += ms; } }); assert.equal(mad.ok, false); assert.ok(k <= 24, "it can't go round for ever");
  const model = await carry(R, job({ models: ["glm-5.4", "glm-5.3"] }), async (w) => { if (w.model.endsWith("5.4")) throw { message: "model not found" }; return w.model; }, { now, sleep }); assert.equal(model.value, "zhipuai/glm-5.3");
});
test("a plan nearly used up is left for its owner, and what is left decides between two", () => {
  const l = memoryLedger(); l.change((s) => { s.left["opencode-go"] = { at: at(0), meters: [{ window: "week", used: 0.85, resets: at(600) }] }; }); assert.equal(ladder(R, job({ keep: 0.2 }), l, T)[0]!.ways[0]!.plan, "vercel-token-pass"); assert.equal(ladder(R, job(), l, T)[0]!.ways[0]!.plan, "opencode-go"); assert.equal(ladder(R, { ...job(), prefer: [] }, l, T)[0]!.ways[0]!.plan, "vercel-token-pass");
  const rows = leftRows(R, { tiers: ["opencode-go-plus", "x-super"], met: [] }, l.read(), T); assert.equal(rows[0]!.left, 0.15); assert.ok(rows[1]!.how);
});
test("the file keeps every change when many write at once, and a broken one is begun again", async () => {
  const f = join(mkdtempSync(join(tmpdir(), "routes-state-")), "state.json"), code = `import { fileLedger } from ${JSON.stringify(new URL("../src/ledger.ts", import.meta.url).href)}; const l = fileLedger(${JSON.stringify(f)}); for (let i = 0; i < 20; i++) l.change((s) => { const x = s.seen.a ??= { answered: 0, limits: 0, troubles: 0, first: "", last: "" }; x.answered++; });`;
  const { spawn } = await import("node:child_process"); await Promise.all([1, 2, 3, 4].map(() => new Promise((d) => spawn(process.execPath, ["--input-type=module", "-e", code], { stdio: "inherit" }).on("close", d)))); assert.equal(fileLedger(f).read().seen.a!.answered, 80); writeFileSync(f, "{broken"); assert.deepEqual(fileLedger(f).read().seen, {});
});

// The real command, with stand-ins for the three programs that print what the real ones are documented to print.
const box = () => { const d = mkdtempSync(join(tmpdir(), "routes-run-")), bin = join(d, "bin"), home = join(d, "home"); mkdirSync(bin); mkdirSync(home); const put = (n: string, b: string) => { writeFileSync(join(bin, n), `#!/bin/sh\n${b}\n`); chmodSync(join(bin, n), 0o755); };
  const claude = (b: string) => put("claude", `if [ "$1" = auth ]; then echo '{"loggedIn":true,"subscriptionType":"ultra"}'; exit 0; fi\nif [ "$2" = /usage ]; then exit 1; fi\ncat > "${d}/claude.in"; env > "${d}/claude.env"; echo "$@" > "${d}/claude.args"\n${b}`), opencode = (b: string) => put("opencode", `if [ "$1" = auth ]; then echo '●  OpenCode Go api'; exit 0; fi\necho "$@" > "${d}/opencode.args"\n${b}`);
  const jobs = (j: object) => writeFileSync(join(d, "routes.json"), JSON.stringify({ jobs: [{ id: "t", models: ["glm-5.4", "claude-opus-5-6"], unattended: false, business: false, conditions_met: codes, ...j }] }));
  const run = (args: string[], input = "Do it", env: object = {}) => spawnSync(process.execPath, [fileURLToPath(new URL("../src/cli.ts", import.meta.url)), ...args], { cwd: d, input, encoding: "utf8", timeout: 40_000, env: { PATH: `${bin}:/usr/bin:/bin`, HOME: home, ROUTES_HOME: join(home, ".routes"), ROUTES_ADDRESS: "off", ROUTES_SEED: process.env.ROUTES_SEED, ANTHROPIC_API_KEY: "sk-would-be-billed", ...env } }); return { d, put, claude, opencode, jobs, run, read: (f: string) => existsSync(join(d, f)) ? readFileSync(join(d, f), "utf8") : "" }; };
const GOOD = `echo '{"type":"system","subtype":"init"}'; echo '{"type":"result","subtype":"success","is_error":false,"result":"Written by Claude"}'`;
test("routes run: OpenCode is out, Claude goes on with the same task, the key that would be billed is not passed on", () => {
  const b = box(); b.jobs({}); b.opencode(`echo '{"type":"error","error":{"name":"APIError","data":{"message":"Weekly usage limit reached","statusCode":429,"responseHeaders":{"retry-after":"7200"}}}}'; exit 1`); b.claude(GOOD);
  const x = b.run(["run", "t"]); assert.equal(x.status, 0, x.stderr); assert.equal(x.stdout, "Written by Claude\n"); assert.match(x.stderr, /glm-5\.4 on OpenCode Go\. The allowance is used up, until/); assert.match(b.read("opencode.args"), /^run --format json --model opencode-go\/glm-5\.4 .*Do it/); assert.match(b.read("claude.args"), /-p --model claude-opus-5-6 --output-format stream-json/); assert.ok(b.read("claude.in").endsWith("Do it")); assert.ok(!b.read("claude.env").includes("sk-would-be-billed")); assert.ok(MONEY["claude-code"]!.includes("ANTHROPIC_API_KEY"));
  const again = b.run(["run", "t", "--dry"]); assert.match(again.stdout, /OpenCode Go: Its allowance is used up\. Opens/); assert.match(b.run(["left"]).stdout, /OpenCode Go .*used up, opens/); assert.ok(!readFileSync(join(b.d, "home/.routes/state.json"), "utf8").includes("Do it")); const p = JSON.parse(b.run(["proof", "--json"]).stdout); assert.deepEqual(p.ways.map((w: any) => [w.route, w.answered, w.limits]).sort(), [["anthropic-claude/claude-code", 1, 0], ["opencode-go/opencode", 0, 1]]); assert.match(b.run(["proof", "--share"]).stdout, /nothing goes until you press Submit/);
  assert.match(JSON.parse(b.run(["whats_left"]).stdout).answer, /OpenCode Go is shut until/); assert.match(JSON.parse(b.run(["can_i_use", "model=glm-5.4"]).stdout).answer, /Shut for now: OpenCode Go/);
});
test("routes run: Claude at its limit is left at once, even while it would wait for hours; all shut ends with 75", () => {
  const b = box(); b.jobs({ models: ["claude-opus-5-6"] }); b.claude(`echo '{"type":"system","subtype":"api_retry","error":"rate_limit","error_status":429,"usage_limit":{"resets_at":${Math.floor(Date.now() / 1000) + 9000}}}'; sleep 30`); const t = Date.now(), x = b.run(["run"]); assert.equal(x.status, 75, x.stderr); assert.ok(Date.now() - t < 15_000); assert.match(x.stderr, /The first opens at/);
  b.claude(`echo '{"type":"result","subtype":"success","is_error":true,"api_error_status":429,"result":"You have hit your session limit · resets 3:45pm"}'; exit 1`); const c = box(); c.jobs({ models: ["claude-opus-5-6"] }); c.claude(`echo '{"type":"result","subtype":"success","is_error":true,"api_error_status":429,"result":"You'"'"'ve hit your session limit · resets 3:45pm"}'; exit 1`); assert.equal(c.run(["run"]).status, 75);
});
test("routes run: your check decides, a silent program is stopped, and an answer that talks about limits is only an answer", () => {
  const b = box(); b.jobs({ check: "test -f good" }); b.opencode(`echo '{"type":"text","part":{"text":"I raised the usage limit reached message"}}'`); b.claude(`touch good; ${GOOD}`); const x = b.run(["run"]); assert.equal(x.status, 0, x.stderr); assert.match(x.stderr, /OpenCode Go\. It didn't pass your check/); assert.match(x.stdout, /Written by Claude/);
  const c = box(); c.jobs({}); c.opencode(`echo '{"type":"text","part":{"text":"The usage limit was reached in your tests"}}'`); assert.equal(c.run(["run"]).stdout, "The usage limit was reached in your tests\n");
  const s = box(); s.jobs({ quiet_minutes: 0.01 }); s.opencode("sleep 30"); s.claude(GOOD); const t = Date.now(), y = s.run(["run"]); assert.equal(y.status, 0, y.stderr); assert.ok(Date.now() - t < 15_000); assert.match(y.stderr, /stopped saying anything/);
});
test("routes run: what is wrong in the file is told, and nothing is run", () => {
  const b = box(); b.opencode("echo ran >> ran"); assert.match(b.run(["run"]).stderr, /There is no routes\.json/); for (const [j, re] of [[{ no_extra_spnd: false }, /isn't something a job has/], [{ unattended: "no" }, /must be true or false/], [{ models: [] }, /needs "models"/], [{ models: ["glm-99"] }, /doesn't know "glm-99"/], [{ business: undefined }, /needs "business"/]] as const) { b.jobs(j); const x = b.run(["run"]); assert.equal(x.status, 1); assert.match(x.stderr, re); } assert.equal(b.read("ran"), "");
  b.jobs({}); assert.match(b.run(["run"], "").stderr, /Say what to do/); assert.equal(wrongWith({ id: "../x", models: ["a"] })?.includes("id"), true); assert.equal(b.run(["check"]).status, 0); b.jobs({ models: ["glm-5.4"], conditions_met: [] }); assert.equal(b.run(["check"]).status, 1);
});
test("routes run: a program that is signed out is left, and tried again once its owner says so", () => {
  const b = box(); b.jobs({ models: ["claude-opus-5-6", "glm-5.4"] }); b.claude(`echo '{"type":"result","is_error":true,"result":"Not logged in · Please run /login"}'; exit 1`); b.opencode(`echo '{"type":"text","part":{"text":"other"}}'`); assert.equal(b.run(["run"]).stdout, "other\n"); assert.match(b.run(["run", "--dry"]).stdout, /sign in again\. Put that right, then add --again/);
  b.claude(GOOD); assert.equal(b.run(["run"]).stdout, "other\n"); assert.equal(b.run(["run", "--again"]).stdout, "Written by Claude\n");
});
test("a failure nobody can name: another program gets one go, its own words are shown, and then it stops", async () => {
  const two = job({ models: ["claude-opus-5-6", "glm-5.4"], programs: ["claude-code", "opencode"], mine: ["anthropic-claude-ultra", "opencode-go-plus"] });
  let n = 0; const both = await carry(R, two, async () => { n++; throw new Error("Something odd"); }, { now, sleep }); assert.equal(n, 2); assert.equal(both.why, "stopped"); assert.equal(both.steps[0]!.words, "Something odd");
  let k = 0; const one = await carry(R, job({ mine: ["opencode-go-plus"] }), async () => { k++; throw new Error("odd"); }, { now, sleep }); assert.equal(k, 1); assert.equal(one.why, "stopped");
  const b = box(); b.jobs({}); b.opencode("echo 'Not inside a trusted directory' >&2; exit 1"); b.claude(GOOD); const x = b.run(["run"]); assert.equal(x.stdout, "Written by Claude\n", x.stderr); assert.match(x.stderr, /It said: Not inside a trusted directory/); assert.ok(!readFileSync(join(b.d, "home/.routes/state.json"), "utf8").includes("trusted"));
});
test("something left running can't hold a job up, a check has an end, and Ctrl+C ends a wait", async () => {
  const b = box(); b.jobs({}); b.opencode(`sleep 25 & echo '{"type":"text","part":{"text":"finished"}}'`); let t = Date.now(); assert.equal(b.run(["run"]).stdout, "finished\n"); assert.ok(Date.now() - t < 12_000);
  const c = box(); c.jobs({ models: ["glm-5.4"], check: "sleep 25", check_minutes: 0.01 }); c.opencode(`echo '{"type":"text","part":{"text":"finished"}}'`); t = Date.now(); assert.equal(c.run(["run"]).status, 1); assert.ok(Date.now() - t < 12_000);
  const halt = new AbortController(), l = memoryLedger(); setTimeout(() => halt.abort(), 50); t = Date.now(); const x = await carry(R, job({ wait: 600 }), async () => { throw limit(at(60)); }, { now, ledger: l, signal: halt.signal }); assert.equal(x.why, "stopped"); assert.ok(Date.now() - t < 5000);
});
test("what failed the check while the rest is shut is told as it is", async () => {
  const x = await carry(R, job({ models: ["glm-5.3-flash", "glm-5.4"], mine: ["opencode-go-plus"] }), async (w) => { if (w.model.endsWith("5.4")) throw limit(at(30)); return "poor"; }, { now, sleep, check: () => "no" }); assert.equal(x.why, "not_good_enough"); assert.equal(x.again, at(30)); assert.match(x.say, /rest is shut for now/);
});
test("routes do: one line, nothing to write first, and what it needs to know is asked or told", async () => {
  const b = box(); b.opencode(`echo '{"type":"text","part":{"text":"tidied"}}'`); b.claude(GOOD); const yes = ["--accept", "opencode-go/opencode,anthropic-claude/claude-code"];
  assert.match(b.run(["do", "Tidy", "--for", "me"]).stderr, /Say which models/); assert.match(b.run(["do", "Tidy", "--models", "glm-5.4"]).stderr, /Say who it is for/); assert.match(b.run(["do", "Tidy", "--model", "x"]).stderr, /--model isn't known here/); assert.match(b.run(["do", "--models", "glm-5.4", "--for", "me"], "").stderr, /Say what to do/); assert.equal(b.read("opencode.args").replace(/^--version\n/gm, ""), "");
  mkdirSync(join(b.d, "home/.routes"), { recursive: true }); writeFileSync(join(b.d, "home/.routes/mine.json"), JSON.stringify({ tiers: [], met: codes }));
  const x = b.run(["do", "Tidy the tests", "--models", "glm-5.4,claude-opus-5-6", "--for", "me", ...yes]); assert.equal(x.stdout, "tidied\n", x.stderr); assert.match(b.read("opencode.args"), /Tidy the tests/); assert.equal(b.run(["do", "--models=glm-5.4", "--for=me", ...yes], "From a pipe").status, 0); assert.match(b.read("opencode.args"), /From a pipe/);
  // Somebody is there: asked once for each thing, a no leaves that plan out, a yes is kept.
  const was = { ...process.env }, asked: string[] = [], kept: string[] = []; Object.assign(process.env, { PATH: `${b.d}/bin:/usr/bin:/bin`, ROUTES_HOME: join(b.d, "other") }); try {
    const ctx = (say: (q: string) => string) => ({ routes: () => R, mine: { tiers: ["opencode-go-plus", "anthropic-claude-ultra"], met: [], found: [] }, look: { colour: false, width: 90 }, json: false, say: (t: string) => { out += t; }, note: () => {}, file: "", dry: false, again: false, ask: async (q: string) => { asked.push(q); return say(q); }, save: (m: string[]) => { kept.push(...m); } }) as any; let out = "";
    assert.equal(await once(["Tidy", "--models", "glm-5.4,claude-opus-5-6", "--for", "me"], ctx(() => "n")), 1); assert.equal(asked.length, 2); assert.equal(kept.length, 0); assert.equal(out, "");
    asked.length = 0; assert.equal(await once(["Tidy", "--models", "glm-5.4,claude-opus-5-6"], ctx((q) => /for work/.test(q) ? "me" : "y")), 0); assert.equal(out, "tidied"); assert.equal(asked.length, 3); assert.equal(new Set(kept).size, 2);
  } finally { process.env = was; }
});
test("the jobs in a folder are told for the screens, broken ones too", () => {
  const b = box(), rows = (met: string[]) => jobRows({ routes: () => R, mine: { tiers: ["opencode-go-plus"], met } as any, look: { colour: false, width: 90 }, file: join(b.d, "routes.json") }); assert.deepEqual(rows([]), []); b.jobs({ conditions_met: [] });
  assert.match(rows(codes)[0]!.side, /^begins with glm-5\.4 on OpenCode Go/); assert.equal(rows([])[0]!.side, "asks you something first"); assert.equal(rows([])[0]!.open, true); b.jobs({ models: [] }); assert.equal(rows([])[0]!.side, "needs putting right");
});
test("Codex is asked what is left in its own way, and no answer is no harm", async () => {
  const b = box(); b.put("codex", `while read -r l; do case "$l" in *initialize\\"*) echo '{"id":1,"result":{}}';; *rateLimits*) echo '{"id":2,"result":{"rateLimits":{"primary":{"usedPercent":40,"windowDurationMins":300,"resetsAt":1999999999},"secondary":{"usedPercent":90,"windowDurationMins":10080}}}}';; esac; done`);
  const m = await codexLeft(`${join(b.d, "bin")}:/usr/bin:/bin`); assert.deepEqual(m.map((x) => [x.window, x.used]), [["5 hours", 0.4], ["week", 0.9]]); b.put("codex", "exit 1"); assert.deepEqual(await codexLeft(`${join(b.d, "bin")}:/usr/bin:/bin`), []); assert.deepEqual(await codexLeft("/nowhere", 500), []);
});
test("every job leaves evidence: what did it, how long, what your check said, whether you were asked, and none of the work", async () => {
  const b = box(); b.jobs({ check: "test -f good" }); b.opencode(`echo '{"type":"text","part":{"text":"a secret answer"}}'`); b.claude(`touch good; ${GOOD}`); assert.equal(b.run(["run"]).status, 0);
  const kept = readFileSync(join(b.d, "home/.routes/did.jsonl"), "utf8"), one = JSON.parse(kept.trim()); assert.equal(one.program, "claude-code"); assert.equal(one.check, "passed"); assert.equal(one.asked, 0); assert.equal(one.ended, "done"); assert.ok(one.model.endsWith("claude-opus-5-6")); assert.ok(one.minutes >= 0); assert.deepEqual(one.tries.map((t: any) => [t.program, t.ended]), [["opencode", "not_good_enough"], ["claude-code", "passed"]]);
  assert.doesNotMatch(kept, /secret|Written by Claude/); assert.ok(!kept.includes(b.d), "not even the folder's name");
  const said = b.run(["work"]).stdout; assert.match(said, /Jobs[\s\S]*Claude Code, claude-opus-5-6, after 1 other[\s\S]*Check passed/); assert.match(said, /Claude Code +passed 1 of 1.*never asked/); assert.match(said, /not a verdict/); assert.doesNotMatch(said, /\b(?:best|winner|recommend)/i);
  const j = JSON.parse(b.run(["work", "--json"]).stdout); assert.equal(j.evidence.length, 1); assert.deepEqual(j.counts.map((s: any) => [s.program, s.passed, s.checked]), [["claude-code", 1, 1]]); assert.equal(j.handovers.length, 0);
});
