import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Cache } from "../src/cache.ts";
import { affected, diff, Routes, type Registry } from "../src/index.ts";
import { check } from "../src/schema.ts";
import { assemble } from "../tools/build.ts";

const load = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const registry = load("v2/registry.json") as Registry, schema = load("schema/registry.schema.json");
const day = (d: string) => new Date(`${d}T12:00:00Z`), now = day("2026-12-30");
const R = (r: Registry = registry, d = now) => new Routes(r, d);
const copy = () => structuredClone(registry);
const plan = (r: Registry, id: string) => r.plans.find((p) => p.id === id)!;
const ids = (a: { route: string }[]) => a.map((x) => x.route);

test("1. every held route to GLM 5.4, and that the list is not full", () => {
  const x = R().to("glm-5.4");
  assert.equal(x.model, "zhipuai/glm-5.4");
  for (const r of ["vercel-token-pass/restricted-key", "opencode-go/key", "zai-glm-coding-plan/listed-tools", "ollama-cloud/key", "alibaba-token-plan/key"]) assert.ok(ids(x.routes).includes(r), r);
  assert.ok(!ids(x.routes).some((r) => r.startsWith("anthropic") || r.startsWith("kimi")));
  assert.ok(x.coverage.other_lists_name > x.routes.length); assert.match(x.coverage.say, /not a full list/);
  assert.equal(R().to("no-such-model").model, undefined); assert.deepEqual(R().to("no-such-model").routes, []);
});
test("2. unattended business work: fits, unsure and refused are kept apart, with sources", () => {
  const a = R().evaluate({ application: "custom", unattended: true, business: true, have: ["plan:vercel-pro"] });
  assert.deepEqual(ids(a.filter((x) => x.verdict === "fits")), ["vercel-token-pass/ordinary-key", "vercel-token-pass/restricted-key"]);
  const without = R().one("vercel-token-pass/restricted-key", { application: "custom", unattended: true, business: true })!;
  assert.equal(without.verdict, "unsure"); assert.equal(without.unsure[0]!.code, "plan:vercel-pro"); assert.match(without.unsure[0]!.source!, /^https:/);
  for (const r of ["alibaba-token-plan/key", "nanogpt/subscription-key", "anthropic-claude/claude-code"]) assert.equal(a.find((x) => x.route === r)!.verdict, "does_not_fit", r);
  assert.equal(R().one("vercel-token-pass/restricted-key", { business: true, haveNot: ["plan:vercel-pro"] })!.verdict, "does_not_fit");
});
test("3. no extra spending: only a known stop passes, and the setting to make is given as data", () => {
  const a = R().evaluate({ noExtraSpend: true }), v = (r: string) => a.find((x) => x.route === r)!;
  assert.equal(v("vercel-token-pass/ordinary-key").verdict, "does_not_fit");
  assert.equal(v("vercel-token-pass/restricted-key").verdict, "fits"); assert.equal(v("vercel-token-pass/restricted-key").must_do[0]!.setting, "Restrict to Token Pass only");
  assert.equal(v("synthetic/key").verdict, "unsure"); assert.equal(v("kilo-pass/key").verdict, "unsure");
  assert.equal(v("opencode-go/key").must_do[0]!.value, "off");
});
test("4. Go and Go Plus differ by model, not by one number", () => {
  const c = R().compare("opencode-go", "opencode-go-plus")!, m = (n: string) => c.models.find((x) => x.model === n)!;
  assert.equal(c.price_times, 4);
  assert.deepEqual([m("zhipuai/glm-5.4").a!.amount, m("zhipuai/glm-5.4").b!.amount, m("zhipuai/glm-5.4").times], [15, 60, 4]);
  assert.deepEqual([m("zhipuai/glm-5.3").a!.amount, m("zhipuai/glm-5.3").b!.amount, m("zhipuai/glm-5.3").times], [200, 400, 2]);
  assert.match(c.sources[0]!.source!, /opencode\.ai/); assert.match(R().compare("anthropic-claude-pro", "anthropic-claude-max")!.say!, /No figures/);
});
test("5. one ChatGPT plan, two routes, two different answers for your own app", () => {
  assert.equal(R().one("openai-chatgpt/codex", { application: "custom" })!.verdict, "does_not_fit");
  assert.equal(R().one("openai-chatgpt/sign-in-with-chatgpt", { application: "custom", have: ["app:open-source", "app:runs-locally"] })!.verdict, "fits");
  assert.equal(R().one("openai-chatgpt/sign-in-with-chatgpt", { application: "custom", have: ["app:open-source", "app:runs-locally"], unattended: true })!.verdict, "unsure");
});
test("6. how to connect comes as data, and a host the app does not know needs a yes", () => {
  const c = R().connection("opencode-go/key", ["opencode.ai"])!;
  assert.deepEqual(c.hosts_needing_approval, []); assert.ok(c.headers!.some((h) => h.name === "x-opencode-session")); assert.match(c.usage_url!, /usage$/); assert.equal(c.proof.state, "documented");
  assert.deepEqual(R().connection("synthetic/key")!.hosts_needing_approval, ["api.synthetic.new"]); assert.equal(R().connection("synthetic/key")!.usage_url, "https://api.synthetic.new/v2/quotas");
  const s = R().connection("openai-chatgpt/sign-in-with-chatgpt")!;
  assert.equal(s.list_models, "https://api.openai.com/v1/models"); assert.deepEqual(s.must_send, { store: false, stream: true }); assert.ok(s.must_not_send!.includes("temperature"));
});
test("7. what is unknown can be listed", () => {
  const why = new Set(R().unknowns("google-ai/sign-in-with-google").map((u) => u.why));
  assert.ok(why.has("not_checked") && why.has("secondhand")); assert.ok(R().unknowns("synthetic/key").some((u) => u.about === "resets" && u.why === "conflict"));
});
test("8. a company changes its terms: the change is found, and the jobs it touches", () => {
  const next = copy(); const r = plan(next, "vercel-token-pass").routes.find((x) => x.id.endsWith("restricted-key"))!;
  r.rules = { ...r.rules, unattended: { is: "no", text: "SIMULATED: no longer allowed.", source: "https://example.test/", read: "2026-12-30" } };
  const flows = [
    { id: "nightly-review", route: "vercel-token-pass/restricted-key", need: { model: "glm-5.4", application: "custom", unattended: true } },
    { id: "by-hand", route: "opencode-go/key", need: { application: "claude-code" } }];
  const hit = affected(registry, next, flows, now);
  assert.deepEqual(hit.map((h) => h.flow), ["nightly-review"]); assert.equal(hit[0]!.before, "requires_configuration"); assert.equal(hit[0]!.after, "incompatible"); assert.equal(hit[0]!.because[0]!.about, "unattended");
  assert.deepEqual(hit[0]!.others_that_fit, ["vercel-token-pass/ordinary-key"]);
});
test("9. a price, an address and a dropped model are each found; reading a page again is not a change", () => {
  const next = copy(); plan(next, "opencode-go").tiers[0]!.price.amount = 12; plan(next, "synthetic").routes[0]!.connect.endpoints[0]!.base = "https://elsewhere.test/v1"; delete plan(next, "ollama-cloud").routes[0]!.models["zhipuai/glm-5.4"];
  plan(next, "kimi-code").allowance.read = "2027-01-02";
  assert.deepEqual(diff(registry, next).map((c) => `${c.id} ${c.kind}`).sort(), ["ollama-cloud/key models", "opencode-go price", "synthetic/key connect"]);
  assert.deepEqual(R(next).connection("synthetic/key", ["api.synthetic.new"])!.hosts_needing_approval, ["elsewhere.test"]);
  const other = affected(registry, next, [{ id: "x", route: "ollama-cloud/key", need: { model: "kimi-k3" } }, { id: "y", route: "ollama-cloud/key", need: { model: "glm-5.4" } }], now);
  assert.deepEqual(other.map((h) => h.flow), ["y"]);
});
test("10. a trial or offer that has ended is no longer offered, with nobody touching the data", () => {
  const g = "google-ai/sign-in-with-google";
  assert.notEqual(R(registry, day("2027-01-09")).one(g, {})!.no[0]?.why, "ended");
  assert.equal(R(registry, day("2027-01-10")).one(g, {})!.no[0]!.why, "ended");
  const c = (d: Date) => R(registry, d).one("anthropic-claude/claude-code", {})!.offers.length;
  assert.equal(c(now), 1); assert.equal(c(new Date("2027-01-03T23:59:00Z")), 1); assert.equal(c(new Date("2027-01-04T00:01:00Z")), 0);
});
test("11. old facts stop counting as a yes, but an old no stays a no", () => {
  const late = R(registry, day("2027-03-01"));
  const v = late.one("vercel-token-pass/restricted-key", { application: "custom" })!;
  assert.equal(v.verdict, "unsure"); assert.equal(v.unsure[0]!.why, "old"); assert.equal(late.one("alibaba-token-plan/key", { unattended: true })!.verdict, "does_not_fit");
});
test("12. sources that disagree, and second-hand facts, never give a plain yes", () => {
  const next = copy(); plan(next, "vercel-token-pass").rules.unattended!.conflict = true;
  assert.equal(R(next).one("vercel-token-pass/restricted-key", { unattended: true })!.verdict, "unsure");
  assert.equal(R().one("google-ai/sign-in-with-google", { application: "custom", have: ["app:google-eligible"] })!.verdict, "unsure");
});
test("13. the owner's own plans are weighed on the machine", () => {
  const need = { model: "glm-5.4", application: "opencode", noExtraSpend: true, onlyMine: true };
  const a = R().evaluate({ ...need, mine: [{ tier: "opencode-go-plus", left: 0.84 }] });
  assert.deepEqual(ids(a), ["opencode-go/key", "opencode-go/opencode"]); assert.equal(a.find((x) => x.route === "opencode-go/opencode")!.verdict, "fits");
  assert.equal(R().evaluate({ ...need, mine: [{ tier: "opencode-go-plus", left: 0 }] })[0]!.verdict, "does_not_fit");
});
test("14. no route claims to have been proven by a real try", () => assert.ok(R().all().every((x) => x.route.proof.state === "documented")));

const answer = (body: unknown, init: ResponseInit = {}) => async () => new Response(init.status === 304 ? null : typeof body === "string" ? body : JSON.stringify(body), init);
const place = async () => join(await mkdtemp(join(tmpdir(), "routes-")), "copy.json");
test("15. off the internet, or with the address gone for good, the copy goes on answering", async () => {
  const file = await place(), down = (async () => { throw new Error("no network"); }) as typeof fetch;
  await new Cache({ file, schema }).put(registry, { now: day("2026-12-01") });
  const r = await new Cache({ file, schema, address: "https://example.test/r.json", get: down }).refresh(24, now);
  assert.equal(r.state, "offline"); assert.equal(R(r.registry!).evaluate({}).length, registry.plans.flatMap((p) => p.routes).length);
  assert.equal((await new Cache({ file: await place(), schema, address: "https://example.test/r.json", get: down }).refresh(24, now)).registry, undefined);
});
test("16. a refresh takes a good registry, says what changed, and asks at most once a day", async () => {
  const file = await place(), next = copy(); next.built = "2026-12-31"; plan(next, "opencode-go").tiers[0]!.price.amount = 12;
  let asked = 0; let sent: any; const get = (async (_u: string, i: any) => { asked++; sent = i; return (await answer(next, { headers: { etag: '"2"' } })()); }) as unknown as typeof fetch;
  const c = new Cache({ file, schema, address: "https://example.test/r.json", get }); await c.put(registry, { tag: '"1"', now: day("2026-12-30") });
  const r = await c.refresh(24, day("2027-01-01")); assert.equal(r.state, "new"); assert.deepEqual(r.changes.map((x) => x.kind), ["price"]); assert.deepEqual(sent.headers, { "if-none-match": '"1"' });
  await c.refresh(24, day("2027-01-01")); assert.equal(asked, 1);
});
test("17. a broken, older, or odd registry is refused and the copy kept", async () => {
  const older = copy(); older.built = "2026-01-01"; const odd = copy() as any; odd.plans[0].routes[0].spending.at_limit = "perhaps"; const plain = copy(); plan(plain, "synthetic").routes[0]!.connect.endpoints[0]!.base = "http://api.synthetic.new/v1";
  for (const body of ["<html>", "{}", older, odd, plain]) {
    const file = await place(), c = new Cache({ file, schema, address: "https://example.test/r.json", get: answer(body) as unknown as typeof fetch }); await c.put(registry, { now: day("2026-12-01") });
    assert.equal((await c.refresh(24, now)).state, "refused"); assert.equal(JSON.parse(await readFile(file, "utf8")).registry.built, registry.built);
  }
  assert.throws(() => new Cache({ file: "x", schema, address: "http://example.test/" }));
});

const parts = () => ({ plans: registry.plans.map((p) => load(`data/plans/${p.id}.json`)), up: load("data/upstream.json"), needs: load("data/needs.json") });
test("18. the build refuses faults of form, source, sense and tidiness", () => {
  const run = (f: (p: any[]) => void) => { const x = parts(); f(x.plans); return assemble(x.plans, x.up, x.needs, {}, "2026-12-30").problems.join("\n"); };
  const p = (a: any[], id: string) => a.find((x) => x.id === id);
  assert.equal(run(() => {}), "");
  assert.match(run((a) => { delete p(a, "synthetic").price.source; }), /source|must be/); assert.match(run((a) => { p(a, "synthetic").rating = 5; }), /not a known field/);
  assert.match(run((a) => { p(a, "opencode-go").tiers[0].by_model["x/y"] = { unit: "credits", amount: 1, per: "week" }; }), /does not list/);
  assert.match(run((a) => { p(a, "google-ai").routes[0].from = "2027-02-01"; }), /ends before/); assert.match(run((a) => { p(a, "synthetic").price.read = "2027-01-01"; }), /future/);
  assert.match(run((a) => { p(a, "kilo-pass").price.source += "?ref=me"; }), /referral/); assert.match(run((a) => { p(a, "kilo-pass").routes[0].spending.needs = ["made-up"]; }), /not explained/);
});
test("19. the registry on disk is what the data builds, and passes the schema", () => {
  const x = parts(); assert.deepEqual({ ...assemble(x.plans, x.up, x.needs, {}, registry.built, undefined, { endings: JSON.parse(readFileSync(new URL("../data/endings.json", import.meta.url), "utf8")) }).registry, changes: registry.changes }, registry); assert.deepEqual(check(registry, schema), []);
  assert.match(check({}, { type: "object", oneOf: [] })[0]!, /does not know/);
});
test("20. the library opens no connection of its own", () => {
  const src = ["index", "schema"].map((f) => readFileSync(new URL(`../src/${f}.ts`, import.meta.url), "utf8")).join("\n");
  assert.doesNotMatch(src, /\bfetch\b|node:(http|https|net|child_process|fs)|\beval\b|new Function/);
});
