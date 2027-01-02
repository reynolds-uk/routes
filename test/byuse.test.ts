// What is paid for by use stands beside the plans, is never mixed in with them, and never costs anybody anything they didn't mean. And the prices of plans, which come from open projects.
import "./held/use.ts";
import { asLastRead, demo } from "../src/run.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { common, findAccount, isMaker, keysHere, sound } from "../src/credits.ts";
import { priceOf, Routes, type Registry } from "../src/index.ts";
import { askWith, readMine, writeMine } from "../src/mine.ts";
import { myAi } from "../src/myai.ts";
import { whoCan } from "../src/now.ts";
import { check } from "../src/schema.ts";
import { runTool } from "../src/tools.ts";
// @ts-ignore: a plain script, run by the daily job
import { SAME, said, take } from "../tools/plan-prices.mjs";

/** Judged on a day when every fact is fresh, so that these test the rules and not the age of the facts. */
const load = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8")), C = sound(load("../v2/credits.json"))!, reg = load("../v2/registry.json") as Registry, R = asLastRead(new Routes(reg)); R.credits = C;
const models = (r: Registry) => r.plans.map((p) => p.routes.flatMap((x) => Object.keys(x.models))), none = { tiers: [], met: [] };
const env = <T>(set: Record<string, string>, f: () => T): T => { const was = Object.fromEntries(Object.keys(set).map((k) => [k, process.env[k]])); Object.assign(process.env, set); try { return f(); } finally { for (const [k, v] of Object.entries(was)) if (v === undefined) delete process.env[k]; else process.env[k] = v; } };
for (const k of Object.values(C.sellers).flatMap((s) => s.env ?? [])) delete process.env[k];

test("an account is found by the words people use, and a plan is never taken for one", () => {
  for (const [w, id] of [["Anthropic API", "anthropic"], ["my Claude API key", "anthropic"], ["openai api", "openai"], ["OpenRouter", "openrouter"], ["openrouter credits", "openrouter"], ["Grok API", "xai"]] as const) assert.equal(findAccount(C, w)?.id, id, w);
  assert.equal(findAccount(C, "Anthropic API")!.sure, true); assert.equal(findAccount(C, "Claude")!.sure, false, "that may be the plan"); assert.equal(findAccount(C, "nothing at all like it"), undefined); assert.equal(findAccount(C, "my api key"), undefined); assert.equal(findAccount(undefined, "Anthropic API"), undefined);
});
test("only a few are offered at once, in order of name, by a rule that favours nobody", () => {
  const l = common(C, models(reg)), first = l.filter((x) => x.first); assert.ok(first.length >= 6 && first.length <= 16, `${first.length}`); assert.ok(l.some((x) => x.id === "anthropic") && l.some((x) => x.id === "openrouter")); assert.deepEqual(l.map((x) => x.name), l.map((x) => x.name).sort((a, b) => a.localeCompare(b))); assert.equal(new Set(l.map((x) => x.id)).size, l.length);
  for (const x of l) assert.ok(C.sellers[x.id]); assert.equal(first.filter((x) => !isMaker(C, x.id)).length, 3); assert.deepEqual(common(undefined, []), []);
});
test("a key that is set is noticed by its name, and nothing of it is read, kept or told", () => {
  assert.deepEqual(keysHere(C, { ANTHROPIC_API_KEY: "sk-ant-do-not-show" }), ["anthropic"]); assert.deepEqual(keysHere(C, { ANTHROPIC_API_KEY: "" }), []);
  let read = 0; keysHere(C, new Proxy({ ANTHROPIC_API_KEY: "x" } as Record<string, string>, { get: (o, k) => { read++; return o[k as string]; } })); assert.ok(read <= 1);
  env({ ANTHROPIC_API_KEY: "sk-ant-do-not-show" }, () => { const x = askWith(R, "my_ai", {}, { tiers: ["anthropic-claude-ultra"], met: [] }); assert.doesNotMatch(JSON.stringify(x), /do-not-show/); assert.deepEqual((x.result as any).by_use.map((a: any) => a.id), ["anthropic"]); });
});
test("My AI shows it apart from the plans: the cost of the plans doesn't move, and a key that could be charged in place of a plan is told", () => {
  const plain = myAi(R, ["anthropic-claude-ultra"]), x = myAi(R, ["anthropic-claude-ultra"], { accounts: [{ id: "anthropic", name: "Anthropic API", key_here: true }] }); assert.deepEqual(x.cost, plain.cost); assert.equal(x.plans.length, 1); assert.deepEqual(x.can, plain.can); assert.deepEqual(plain.by_use, []);
  assert.match(x.by_use[0]!.careful!.say, /in place of your Claude plan/); assert.match(x.by_use[0]!.careful!.source, /^https:\/\/code\.claude\.com\//); assert.match(x.answer, /Also paid by use, on top: Anthropic API\./);
  assert.equal(myAi(R, ["anthropic-claude-ultra"], { accounts: [{ id: "anthropic", name: "Anthropic API" }] }).by_use[0]!.careful, undefined, "no key here, so no warning"); assert.equal(myAi(R, ["openai-chatgpt-plus"], { accounts: [{ id: "anthropic", name: "Anthropic API", key_here: true }] }).by_use[0]!.careful, undefined, "no Claude plan to charge in place of");
  const only = myAi(R, [], { accounts: [{ id: "openrouter", name: "OpenRouter" }] }); assert.equal(only.plans.length, 0); assert.match(only.answer, /OpenRouter/);
});
test("an AI can give the accounts in the person's words, and hears which weren't known", () => {
  const x = runTool(R, "my_ai", { owned_tiers: ["Claude Ultra"], accounts: ["Anthropic API", "no such thing"] }); assert.deepEqual((x.result as any).by_use.map((a: any) => a.name), ["Anthropic API"]); assert.deepEqual((x.result as any).accounts_not_recognised, ["no such thing"]);
});
test("asked about a model, it says an account of theirs has it, at what price, and that this is on top. Not when nothing extra may be spent", () => {
  const m = { tiers: ["anthropic-claude-ultra"], met: [], accounts: ["anthropic"] }, x = askWith(R, "can_i_use", { model: "claude-opus-5-6" }, m).result as any; assert.equal(x.also_by_use[0].account, "Anthropic API"); assert.ok(x.also_by_use[0].usd_a_million_in > 0); assert.match(x.answer, /charged on top of any plan: Anthropic API, at \$/);
  assert.equal((askWith(R, "can_i_use", { model: "claude-opus-5-6", no_extra_spend: true }, m).result as any).also_by_use, undefined); assert.equal((askWith(R, "can_i_use", { model: "claude-opus-5-6" }, { ...m, accounts: [] }).result as any).also_by_use, undefined);
});
test("who can work: an account paid by use comes after the plans, is no unless it may cost, never yes, and never picked", () => {
  const S = load("../schema/now.schema.json"), all = { here: () => true }, job = { unattended: false, business: false, no_extra_spend: true }, ask = (j: typeof job, set = {}) => env(set, () => whoCan(R, { ...none, accounts: ["anthropic", "openrouter"] }, j, all));
  const no = ask(job).workers.filter((w) => w.pays); assert.equal(no.length, 2); for (const w of no) { assert.equal(w.can, "no"); assert.match(w.why, /may not cost extra/); }
  const may = ask({ ...job, no_extra_spend: false }), p = may.workers.filter((w) => w.pays); assert.equal(p.find((w) => w.account === "anthropic")!.can, "check"); assert.equal(p.find((w) => w.account === "openrouter")!.can, "unknown"); assert.equal(may.pick, undefined); assert.deepEqual(check(JSON.parse(JSON.stringify(may)), S), []);
  const set = ask({ ...job, no_extra_spend: false }, { ANTHROPIC_API_KEY: "x" }); assert.equal(set.workers.find((w) => w.account === "anthropic")!.can, "unknown", "a key that is set says nothing of the credit left"); for (const w of set.workers.filter((x) => x.pays)) assert.notEqual(w.can, "yes");
});
test("a Claude plan is not a yes in Claude Code while a key is set that could be charged in its place", () => {
  const m = { tiers: ["anthropic-claude-max"], met: [], found: [{ tier: "anthropic-claude-max", by: "Claude Code" }] }, w = env({ ANTHROPIC_API_KEY: "x" }, () => whoCan(R, m, { unattended: false, business: false, no_extra_spend: false }, { here: (c) => c === "claude" }).workers[0]!); assert.equal(w.can, "check"); assert.ok(w.settle!.some((s) => s.code === "unset:ANTHROPIC_API_KEY" && s.who === "app"));
});
test("accounts are kept by name in the one file, and an older file with none still reads", () => {
  const f = join(mkdtempSync(join(tmpdir(), "routes-by-")), "mine.json"); writeMine({ tiers: ["x"], met: [], accounts: ["anthropic", "anthropic"] }, f); assert.deepEqual(readMine(f).accounts, ["anthropic"]); writeFileSync(f, '{"tiers":["x"],"met":[]}'); assert.equal(readMine(f).accounts, undefined);
});
test("typed at a terminal: added beside a plan, asked which one where the words could be either, and taken away again", () => {
  const home = mkdtempSync(join(tmpdir(), "routes-by-")), run = (...a: string[]) => { const x = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", fileURLToPath(new URL("../src/cli.ts", import.meta.url)), ...a], { encoding: "utf8", env: { PATH: dirname(process.execPath), HOME: home, ROUTES_HOME: join(home, "r"), ROUTES_ADDRESS: "off" } }); return x.stdout + x.stderr; };
  const x = run("mine", "add", "Claude Ultra, Anthropic API"); assert.match(x, /Claude Ultra\s+\$\d+ a month/); assert.match(x, /Anthropic API\s+paid by use/); assert.match(x, /Routes\s+never sees the key/);
  const which = run("mine", "add", "claude"); assert.match(which, /Which one\?/); assert.match(which.replace(/\s+/g, " "), /Or, if you pay by use: "Anthropic API"/); assert.doesNotMatch(run("mine", "remove", "Anthropic API"), /paid by use/);
});

const folder = (a: object, b: object) => { const d = mkdtempSync(join(tmpdir(), "routes-pp-")); for (const [p, o] of [["a/data", a], ["b/data/providers", b]] as const) { mkdirSync(join(d, p), { recursive: true }); for (const [f, v] of Object.entries(o)) writeFileSync(join(d, p, `${f}.json`), JSON.stringify(v)); } return [join(d, "a"), join(d, "b")] as const; };
const plan = (amount: number) => [{ company: "Anthropic", name: "Claude", tiers: [{ id: "anthropic-claude-pro", name: "Pro", price: { amount } as any }] }], A = (n: unknown, day = "2026-12-20") => ({ "claude-code": { verifiedOn: day, plans: [{ plan: "Pro", priceMonthlyUSD: n }] } }), B = (n: number, day = "2026-12-18") => ({ claude_code: { plans: [{ plan_name: "Claude Pro", monthly_fee_micro_usd: n * 1e6, verification: { last_verified_at: day } }] } });
test("a monthly price is taken from the open projects with their name and day, and an odd one waits for a reader", () => {
  const go = (was: number, a: object, b: object) => { const p = plan(was), x = take(p, ...folder(a, b), "2026-12-31"); return { price: p[0]!.tiers[0]!.price, ...x }; };
  const same = go(20, A(20), B(20)); assert.equal(same.taken, 1); assert.deepEqual(same.notes, []); assert.deepEqual(same.price.secondhand, { source: "https://github.com/aetw-labs/coding-plans", read: "2026-12-31", checked: "2026-12-20" });
  const moved = go(20, A(25), B(25)); assert.equal(moved.price.amount, 25); assert.match(moved.notes[0]!, /was \$20, now \$25/);
  for (const [a, b, why] of [[A(20), B(25), /they differ/], [A("20"), {}, /no project/], [{}, {}, /no project/], [A(90), B(90), /big step/], [A(5), B(5), /big step/], [A(-1), {}, /no project/]] as const) { const x = go(20, a, b); assert.equal(x.taken, 0); assert.equal(x.price.amount, 20, "left as it was"); assert.equal(x.price.secondhand, undefined); assert.match(x.notes[0]!, why); }
});
test("every price taken that way says so everywhere, and a plan resting only on one is second-hand and never our own word", () => {
  const ids = new Set(reg.plans.flatMap((p) => p.tiers.map((t) => t.id))); for (const id of Object.keys(SAME)) assert.ok(ids.has(id), id); assert.equal(typeof said, "function");
  for (const p of reg.plans) for (const t of p.tiers) if (t.price.secondhand) { assert.match(t.price.secondhand.source, /^https:\/\/github\.com\//); assert.match(t.price.secondhand.read, /^\d{4}-\d\d-\d\d$/); }
  const c = reg.plans.find((p) => p.id === "anthropic-claude")!, f = priceOf(c); assert.equal(f.is, "secondhand"); assert.match(f.text!, /The company's page has the last word/); const own = reg.plans.find((p) => p.tiers.every((t) => !t.price.secondhand))!; assert.equal(priceOf(own), own.price);
  const w = readFileSync(new URL("../.github/workflows/keep.yml", import.meta.url), "utf8"); assert.match(w, /plan-prices\.mjs .*--weekly/); for (const s of ["aetw-labs/coding-plans", "asecond001/ai-subscription-catalog"]) { assert.ok(w.includes(s)); assert.ok(readFileSync(new URL("../THIRD-PARTY.md", import.meta.url), "utf8").includes(s)); }
});
test("the made-up job can always be shown, and the site with it, however old the facts are and whatever the companies' pages have done", async () => {
  const old = JSON.parse(JSON.stringify(reg), (k, v) => k === "read" && typeof v === "string" ? "2026-06-01" : v) as Registry, looks: Registry["looks"] = {}; JSON.stringify(reg, (k, v) => { if (k === "source" && typeof v === "string") looks[v] = { doubt: "2099-01-01" }; return v; }); assert.ok(Object.keys(looks).length > 50);
  const said: string[] = []; await demo(new Routes({ ...old, looks }), { colour: false, width: 80 }, (t = "") => said.push(t), true); assert.match(said.join(" ").replace(/\s+/g, " "), /The plan ran out, so the same model carried on elsewhere/); assert.doesNotMatch(said.join("\n"), /undefined/);
});
