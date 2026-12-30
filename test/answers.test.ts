// What the strategy review of the 30th December found, and what it asked for.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { alternatives, findTier, TRAITS } from "../src/alternatives.ts";
import { Routes, type Registry } from "../src/index.ts";
import { answer, session } from "../src/mcp.ts";
import { open } from "../src/open.ts";
import { runTool, TOOLS } from "../src/tools.ts";

const registry = JSON.parse(readFileSync(new URL("../v2/registry.json", import.meta.url), "utf8")) as Registry;
const R = (d = "2026-12-30") => new Routes(registry, new Date(`${d}T12:00:00Z`)), run = (n: string, a: object, d?: string) => runTool(R(d), n, a).result as any;
const live = async () => open({ home: "/nonexistent-routes", address: false, now: () => new Date("2026-12-30T12:00:00Z") });
const go = { model: "glm-5.4", application: "opencode", unattended: false, business: false, noExtraSpend: true, mine: [{ tier: "opencode-go-plus" }] }, OC = "opencode-go/opencode";

test("allowed is not ready: a setting nobody has confirmed holds it back", () => {
  const a = R().one(OC, go)!; assert.equal(a.verdict, "fits"); assert.equal(a.status, "requires_configuration"); assert.equal(a.may_spend_more, "unless_set");
  assert.deepEqual(a.to_confirm.map((c) => c.code), ["set:opencode-use-balance-off", `connected:${OC}`]);
  const set = R().one(OC, { ...go, have: ["set:opencode-use-balance-off"] })!; assert.equal(set.status, "requires_configuration"); assert.equal(set.may_spend_more, "no");
  assert.equal(R().one(OC, { ...go, have: ["set:opencode-use-balance-off", `connected:${OC}`] })!.status, "ready");
  const wrong = R().one(OC, { ...go, haveNot: ["set:opencode-use-balance-off"], have: [`connected:${OC}`] })!; assert.equal(wrong.status, "requires_configuration"); assert.equal(wrong.to_confirm[0]!.known, "wrong");
});
test("ready can't be reached by saying yes to what the evidence doesn't hold", () => {
  const all = [...Object.keys(registry.needs), ...registry.plans.flatMap((p) => [`own:${p.id}`, ...p.routes.flatMap((r) => [`connected:${r.id}`, ...(r.spending.prevent ?? []).map((s) => s.code)])])];
  const need = { application: "custom", unattended: true, business: true, noExtraSpend: true, have: all };
  for (const a of R().evaluate(need)) if (a.unsure.length) assert.notEqual(a.status, "ready", a.route);
  assert.ok(R().evaluate(need).some((a) => a.status === "ready")); assert.ok(!R("2027-03-01").evaluate(need).some((a) => a.status === "ready"));
});
test("not paying for the plan, or having used it up, is never ready; parts left out are named", () => {
  const have = ["set:opencode-use-balance-off", `connected:${OC}`]; assert.ok(R().one(OC, { ...go, mine: [], have })!.to_confirm.some((c) => c.code === "own:opencode-go"));
  assert.equal(R().one(OC, { ...go, have, mine: [{ tier: "opencode-go-plus", left: 0 }] })!.status, "requires_configuration");
  assert.deepEqual(R().one(OC, { application: "opencode" })!.not_asked, ["model", "unattended", "business", "no_extra_spend"]);
  assert.equal(R().one("vercel-token-pass/ordinary-key", {})!.may_spend_more, "yes");
});
test("every tool that shows a plan or route says when it is old, and is quiet when it isn't", () => {
  const use: Record<string, object> = { start_here: { owned_tiers: ["opencode-go-plus"] }, check_use: { model: "glm-5.4" }, find_alternatives: { to: "opencode-go-plus" }, find_routes: { model: "glm-5.4" }, find_models: { search: "glm" }, list_plans: {}, compare_tiers: { a: "opencode-go", b: "opencode-go-plus" }, get_connection: { route: OC }, get_changes: { since: "2026-12-30" }, get_evidence: { route: OC } };
  assert.deepEqual(Object.keys(use).sort(), TOOLS.map((t) => t.name).sort());
  for (const [n, a] of Object.entries(use)) { assert.equal(run(n, a).warning, undefined, `${n} now`); assert.match(run(n, a, "2027-02-28").warning ?? "", /./, `${n} two months on`); }
});
test("an owned plan is known by the words people use; one that isn't known is said, not dropped", () => {
  for (const [w, id] of [["Claude Ultra", "anthropic-claude-ultra"], ["ChatGPT Plus", "openai-chatgpt-plus"], ["OpenCode Go Plus", "opencode-go-plus"], ["Copilot Pro+", undefined], ["GitHub Copilot Pro+", "github-copilot-pro-plus"], ["Pro", undefined]] as const) assert.equal(findTier(R(), w)?.tier.id, id, w);
  assert.deepEqual(run("check_use", { application: "opencode", owned_tiers: ["Cursor Pro"] }).not_recognised, ["Cursor Pro"]);
  assert.equal(run("check_use", { application: "opencode", owned_tiers: ["Cursor Pro"], only_owned: true }).found, false); assert.deepEqual(run("check_use", { conditions_met: ["made:up"] }).unknown_codes, ["made:up"]);
});
test("the first question: what else is like OpenCode Go Plus?", () => {
  const x = run("find_alternatives", { to: "OpenCode Go Plus", owned_tiers: ["Claude Ultra", "ChatGPT Plus", "OpenCode Go Plus"], keep: ["subscription", "many-makers", "coding-tools"], most_usd_a_month: 40 });
  const plans = x.alternatives.map((a: any) => a.plan); for (const p of ["ollama-cloud", "synthetic", "vercel-token-pass"]) assert.ok(plans.includes(p), p);
  for (const p of ["anthropic-claude", "openai-chatgpt"]) assert.ok(!plans.includes(p), p);
  assert.ok(x.alternatives.every((a: any) => a.tiers.every((t: any) => !/USD (?:[5-9]\d|\d{3})/.test(t.price)))); assert.match(x.ruled_out.find((o: any) => o.tier === "anthropic-claude-ultra").because, /one maker/);
  assert.ok(x.order && x.performance); assert.doesNotMatch(JSON.stringify(x), /\b(best|recommended|winner|score)\b/i);
  const o = x.alternatives.find((a: any) => a.plan === "ollama-cloud"); assert.ok(o.models.shared && o.models.lost && o.models.gained && o.trust && o.same.length && Object.keys(o.differs).length);
});
test("what is lost isn't claimed when a list isn't full, and an unknown trait isn't called a match", () => {
  const x = alternatives(R(), { reference: "opencode-go-plus", keep: ["spending-stop"] })!; const c = x.alternatives.filter((a) => !a.models.complete); for (const a of c) { assert.deepEqual(a.models.lost, []); assert.match(a.models.say!, /can't be said/); }
  for (const a of x.alternatives) { assert.notEqual(a.traits["spending-stop"], "no"); if (a.traits["spending-stop"] === "not_known") assert.deepEqual(a.kept_but_unknown, ["spending-stop"]); for (const k of a.not_known) assert.ok(!a.same.includes(k)); }
  assert.ok(Object.keys(TRAITS).length < 10);
});
test("a route that has gone, and a model, have alternatives too", () => {
  const a = run("find_alternatives", { to: "opencode-go/key", model: "glm-5.4", application: "custom" }); assert.ok(a.routes.length && !a.routes.some((r: any) => r.route === "opencode-go/key"));
  const m = run("find_alternatives", { to: "glm-5.4" }); assert.ok(m.routes.length > 5); assert.match(m.on_other_models, /doesn't judge/); assert.equal(run("find_alternatives", { to: "nothing-like-this" }).found, false);
});

const M = { "io.modelcontextprotocol/protocolVersion": "2026-07-28" }, C = { ...M, "io.modelcontextprotocol/clientCapabilities": { elicitation: {} } };
const args = { model: "glm-5.4", application: "opencode", no_extra_spend: true, owned_tiers: ["OpenCode Go Plus"], only_owned: true, ask_person: true };
const ask = async (meta: object, more: object = {}, a: object = args) => ((await answer({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "check_use", arguments: a, _meta: meta, ...more } }, await live(), "t")) as any).result;
test("a form is shown only when asked for and possible; without one the whole answer comes at once", async () => {
  const f = await ask(C); assert.equal(f.resultType, "input_required"); const s = f.inputRequests.settle.params.requestedSchema; assert.deepEqual(Object.keys(s.properties), ["set:opencode-use-balance-off"]);
  for (const r of [await ask(M), await ask(C, {}, { ...args, ask_person: false }), await ask({ ...M, "io.modelcontextprotocol/clientCapabilities": { elicitation: { url: {} } } })]) { assert.equal(r.resultType, "complete"); assert.ok(r.structuredContent.next.some((n: any) => n.who === "person")); }
  assert.equal((await ask(C, {}, { ...args, model: 5 })).isError, true);
});
test("a person's answers count only for what was asked; no, not sure and closing the form are not a yes", async () => {
  const say = async (reply: object) => (await ask(C, { inputResponses: { settle: reply } })).structuredContent.routes.find((r: any) => r.route === OC), K = "set:opencode-use-balance-off";
  assert.equal((await say({ action: "accept", content: { [K]: "Yes", [`connected:${OC}`]: "Yes" } })).may_spend_more, "no"); assert.deepEqual((await say({ action: "accept", content: { [K]: "Yes", [`connected:${OC}`]: "Yes" } })).to_confirm.map((c: any) => c.code), [`connected:${OC}`]);
  assert.equal((await say({ action: "accept", content: { [K]: "No" } })).to_confirm[0].known_to_be_wrong, true);
  for (const r of [{ action: "accept", content: { [K]: "Not sure" } }, { action: "decline" }, { action: "cancel" }, { action: "accept", content: "x" }]) assert.equal((await say(r)).may_spend_more, "unless_set");
});
test("older programs: the form goes out as a request, and other questions are answered while it is open", async () => {
  const sent: any[] = [], s = session(await live(), "t", (m) => sent.push(m)), wait = async (f: () => boolean) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 5)); assert.ok(f()); };
  await s.receive({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: { elicitation: {} } } });
  void s.receive({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "check_use", arguments: args } }); await wait(() => sent.some((m) => m.method === "elicitation/create")); const q = sent.find((m) => m.method === "elicitation/create"); assert.equal(q.params.mode, undefined);
  await s.receive({ jsonrpc: "2.0", id: 3, method: "ping" }); assert.ok(sent.some((m) => m.id === 3) && !sent.some((m) => m.id === 2));
  await s.receive({ jsonrpc: "2.0", id: q.id, result: { action: "accept", content: { "set:opencode-use-balance-off": "Yes" } } }); await wait(() => sent.some((m) => m.id === 2)); assert.equal(sent.find((m) => m.id === 2).result.structuredContent.routes[0].may_spend_more, "no");
  void s.receive({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "check_use", arguments: args } }); await wait(() => sent.filter((m) => m.method === "elicitation/create").length === 2); await s.close(); assert.ok(sent.some((m) => m.id === 4 && m.result));
});
test("news an app fails to take is told again; a job that didn't change is left in peace", async () => {
  const next = structuredClone(registry); next.built = "2026-12-31"; next.plans.find((p) => p.id === "opencode-go")!.tiers[1]!.price.amount = 50; let tries = 0;
  const l = await open({ home: `/tmp/routes-watch-${process.pid}`, address: "https://example.test/r.json", hours: 0, get: (async () => new Response(JSON.stringify(next))) as unknown as typeof fetch, now: () => new Date("2026-12-31T12:00:00Z") });
  const w = l.watch({ minutes: 0, flows: [{ id: "mine", route: OC, need: go }, { id: "other", route: "ollama-cloud/key", need: {} }], onNews: (n) => { assert.deepEqual(n.flows.map((f) => f.flow), ["mine"]); if (++tries === 1) throw new Error("busy"); } });
  await assert.rejects(w.tick()); await w.tick(); await w.tick(); assert.equal(tries, 2); w.stop();
});
test("our own words match the code: tools, statuses and the plans we say we hold", () => {
  const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), connect = read("docs/connect.md"), readme = read("README.md");
  assert.deepEqual([...connect.matchAll(/^\| `([a-z_]+)` \|/gm)].map((m) => m[1]), TOOLS.map((t) => t.name)); for (const s of ["ready", "requires_configuration", "uncertain", "incompatible"]) assert.match(readme, new RegExp(`\\| \`${s}\` \\|`));
  assert.match(readme, new RegExp(`holds ${registry.plans.length} plans`)); assert.equal(registry.plans.some((p) => p.routes.some((r) => r.proof.state === "tested")), !/No route has yet been tried/.test(readme));
});
