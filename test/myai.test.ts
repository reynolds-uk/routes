// My AI: one answer about everything a person pays for, that never says more than is known and never works anything out twice.
import "./held/use.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Routes, type Registry } from "../src/index.ts";
import { askWith } from "../src/mine.ts";
import { myAi, type Can } from "../src/myai.ts";
import { myLines } from "../src/mylines.ts";
import { runTool } from "../src/tools.ts";

const load = (f: string): Registry => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8")), R = new Routes(load("./held/v2/registry.json"), new Date("2026-12-30T12:00:00Z")), LIVE = new Routes(load("../v2/registry.json"));
const way = (x: ReturnType<typeof myAi>, q: Can["id"], plan: string) => x.can.find((c) => c.id === q)!.ways.find((w) => w.plan === plan)!;

test("it says what is held, what it costs, what each plan allows, and why not where it doesn't", () => {
  const x = myAi(R, ["opencode-go-plus", "openai-chatgpt-plus", "anthropic-claude-max"]);
  assert.equal(x.cost.month, 160); assert.equal(x.cost.at_least, false); assert.deepEqual(x.plans.map((p) => p.name).sort(), ["ChatGPT Plus", "Claude Max", "OpenCode Go Plus"]); assert.match(x.answer, /^3 plans\. \$160 a month at list price, before tax\./);
  assert.equal(way(x, "overnight", "openai-chatgpt").answer, "yes"); assert.equal(way(x, "overnight", "openai-chatgpt").in, "Codex"); assert.equal(way(x, "overnight", "anthropic-claude").answer, "once_set"); assert.equal(way(x, "overnight", "opencode-go").answer, "not_known");
  assert.equal(way(x, "own_program", "anthropic-claude").answer, "no"); assert.ok(way(x, "own_program", "anthropic-claude").say!.length > 20 && way(x, "own_program", "anthropic-claude").source);
  assert.equal(way(x, "no_extra", "opencode-go").answer, "once_set"); assert.ok(way(x, "no_extra", "opencode-go").settle!.some((s) => s.code === "set:opencode-use-balance-off" && s.where)); assert.ok(x.settle.some((s) => s.code === "set:opencode-use-balance-off" && s.for.includes("OpenCode Go Plus")));
  for (const c of x.can) for (const w of c.ways) { assert.ok(w.answer !== "no" || w.say, `${c.id} ${w.plan}: a no with no reason`); assert.ok(w.answer !== "not_known" || (w.say && !w.ready), `${c.id} ${w.plan}`); }
});
test("allowed, signed in, what is left and ready are four things: none is ever taken for another", () => {
  const bare = way(myAi(R, ["openai-chatgpt-plus"]), "agent", "openai-chatgpt"); assert.equal(bare.answer, "yes"); assert.equal(bare.ready!.is, "not_yet"); assert.equal(bare.ready!.missing.length, 2);
  const found = [{ tier: "plan:openai-chatgpt", by: "Codex" }], left = [{ plan: "openai-chatgpt", left: 0.4, window: "5 hours" }]; let x = myAi(R, ["openai-chatgpt-plus"], { found });
  assert.equal(x.plans[0]!.signed_in.by, "Codex"); assert.equal(way(x, "agent", "openai-chatgpt").ready!.is, "not_yet", "signed in isn't enough: nothing says what is left"); x = myAi(R, ["openai-chatgpt-plus"], { found, left });
  assert.equal(way(x, "agent", "openai-chatgpt").ready!.is, "likely", "a percentage isn't permission"); assert.match(myLines(x, { colour: false, width: 90 }), /Looks ready/); assert.doesNotMatch(myLines(x, { colour: false, width: 90 }), /  Ready now/); assert.equal(x.plans[0]!.left.left, 0.4);
  assert.equal(way(myAi(R, ["openai-chatgpt-plus"], { found, left: [{ ...left[0]!, may: true }] }), "agent", "openai-chatgpt").ready!.is, "yes"); assert.equal(way(myAi(R, ["openai-chatgpt-plus"], { found, left: [{ ...left[0]!, may: false }] }), "agent", "openai-chatgpt").ready!.is, "no"); x = myAi(R, ["openai-chatgpt-plus"], { found, left: [{ plan: "openai-chatgpt", out_until: "2026-12-30T18:00:00Z" }] });
  assert.equal(way(x, "agent", "openai-chatgpt").ready!.is, "no"); assert.equal(way(x, "agent", "openai-chatgpt").answer, "yes", "used up isn't forbidden"); assert.ok(!way(x, "own_program", "anthropic-claude"));
  assert.ok(myAi(R, ["anthropic-claude-max"], { found: [{ tier: "anthropic-claude-ultra", by: "Claude Code" }] }).not_known.some((n) => /Claude Code says Claude Ultra, where you said Claude Max\. Yours is used\./.test(n)));
  assert.ok(myAi(R, ["openai-chatgpt-plus"]).not_known.some((n) => /only to you, inside the app/.test(n)), "the chat apps' own limits are never claimed");
});
test("a plan whose size isn't known is told as that, and its price is never made up", () => {
  const x = myAi(R, ["opencode-go-plus"], { found: [{ tier: "plan:openai-chatgpt", by: "Codex" }] }), p = x.plans.find((y) => y.plan === "openai-chatgpt")!;
  assert.equal(p.size_known, false); assert.equal(p.price, undefined); assert.equal(p.counted, "signed_in"); assert.equal(x.cost.at_least, true); assert.match(x.cost.say, /not counting ChatGPT/); assert.equal(x.cost.month, 40);
});
test("what is paid for twice is counted, and nobody is told what to drop", () => {
  const x = myAi(R, ["opencode-go-plus", "ollama-pro", "vercel-token-pass"]); assert.ok(x.twice.length); for (const t of x.twice) { assert.equal(t.models.length, t.shared); assert.ok(t.shared <= Math.min(...t.of)); }
  assert.doesNotMatch(JSON.stringify(x), /\b(?:cancel|drop|should|recommend|best|cheaper)\b/i); assert.deepEqual(myAi(R, ["opencode-go-plus"]).twice, []);
});
test("every plan and size held gives an answer, and each agrees with the engine's own", () => {
  for (const r of [R, LIVE]) for (const p of r.registry.plans) for (const t of p.tiers) {
    const x = myAi(r, [t.id]); assert.equal(x.plans.length, 1); assert.equal(x.can.length, 7); assert.doesNotMatch(JSON.stringify(x), /undefined|NaN|\[object/); assert.doesNotMatch(myLines(x, { colour: false, width: 80 }), /undefined|NaN|\[object/);
    for (const [q, need] of [["overnight", { unattended: true, business: false }], ["own_program", { application: "custom", unattended: false, business: false }]] as const) {
      const w = way(x, q, p.id); if (w.answer !== "yes" && w.answer !== "once_set") continue; const app = q === "own_program" ? ["custom"] : [...new Set(p.routes.flatMap((y) => y.tools.names ?? [])), "another"];
      assert.ok(app.some((application) => { const a = r.one(w.route!, { ...need, application, have: ["use:personal"], mine: [{ tier: t.id }] })!; return a.status !== "incompatible" && a.status !== "uncertain"; }), `${t.id} ${q}: said to be allowed, and the engine doesn't say so`);
    }
  }
});
test("a way in that only some sizes have is never told to the others", () => {
  // What we hold of Google today, judged on the day it was last read, so that this tests the rule and not the age of the facts.
  const g = LIVE.registry.plans.find((p) => p.tiers.some((t) => t.id === "google-ai-pro"))!, last = [...JSON.stringify(g).matchAll(/"read":"([\d-]+)"/g)].map((m) => m[1]!).sort().at(-1)!, r = new Routes({ ...LIVE.registry, looks: {} }, new Date(last));
  const plus = myAi(r, ["google-ai-plus"]), pro = myAi(r, ["google-ai-pro"]); assert.ok(plus.plans[0]!.models < pro.plans[0]!.models);
  const ask = (tier: string) => runTool(r, "can_i_use", { model: "gemini-4-neon", unattended: false, business: false, owned_tiers: [tier] }).result as any; assert.equal(ask("google-ai-pro").can, "yes"); assert.notEqual(ask("google-ai-plus").can, "yes"); assert.match(ask("google-ai-plus").answer, /only for Pro/i);
});
test("one source for all: the AI's question, the command line and the lines on a screen come from the same answer", () => {
  const mine = { tiers: ["opencode-go-plus"], met: ["set:opencode-use-balance-off"], found: [{ tier: "plan:openai-chatgpt", by: "Codex" }] }, x = askWith(R, "my_ai", {}, mine).result as any; assert.equal(x.plans.length, 2); assert.equal(way(x, "no_extra", "opencode-go").answer, "yes", "what was settled before isn't asked again");
  assert.deepEqual((runTool(R, "start_here", { owned_tiers: ["OpenCode Go Plus"] }).result as any).can, (runTool(R, "my_ai", { owned_tiers: ["OpenCode Go Plus"] }).result as any).can, "its old name still answers");
  const none = runTool(R, "my_ai", {}).result as any; assert.equal(none.plans_held.length, R.registry.plans.length); assert.match(none.next[0].do, /pay for/); const odd = runTool(R, "my_ai", { owned_tiers: ["Nonsense Pro", "OpenCode Go"] }).result as any; assert.deepEqual(odd.not_recognised, ["Nonsense Pro"]);
  const l = myLines(x, { colour: false, width: 80 }); for (const w of ["What you have", "What you can do", "nobody there", "Not known", "signed in (Codex)"]) assert.ok(l.includes(w), w); assert.ok(l.split("\n").every((y) => y.length <= 96), l.split("\n").find((y) => y.length > 96));
});
