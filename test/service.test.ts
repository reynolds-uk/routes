import { held } from "./held/use.ts";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Registry } from "../src/index.ts";
import { answer } from "../src/mcp.ts";
import { open } from "../src/open.ts";
import { runTool, TOOLS } from "../src/tools.ts";
import { assemble } from "../tools/build.ts";

const load = (p: string) => JSON.parse(readFileSync(new URL(/^(v2|data)\//.test(p) ? `./held/${p}` : `../${p}`, import.meta.url), "utf8"));
// The kept facts, with the clock at the day they are taken to have been read: see held/use.ts.
const registry = JSON.parse(held) as Registry, TODAY = Date.parse(registry.built), now = () => new Date(TODAY + 12 * 36e5), TOMORROW = new Date(TODAY + 864e5).toISOString().slice(0, 10), OVER = new Date(TODAY + 2 * 864e5).toISOString().slice(0, 10), FIXED = load("v2/registry.json") as Registry;
const home = () => mkdtemp(join(tmpdir(), "routes-"));
const next = (f: (r: Registry) => void, built = TOMORROW) => { const r = structuredClone(registry); r.built = built; f(r); return JSON.stringify(r); };
const serve = (files: Record<string, string | undefined>) => (async (u: string) => files[u] === undefined ? new Response("", { status: 404 }) : new Response(files[u])) as unknown as typeof fetch;
const A = "https://example.test/registry.json", off = async () => open({ home: await home(), address: false, now });
const ask = async (method: string, params: object = {}, id: unknown = 1) => (await answer({ jsonrpc: "2.0", id, method, params }, await off(), "t")) as any;
const META = { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" } };

test("a new install answers at once, from the registry it came with", async () => { const l = await off(); assert.equal(l.routes.registry.built, registry.built); await l.settle(); assert.equal(l.routes.registry.built, registry.built); });
test("a refresh moves the engine on; the next start uses the new copy", async () => {
  const h = await home(), get = serve({ [A]: next((r) => { r.carriers["zhipuai/glm-6"] = 1; }) });
  const l = await open({ home: h, address: A, get, now }); assert.equal(l.routes.model("glm-6"), undefined);
  assert.equal((await l.refresh()).state, "new"); assert.equal(l.routes.model("glm-6"), "zhipuai/glm-6");
  assert.equal((await open({ home: h, address: false, now })).routes.model("glm-6"), "zhipuai/glm-6");
});
test("after an update, a copy fetched the same day by the older version doesn't win over the one that came with the newer", async () => {
  const at = async (software: string) => { const h = await home(), old = next((r) => { r.software = software; r.carriers["zhipuai/glm-6"] = 1; }, registry.built); await (await open({ home: h, address: A, get: serve({ [A]: old }), now })).refresh(true); const l = await open({ home: h, address: A, get: serve({}), now }); await l.settle(); await l.refresh(); return l.routes.model("glm-6"); };
  assert.equal(await at("0.0.1"), undefined); assert.equal(await at(registry.software!), "zhipuai/glm-6"); assert.equal(await at("99.0.0"), "zhipuai/glm-6");
});
test("fields this version has never heard of are let through; a changed meaning is not", async () => {
  const good = serve({ [A]: next((r) => { (r as any).extra = 1; (r.plans[0] as any).new_field = { a: 1 }; }) }), bad = serve({ [A]: next((r) => { (r as any).version = 3; }) });
  assert.notEqual((await (await open({ home: await home(), address: A, get: good, now })).refresh()).state, "refused");
  assert.equal((await (await open({ home: await home(), address: A, get: bad, now })).refresh()).state, "refused");
});
test("with a key set, only a registry signed by it is taken", async () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519"), body = next(() => {}), sig = sign(null, Buffer.from(body), privateKey).toString("base64");
  const run = async (files: Record<string, string>) => (await open({ home: await home(), address: A, publicKey, get: serve(files), now })).refresh();
  assert.equal((await run({ [A]: body, [`${A}.sig`]: sig })).state, "new"); assert.match((await run({ [A]: body })).why!, /no signature/);
  assert.match((await run({ [A]: body.replace("In order", "In  order"), [`${A}.sig`]: sig })).why!, /signature is wrong/);
});
test("rolling back returns to the copy before, and does not take the bad one again", async () => {
  const h = await home(), one = next(() => {}, registry.built), two = next((r) => { r.plans[0]!.tiers[0]!.price.amount = 999; }), three = next(() => {}, OVER), files: Record<string, string> = { [A]: one };
  const l = await open({ home: h, address: A, get: serve(files), now }); await l.refresh(true); files[A] = two; await l.refresh(true); assert.equal(l.routes.registry.plans[0]!.tiers[0]!.price.amount, 999);
  assert.equal(await l.rollback(), true); assert.notEqual(l.routes.registry.plans[0]!.tiers[0]!.price.amount, 999);
  assert.match((await l.refresh(true)).why!, /rolled back/); files[A] = three; assert.equal((await l.refresh(true)).registry!.built, OVER);
});
test("changes are kept inside the registry, dated, and leave after about 90 days", () => {
  const x = { plans: registry.plans.map((p) => load(`data/plans/${p.id}.json`)), up: load("data/upstream.json"), needs: load("data/needs.json") };
  x.plans.find((p) => p.id === "opencode-go").tiers[0].price.amount = 12;
  const a = assemble(x.plans, x.up, x.needs, {}, "2027-01-02", FIXED).registry; const was = FIXED.changes.length; assert.deepEqual(a.changes.filter((c) => c.day === "2027-01-02").map((c) => [c.day, c.id, c.kind, c.before, c.after]), [["2027-01-02", "opencode-go", "price", 10, 12]]);
  assert.equal(assemble(x.plans, x.up, x.needs, {}, "2027-01-03", a).registry.changes.length, was + 1); assert.equal(assemble(x.plans, x.up, x.needs, {}, "2027-06-01", a).registry.changes.length, 0);
});
test("both eras of the protocol open, list the same tools, and mark them read-only", async () => {
  assert.equal((await ask("initialize", { protocolVersion: "2025-06-18" })).result.protocolVersion, "2025-06-18"); assert.equal((await ask("initialize", { protocolVersion: "1999" })).result.protocolVersion, "2025-11-25");
  assert.deepEqual((await ask("server/discover", META)).result.supportedVersions[0], "2026-07-28"); assert.equal((await ask("tools/list", { _meta: { "io.modelcontextprotocol/protocolVersion": "2030-01-01" } })).error.code, -32022);
  const t = (await ask("tools/list")).result.tools; assert.equal(t.length, TOOLS.length); assert.ok(t.every((x: any) => x.annotations.readOnlyHint && !("run" in x))); assert.deepEqual((await ask("tools/list", META)).result.tools, t);
});
test("bad messages get an answer, never a crash", async () => {
  const l = await off(); for (const m of [null, [], 5, {}, { jsonrpc: "2.0", method: "x", id: {} }]) assert.equal(((await answer(m, l, "t")) as any).error.code, -32600);
  assert.equal(await answer({ jsonrpc: "2.0", method: "notifications/initialized" }, l, "t"), undefined); assert.equal((await ask("nope")).error.code, -32601); assert.equal((await ask("tools/call", { name: "rm -rf" })).error.code, -32602);
  for (const a of [{}, { model: 5 }, { model: "x", extra: 1 }, [], { model: "y".repeat(999) }, { __proto__x: 1 }]) assert.equal((await ask("tools/call", { name: "find_routes", arguments: a })).result.isError, true);
});
test("every tool answers, in few enough words for an AI to read", async () => {
  const l = await off(), use: Record<string, object> = { whats_left: { owned_tiers: ["opencode-go-plus"] }, who_can_work: { unattended: true }, can_i_use: { model: "GLM 5.4", unattended: true }, pay_by_use: { model: "glm-5.4" }, find_models: { search: "glm" }, find_routes: { model: "glm-5.4" }, list_plans: { most_usd_a_month: 20 }, check_use: { model: "glm-5.4", application: "custom", unattended: true, business: true, no_extra_spend: true }, compare_tiers: { a: "opencode-go", b: "opencode-go-plus" }, recall: { about: "why the cookie" }, get_connection: { route: "opencode-go/key" }, whats_ending: {}, get_changes: { since: "2026-12-01" }, get_evidence: { route: "synthetic/key" }, my_ai: { owned_tiers: ["Claude Ultra", "ChatGPT Plus", "OpenCode Go Plus"] }, find_alternatives: { to: "OpenCode Go Plus" } };
  assert.deepEqual(Object.keys(use).sort(), TOOLS.map((t) => t.name).sort());
  for (const [n, a] of Object.entries(use)) { const r = runTool(l.routes, n, a); assert.equal(r.error, false, n); assert.notEqual(r.result.found, false, n); assert.ok(typeof r.result.answer === "string" && Array.isArray(r.result.next), n); assert.ok(JSON.stringify(r.result).length < 24_000, `${n} is ${JSON.stringify(r.result).length}`); }
});
test("the price filter leaves out what costs more and what has no price", async () => {
  const p = runTool((await off()).routes, "list_plans", { most_usd_a_month: 10 }).result.plans as any[]; const t = p.flatMap((x) => x.tiers.map((y: any) => y.tier));
  assert.ok(t.includes("opencode-go") && t.includes("vercel-token-pass")); assert.ok(!t.includes("opencode-go-plus") && !t.includes("google-ai-ultra"));
});
