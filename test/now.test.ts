// Who can take work now: the one answer other software leans on. It never says more than is known, and its shape doesn't move.
import "./held/use.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { ladder, noteLeft } from "../src/carry.ts";
import { Routes, type Registry } from "../src/index.ts";
import { memoryLedger, type State } from "../src/ledger.ts";
import { whoCan, nowLines, type Now } from "../src/now.ts";
import { codexModel, codexSays, oddModel } from "../src/programs.ts";
import { DEFAULT } from "../src/rules.ts";
import { check } from "../src/schema.ts";
import { mayUse } from "../src/signals.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8")), R = new Routes(read("./held/v2/registry.json") as Registry, new Date("2026-12-30T12:00:00Z")), SCHEMA = read("../schema/now.schema.json"), T = Date.parse("2026-12-30T12:00:00Z"), at = (min: number) => new Date(T + min * 6e4).toISOString();
const job = { unattended: false, business: false, no_extra_spend: false }, found = [{ tier: "openai-chatgpt-plus", by: "Codex" }, { tier: "anthropic-claude-max", by: "Claude Code" }], state = (s: Partial<State> = {}): State => ({ version: 1, out: {}, left: {}, seen: {}, kinds: {}, spent: {}, ...s });
const meter = (used: number, may?: boolean, read = -1, resets = 200) => ({ meters: [{ window: "5 hours", used, resets: at(resets) }], at: at(read), ...(may === undefined ? {} : { may }) });
const ask = (s: State, o: Parameters<typeof whoCan>[3] = {}, j = job, f = found) => whoCan(R, { tiers: [], met: [], found: f, state: s }, j, { now: T, here: (c) => c !== "opencode", ...o }), of = (x: Now, p: string) => x.workers.find((w) => w.program === p)!, codex = (s: State, o = {}, j = job) => of(ask(s, o, j), "codex");
/** The schema is loose for whoever reads it, and strict for us: every field sent is written down in it. */
const strict = (s: any): any => s && typeof s === "object" && !Array.isArray(s) ? Object.fromEntries([...Object.entries(s).map(([k, v]) => [k, k === "properties" || k === "$defs" ? Object.fromEntries(Object.entries(v as object).map(([a, b]) => [a, strict(b)])) : k === "items" ? strict(v) : v]), ...(s.type === "object" ? [["additionalProperties", false]] : [])]) : s;

test("yes takes the company's own word: a meter alone is only likely, and nothing at all is not known", () => {
  assert.equal(codex(state({ left: { "openai-chatgpt": meter(0.4, true) } })).can, "yes"); const l = codex(state({ left: { "openai-chatgpt": meter(0.4) } })); assert.equal(l.can, "likely"); assert.equal(l.company_says, "not_said"); assert.equal(l.left, 0.6);
  const n = codex(state()); assert.equal(n.can, "unknown"); assert.equal(n.allowed, "yes"); assert.equal(n.left, undefined);
  const no = codex(state({ left: { "openai-chatgpt": meter(0.03, false) } })); assert.equal(no.can, "no", "97% left, and the company says no"); assert.match(no.why, /says it can't be used/);
  assert.equal(codex(state({ left: { "openai-chatgpt": meter(1, true) } })).can, "yes", "the company's yes wins over a meter at its end");
});
test("old news is no news: not a yes from ten minutes ago, not a meter from this morning, and a window starting again proves nothing", () => {
  const old = codex(state({ left: { "openai-chatgpt": meter(0.4, true, -30) } })); assert.equal(old.can, "likely"); assert.equal(old.company_says, "not_said"); assert.equal(codex(state({ left: { "openai-chatgpt": meter(0.4, undefined, -300) } })).can, "unknown");
  const again = codex(state({ left: { "openai-chatgpt": meter(0.99, undefined, -20, -5) } })); assert.equal(again.can, "unknown"); assert.equal(again.left, undefined);
});
test("a limit that was met holds until the company says otherwise, and a time that was only guessed isn't told as one", () => {
  const out = { "openai-chatgpt": { until: at(60), why: "limit" as const } }; const x = codex(state({ out, left: { "openai-chatgpt": meter(0.4) } })); assert.equal(x.can, "no"); assert.equal(x.until, at(60)); assert.equal(codex(state({ out, left: { "openai-chatgpt": meter(0.4, true) } })).can, "yes");
  assert.equal(codex(state({ out: { "openai-chatgpt": { until: at(60), why: "limit", guessed: true } } })).until, undefined);
  const l = memoryLedger(); l.change((s) => { s.out["openai-chatgpt"] = { until: at(60), why: "limit" }; }); noteLeft(l, "openai-chatgpt", [], T, true); assert.equal(l.read().out["openai-chatgpt"], undefined); l.change((s) => { s.out["openai-chatgpt"] = { until: at(60), why: "limit" }; }); noteLeft(l, "openai-chatgpt", [{ window: "week", used: 0.1 }], T); assert.ok(l.read().out["openai-chatgpt"], "a percentage doesn't lift a limit that was told");
});
test("the rules come first: nothing left makes a no, nothing allowed makes a yes", () => {
  const s = state({ left: { "openai-chatgpt": meter(0.1, true), "anthropic-claude": meter(0.1) } }), x = ask(s, {}, { ...job, no_extra_spend: true }); for (const w of x.workers.filter((y) => ["claude-code", "codex", "opencode"].includes(y.program))) { assert.equal(w.can, "check", w.program); assert.equal(w.allowed, "once_settled"); assert.ok(w.settle!.length); } assert.equal(x.anyone, false); assert.equal(x.pick, undefined);
  const met = x.workers.flatMap((w) => (w.settle ?? []).map((y) => y.code)), y = whoCan(R, { tiers: [], met, found, state: s }, { ...job, no_extra_spend: true }, { now: T, here: (c) => c !== "opencode" }); assert.equal(of(y, "codex").can, "yes", "asked once, and kept");
  assert.equal(codex(s, {}, { ...job, business: true }).can, "unknown", "no plain yes for work is not a yes"); assert.equal(of(ask(s, {}, job, []), "codex").signed_in, "not_seen"); assert.equal(of(ask(s, {}, job, []), "codex").can, "unknown");
  assert.equal(of(whoCan(R, { tiers: ["openai-chatgpt-plus"], met: [], found: [], state: s }, job, { now: T, here: () => true }), "codex").can, "unknown", "paid for isn't signed in");
});
test("two months with no news, and nothing is a yes any more", () => { const late = new Routes(R.registry, new Date("2027-03-05T12:00:00Z")), t = Date.parse("2027-03-05T12:00:00Z"), x = whoCan(late, { tiers: [], met: [], found, state: state({ left: { "openai-chatgpt": { meters: [], at: new Date(t).toISOString(), may: true } } }) }, job, { now: t, here: (c) => c === "codex" }); assert.equal(x.workers[0]!.can, "unknown"); assert.equal(x.workers[0]!.company_says, "yes"); assert.equal(x.anyone, false); });
test("one is picked only for a reason, in the same order as everywhere, and otherwise nobody is put first", () => {
  const s = state({ left: { "openai-chatgpt": meter(0.1, true), "anthropic-claude": meter(0.9) } }); let x = ask(s); assert.equal(x.pick, undefined); assert.match(x.answer, /so you pick/); const next = (...n: any[]) => ({ rules: { ...DEFAULT, next: n } });
  assert.equal(ask(s, next({ program: "claude-code" }, { program: "codex" })).pick!.program, "claude-code"); assert.equal(ask(s, next({ program: "opencode" })).pick, undefined, "the rules name neither"); assert.equal(ask(s, next({ model: "glm-5.4" }, { program: "codex" })).pick, undefined, "a model alone can't be settled here, so what follows isn't the first");
  assert.equal(ask(s, { by: () => ({ ids: ["claude-code", "codex"], by: "Claude Code passed your check 3 times of 3" }) }).pick!.program, "claude-code"); x = ask(state({ left: { "openai-chatgpt": meter(0.1, true) } })); assert.equal(x.pick!.program, "codex"); assert.match(x.pick!.why, /only one known/);
});
test("the shape is kept to: every answer fits the schema, and no field is sent that isn't written down", () => {
  const all = [state(), state({ left: { "openai-chatgpt": meter(0.4, true), "anthropic-claude": meter(0.4) } }), state({ out: { "openai-chatgpt": { until: at(9), why: "limit" }, "anthropic-claude": { until: at(9), why: "sign_in" } } })];
  for (const s of all) for (const unattended of [true, false]) for (const business of [true, false]) for (const no_extra_spend of [true, false]) for (const f of [found, [], [...found, { tier: "plan:opencode-go", by: "OpenCode" }, { tier: "plan:github-copilot", by: "OpenCode" }]]) {
    const x = ask(s, { here: () => true }, { unattended, business, no_extra_spend }, f); assert.deepEqual(check(x, strict(SCHEMA)), []); assert.equal(x.anyone, x.workers.some((w) => w.can === "yes" || w.can === "likely")); assert.doesNotMatch(JSON.stringify(x) + nowLines(x, { colour: false, width: 80 }), /undefined|NaN|\[object/); if (f.length === 4) assert.equal(x.workers.filter((w) => w.program === "opencode").length, 2);
    for (const w of x.workers) assert.ok(w.can !== "yes" || (w.allowed === "yes" && w.signed_in === "yes" && w.company_says === "yes"), "a yes has all three");
  }
  // What version 1 promised. Add to these lists; take nothing off.
  assert.deepEqual(SCHEMA.required, ["routes_now", "at", "answer", "job", "anyone", "workers", "note"]); for (const k of ["program", "name", "plan", "plan_name", "can", "why", "allowed", "signed_in", "company_says", "left", "window", "resets", "as_of", "until", "may_spend_more", "settle", "source", "read"]) assert.ok(SCHEMA.$defs.worker.properties[k], k); assert.deepEqual(SCHEMA.$defs.worker.properties.can.enum, ["yes", "likely", "check", "unknown", "no"]);
});
test("a company's no is heard when work is carried on too", () => {
  const l = memoryLedger(), go = () => ladder(R, { id: "t", models: ["program:codex"], unattended: false, business: false, noExtraSpend: false, programs: ["codex"], mine: ["openai-chatgpt-plus"] }, l, T)[0]!; assert.ok(go().ways.length); noteLeft(l, "openai-chatgpt", [{ window: "week", used: 0.03 }], T, false); assert.equal(go().ways.length, 0); assert.match(go().shut[0]!.why, /says it can't be used/);
});

const said = (o: object) => { const d = mkdtempSync(join(tmpdir(), "routes-now-")), bin = join(d, "bin"); mkdirSync(bin); writeFileSync(join(bin, "codex"), `#!/bin/sh\ncase "$1" in login) echo "Logged in using ChatGPT"; exit 0;; esac\nwhile read -r l; do case "$l" in *initialize\\"*) echo '{"id":1,"result":{}}';; *rateLimits*) echo '${JSON.stringify({ id: 2, result: o })}';; esac; done\n`); chmodSync(join(bin, "codex"), 0o755); return { d, path: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin` }; };
const w = { rateLimits: { primary: { usedPercent: 3, windowDurationMins: 300, resetsAt: 1999999999 } } };
test("Codex's own yes or no is read where it gives one, and never made up where it doesn't", async () => {
  assert.equal(mayUse({ ordinaryUsageAllowed: true }), true); assert.equal(mayUse({ ordinaryUsageAllowed: false, ...w }), false); assert.equal(mayUse({ ordinaryUsageAllowed: null, ...w }), undefined); assert.equal(mayUse(w), undefined); assert.equal(mayUse({ rateLimits: { rateLimitReachedType: "rate_limit_reached" } }), false); assert.equal(mayUse({ rateLimits: { rateLimitReachedType: null } }), undefined); assert.equal(mayUse(undefined), undefined);
  assert.equal((await codexSays(said({ ordinaryUsageAllowed: false, ...w }).path)).may, false); assert.equal((await codexSays(said(w).path)).may, undefined); assert.deepEqual(await codexSays("/nowhere", 500), { meters: [] });
});
test("in a script it ends with 0, 3 or 2, prints only the answer, and starts nothing", () => {
  const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url)), run = (b: ReturnType<typeof said>, ...a: string[]) => spawnSync(process.execPath, [cli, ...a], { encoding: "utf8", cwd: b.d, env: { PATH: b.path, HOME: b.d, ROUTES_HOME: join(b.d, ".routes"), ROUTES_ADDRESS: "off", ROUTES_SEED: process.env.ROUTES_SEED, ROUTES_LOOK: "", NODE_NO_WARNINGS: "1" } });
  const good = said({ ordinaryUsageAllowed: true, ...w }), bad = said({ ordinaryUsageAllowed: false, ...w }); let x = run(good, "now", "codex", "--may-spend", "--json"); assert.equal(x.status, 0, x.stderr); const o = JSON.parse(x.stdout); assert.deepEqual(check(o, strict(SCHEMA)), []); assert.equal(o.workers.length, 1); assert.equal(o.workers[0].can, "yes");
  x = run(bad, "now", "codex", "--may-spend"); assert.equal(x.status, 3); assert.match(x.stdout, /says it can't be used just now/); x = run(good, "now", "--json"); assert.equal(x.status, 3, "a setting nobody has vouched for"); assert.equal(JSON.parse(x.stdout).workers[0].can, "check");
  x = run(good, "now", "nonsense"); assert.equal(x.status, 2); assert.equal(x.stdout, ""); assert.match(x.stderr, /isn't a program Routes knows/); assert.equal(run(good, "now", "claude", "--json").status, 3);
  const t = JSON.parse(run(good, "who_can_work", "program=codex", "may_spend_more=true").stdout); assert.equal(t.pick, undefined); assert.equal(t.workers[0].can, "yes"); assert.equal(t.routes_now, 1);
});
test("a program set to a model it doesn't offer isn't called able to work, until its owner has chosen another", async () => {
  const d = mkdtempSync(join(tmpdir(), "routes-model-")), bin = join(d, "bin"), cfg = join(d, "codex"); mkdirSync(bin); mkdirSync(cfg); const set = (t: string) => writeFileSync(join(cfg, "config.toml"), t), was = process.env.CODEX_HOME; process.env.CODEX_HOME = cfg;
  const codex = (list?: object) => { writeFileSync(join(bin, "codex"), `#!/bin/sh\nwhile read -r l; do case "$l" in *initialize\\"*) echo '{"id":1,"result":{}}';; *rateLimits*) echo '${JSON.stringify({ id: 2, result: { ordinaryUsageAllowed: true, rateLimits: { primary: { usedPercent: 3, windowDurationMins: 300, resetsAt: 1999999999 } } } })}';; *model/list*) ${list ? `echo '${JSON.stringify({ id: 3, result: list })}'` : ":"};; esac; done\n`); chmodSync(join(bin, "codex"), 0o755); }, ask = () => codexSays(`${bin}:/usr/bin:/bin`, 900);
  try {
    const l = { data: [{ id: "gpt-6.2-sol", model: "gpt-6.2-sol", hidden: false }, { id: "old", model: "old", hidden: true }], nextCursor: null }; codex(l);
    assert.equal(codexModel(), undefined); assert.equal((await ask()).odd_model, undefined, "nothing chosen, nothing to say");
    set('model = "gone"\n[profiles.x]\nmodel = "old"\n'); assert.equal(codexModel(), "gone"); const x = await ask(); assert.equal(x.odd_model, "gone"); assert.equal(x.may, true); assert.equal(x.meters.length, 1);
    const s = { version: 1, out: {}, left: {}, seen: {}, kinds: {}, spent: {}, told: { "openai-chatgpt": { odd_model: "gone", at: new Date().toISOString() } } } as any; assert.equal(oddModel(s), "gone"); set('model = "gpt-6.2-sol"'); assert.equal(oddModel(s), undefined, "changed since"); assert.equal((await ask()).odd_model, "");
    set('model = "old"'); assert.equal((await ask()).odd_model, "", "one hidden from the list is still offered"); set('model = "gone"\nmodel_provider = "mine"'); assert.equal(codexModel(), undefined, "another provider has models of its own"); set('[a]\nmodel = "gone"'); assert.equal(codexModel(), undefined);
    set('model = "gone"'); for (const y of [undefined, { data: [] }, { data: l.data, nextCursor: "more" }]) { codex(y); const z = await ask(); assert.equal(z.odd_model, undefined, "no word is no fault"); assert.equal(z.meters.length, 1, "and the rest is still told"); }
  } finally { if (was === undefined) delete process.env.CODEX_HOME; else process.env.CODEX_HOME = was; }
});
