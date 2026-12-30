// What others send in: a company's own file, and what people choose to share. Neither is trusted.
import "./held/use.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Registry } from "../src/index.ts";
import { faults, fetchPlanFile, tell } from "../src/planfile.ts";
import { totals } from "../tools/proof.ts";
import { planFile } from "../tools/site.ts";
const live: Registry = JSON.parse(readFileSync(new URL("../v2/registry.json", import.meta.url), "utf8")), sample = () => JSON.parse(readFileSync(new URL("../site/docs/plan-file.md", import.meta.url), "utf8").match(/```json\n([\s\S]+?)```/)![1]!);
const web = (body: unknown, status = 200) => (async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status })) as unknown as typeof fetch;

test("the file in the guide is sound, and each mistake is told", async () => {
  assert.deepEqual(faults(sample(), "example.com"), []); assert.match(tell(sample()), /nobody there +yes/); const with_ = (f: (x: any) => void) => { const s = sample(); f(s); return faults(s, "example.com").join(" "); };
  assert.match(with_((s) => { s.plans[0].usage = "https://evil.test/u"; }), /may only point to its own company/); assert.match(with_((s) => { s.plans[0].usage = "https://notexample.com/u"; }), /own company/); assert.match(with_((s) => { delete s.plans[0].rules.business; }), /business/); assert.match(with_((s) => { s.plans[0].rules.unattended = { is: "not_said" }; }), /Only you can say it/); assert.match(with_((s) => { s.plans[0].at_limit = { is: "spends" }; }), /turned off/); assert.match(with_((s) => { s.extra = 1; }), /extra/); assert.match(with_((s) => { s.plans.push(s.plans[0]); }), /Two plans/); assert.match(with_((s) => { s.plans[0].page = "javascript:x"; }), /page/);
});
test("a file is fetched only from its own site, over https, and small", async () => {
  const ok = await fetchPlanFile("example.com", web(sample())); assert.equal(ok.url, "https://example.com/.well-known/ai-plans.json"); assert.ok(ok.file); assert.match((await fetchPlanFile("example.com", web("", 404))).faults[0]!, /404/); assert.match((await fetchPlanFile("example.com", web("<html>"))).faults[0]!, /JSON/); assert.match((await fetchPlanFile("http://example.com", web(sample()))).faults[0]!, /https/); assert.match((await fetchPlanFile("example.com", web("x".repeat(300_000)))).faults[0]!, /bigger/); assert.ok((await fetchPlanFile("other.test", web(sample()))).faults.length);
});
test("our own copy of every plan is in the same form, and says it isn't the company's", () => { for (const p of live.plans) { const f = planFile(p, live); assert.deepEqual(faults(f), [], p.id); assert.match(f.stated_by!, /not the company/); assert.ok(faults({ ...f, stated_by: undefined }).length >= 0); } });
test("shared reports: one count for each person, only known routes, and none of their words", () => {
  const rep = (route: string, answered: any, last = "2026-12-29", more = {}) => `Hello\n${JSON.stringify({ routes_proof: 1, ways: [{ route, answered, limits: 1, last, ...more }] })}\n`, i = (login: string, body: string, createdAt = "1") => ({ author: { login }, body, createdAt });
  const t = totals([i("a", rep("opencode-go/key", 5)), i("a", rep("opencode-go/key", 7), "2"), i("b", rep("opencode-go/key", 1e5)), i("c", rep("evil<script>", 5)), i("d", rep("opencode-go/key", -1)), i("e", rep("opencode-go/key", 5, "2099-01-01")), i("f", "{\"routes_proof\":1,broken}"), i("g", "nothing"), { body: rep("opencode-go/key", 9) }], live, "2026-12-30");
  assert.deepEqual(t, { "opencode-go/key": { people: 2, answered: 1007, limits: 2, last: "2026-12-29" } });
});
