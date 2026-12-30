// The answer first: from only what was said, right in every case that wasn't, and with no question that makes no difference.
import "./held/use.ts";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { add, look } from "../src/found.ts";
import { Routes, type Need, type Registry } from "../src/index.ts";
import { askWith } from "../src/mine.ts";
import { heldPlans, modelSaid, short } from "../src/short.ts";
import { runTool } from "../src/tools.ts";

const registry: Registry = JSON.parse(readFileSync(new URL("./held/v2/registry.json", import.meta.url), "utf8")), R = new Routes(registry, new Date("2026-12-30T12:00:00Z"));
const can = (a: object) => runTool(R, "can_i_use", a).result as any;

test("the first real AI's question: which of my plans can run GLM 5.4 overnight", () => {
  const x = can({ model: "GLM 5.4", unattended: true, owned_tiers: ["OpenCode Go Plus", "Claude Ultra"] });
  assert.equal(x.can, "not_known"); assert.match(x.answer, /^None of your plans is known to allow glm-5\.4 with nobody there\. OpenCode Go Plus has it, but OpenCode's pages don't say whether it may run with nobody there\. Claude Ultra doesn't have it\. What you already pay for may do this kind of job with another model, for yourself: Claude Ultra in Claude Code\./); assert.deepEqual(x.instead.map((y: any) => [y.plan, y.when]), [["anthropic-claude", "for yourself"]]); assert.equal(can({ model: "GLM 5.4", unattended: true, business: true, owned_tiers: ["Claude Ultra"] }).instead, undefined, "not known for a business, so not offered");
  assert.match(x.left_out, /for a business wasn't said\. It makes no difference/); assert.ok(!x.next.some((n: any) => n.who === "person")); assert.ok(x.your_plans[0].source && x.your_plans[0].read); assert.ok(JSON.stringify(x).length < 6000);
});
test("a short yes is never more than the full check would allow, for every plan, model and job", () => {
  const models = Object.keys(registry.carriers).filter((m) => registry.plans.some((p) => p.routes.some((r) => m in r.models))).filter((_, i) => i % 7 === 0).concat("zhipuai/glm-5.4"), two = [undefined, false, true];
  for (const model of models) for (const application of [undefined, "custom", "opencode", "claude-code"]) for (const unattended of two) for (const business of two) {
    const need: Need & { model: string } = { model, ...(application ? { application } : {}), ...(unattended === undefined ? {} : { unattended }), ...(business === undefined ? {} : { business }) }, s = short(R, need, []);
    for (const o of s.others) {
      const cases = (unattended === undefined ? [false, true] : [unattended]).flatMap((u) => (business === undefined ? [false, true] : [business]).map((b) => (application ? [application] : ["opencode", "claude-code", "codex", "grok-build", "custom"]).flatMap((a) => R.evaluate({ ...need, application: a, unattended: u, business: b }).filter((x) => x.plan === o.plan).map((x) => x.status))));
      const go = (l: string[]) => l.some((x) => x === "ready" || x === "requires_configuration");
      if (o.answer === "yes") assert.ok(cases.every(go), `${o.plan} ${JSON.stringify(need)}`); if (o.answer === "no") assert.ok(cases.every((l) => l.every((x) => x === "incompatible")), `${o.plan} ${JSON.stringify(need)}`); if (o.answer === "not_known") assert.ok(!cases.some(go), `${o.plan} ${JSON.stringify(need)}`);
      if (o.cases) { assert.ok(o.cases.length > 1 && o.cases.every((c) => c.when), o.plan); assert.ok(cases.some(go) === o.cases.some((c) => c.answer === "yes"), o.plan); }
    }
  }
});
test("where what was left out matters, every case is told instead of asked", () => {
  const x = can({ model: "glm-5.4", owned_tiers: ["OpenCode Go"] }); assert.equal(x.can, "depends"); assert.match(x.answer, /with you there and for yourself, yes\. Otherwise, nobody can say/); assert.equal(x.left_out, undefined);
  const none = can({ model: "glm-5.4", unattended: true }); assert.match(none.answer, /^Known to allow glm-5\.4 with nobody there: Vercel Token Pass/); assert.match(none.next.find((n: any) => n.who === "person").do, /after the answer/);
});
test("what isn't held is said, never dropped; a name that could be two is never guessed", () => {
  assert.match(can({ model: "glm-5.4", owned_tiers: ["ChatGPT", "Foo Max"] }).answer, /ChatGPT doesn't have it.*Not held here, so not counted: Foo Max\./);
  assert.deepEqual(modelSaid(R, "Opus 5.6"), ["anthropic/claude-opus-5-6"]); assert.deepEqual(modelSaid(R, "nonsense"), []); assert.equal(can({ model: "claude" }).found, false); assert.match(can({ model: "opus" }).answer, /^That could be: /);
});
test("plans are found from what the programs here say, with nothing else taken, and never count as proof", async () => {
  const dir = mkdtempSync(join(tmpdir(), "routes-found-")), put = (n: string, body: string) => { writeFileSync(join(dir, n), `#!/bin/sh\n${body}\n`); chmodSync(join(dir, n), 0o755); }; mkdirSync(join(dir, "none"));
  put("claude", `echo '{"loggedIn":true,"email":"me@secret.example","orgName":"Secret","subscriptionType":"ultra"}'`); put("codex", "echo 'Logged in using ChatGPT' >&2"); put("opencode", "printf '●  OpenCode Go \\033[90mapi\\033[0m\\n●  OpenAI api\\n'");
  const path = `${dir}:/usr/bin:/bin`, f = await look(R, path); assert.deepEqual(f, [{ tier: "anthropic-claude-ultra", by: "Claude Code" }, { tier: "plan:openai-chatgpt", by: "Codex" }, { tier: "plan:opencode-go", by: "OpenCode" }]);
  const x = askWith(R, "can_i_use", { model: "glm-5.4", unattended: true }, { tiers: [], met: [], found: f }).result as any; assert.match(x.answer, /^Counted as yours: Claude Ultra \(signed in, in Claude Code\), ChatGPT \(signed in, in Codex\) and OpenCode Go \(signed in, in OpenCode\)\. None of your plans/); assert.ok(!JSON.stringify(x).toLowerCase().includes("secret")); assert.equal(x.found_on_this_machine.length, 3); assert.deepEqual(x.your_plans_without_it, ["ChatGPT", "Claude Ultra"]); assert.equal(x.your_plans.length, 1);
  const s = askWith(R, "can_i_use", { model: "glm-5.4", unattended: true }, { tiers: ["opencode-go-plus"], met: [], found: f }).result as any; assert.match(s.answer, /^Counted as yours: OpenCode Go Plus \(you saved it\), Claude Ultra \(signed in/); assert.deepEqual(s.plans_from_this_machine, ["OpenCode Go Plus"]); assert.ok(JSON.stringify(s).length < 3500);
  assert.equal((askWith(R, "check_use", { model: "glm-5.4" }, { tiers: [], met: [], found: f }).result as any).routes.some((r: any) => r.tiers.some((t: any) => t.owned)), false);
  assert.deepEqual(add(R, ["opencode-go-plus"], f).map((y) => y.tier), ["anthropic-claude-ultra", "plan:openai-chatgpt"]);
  put("claude", "echo '{\"loggedIn\":false}'"); put("codex", "echo 'Logged in using an API key - sk-x' >&2"); put("opencode", "exec sleep 30"); const t = Date.now(); assert.deepEqual(await look(R, path, 400), []); assert.ok(Date.now() - t < 3000);
  put("claude", `echo '{"loggedIn":true,"subscriptionType":"brand_new"}'`); assert.deepEqual(await look(R, path, 400), []); assert.deepEqual(await look(R, join(dir, "none")), []);
  process.env.ROUTES_LOOK = "off"; assert.deepEqual(await look(R, path), []); delete process.env.ROUTES_LOOK; assert.deepEqual(heldPlans(R, ["plan:nope", "nope"]), []);
});
