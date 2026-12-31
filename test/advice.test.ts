// What is worth knowing: plain sums over what was seen and published. Every case here is made up, against the kept copy of the registry.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { advise, at, gathers, peak, whole, type Hit, type Known, type Reading } from "../src/advice.ts";
import { history, historyFile, news, quiet, setQuiet } from "../src/history.ts";
import { Routes, type Registry } from "../src/index.ts";
import { fileLedger } from "../src/ledger.ts";
import { paceOf, span } from "../src/signals.ts";

process.env.ROUTES_HOME = mkdtempSync("/tmp/routes-advice-");
const reg = JSON.parse(readFileSync(new URL("./held/v2/registry.json", import.meta.url), "utf8")) as Registry, D = 864e5, H = 36e5, NOW = Date.parse("2027-03-10T12:00:00Z"), iso = (t: number) => new Date(t).toISOString();
const R = (now = NOW, r = reg) => new Routes(r, new Date(now)), kinds = (k: Known, tiers = ["anthropic-claude-max"], r = R()) => advise(r, tiers, k).map((a) => a.kind);
const left = (plan: string, used: number, ends: number, window = "week", seen = NOW - 6e4) => ({ [plan]: { meters: [{ window, used, resets: iso(ends) }], at: iso(seen) } });
/** So many whole weeks before now, each with its fullest look. */
const weeks = (plan: string, l: number[], five = 0.1): Reading[] => l.flatMap((most, i) => { const ends = NOW - (l.length - i) * 7 * D + 2 * D; return [{ t: ends - 3 * D, plan, window: "week", used: most / 2, resets: ends }, { t: ends - D, plan, window: "week", used: most, resets: ends }, { t: ends - D, plan, window: "5 hours", used: five, resets: ends - D + 2 * H }]; });

test("a pace is told only when it matters: it must run out well before it starts again, and be fresh", () => {
  const go = (used: number, days: number, seen?: number) => advise(R(), ["anthropic-claude-max"], { left: left("anthropic-claude", used, NOW + days * D, "week", seen) }).find((a) => a.kind === "pace");
  const a = go(0.7, 3.5)!; assert.match(a.say, /this week of Claude Max will be used up/); assert.equal(a.until, iso(NOW + 3.5 * D)); assert.match(a.rests_on, /70% used/); assert.equal(go(0.5, 3.5), undefined, "just enough"); assert.equal(go(0.1, 6.9), undefined, "too soon to say"); assert.equal(go(1, 3), undefined, "it is out, which is told elsewhere"); assert.equal(go(0.7, 3.5, NOW - 9 * H), undefined, "an old look");
  assert.equal(Math.round(paceOf([{ window: "week", used: 0.7, resets: iso(NOW + 3.5 * D) }], NOW)!.out_at / H), Math.round((NOW + 1.5 * D) / H)); assert.equal(span("5 hours"), 5 * H); assert.equal(span("tokens"), undefined);
  const both = advise(R(), ["anthropic-claude-max", "openai-chatgpt-plus"], { left: { ...left("anthropic-claude", 0.7, NOW + 3.5 * D), ...left("openai-chatgpt", 0.2, NOW + 3 * D) } }).find((x) => x.kind === "pace")!; assert.match(both.do!, /ChatGPT Plus has 80% left/);
});
test("what goes unused is told near the end of a week, and never of five hours", () => {
  assert.ok(kinds({ left: left("anthropic-claude", 0.3, NOW + D) }).includes("unused")); assert.ok(!kinds({ left: left("anthropic-claude", 0.3, NOW + 4 * D) }).includes("unused")); assert.ok(!kinds({ left: left("anthropic-claude", 0.7, NOW + D) }).includes("unused")); assert.ok(!kinds({ left: left("anthropic-claude", 0.1, NOW + H, "5 hours") }).includes("unused"));
});
test("busy hours are the company's own, in UTC, and end where they should", () => {
  const wed = Date.parse("2027-03-10T07:00:00Z"), p = peak("Mon-Fri 06:00-10:00", wed)!; assert.ok(p.now); assert.equal(iso(p.to), "2027-03-10T10:00:00.000Z"); const twice = "Mon-Fri 01:00-04:00, Mon-Fri 06:00-10:00", between = peak(twice, Date.parse("2027-03-10T05:00:00Z"))!; assert.ok(!between.now); assert.equal(iso(between.from), "2027-03-10T06:00:00.000Z"); assert.ok(peak(twice, Date.parse("2027-03-10T02:00:00Z"))!.now); assert.equal(iso(peak("Mon-Sun 00:00-16:00", Date.parse("2027-03-14T17:00:00Z"))!.from), "2027-03-15T00:00:00.000Z"); const fri = peak("Mon-Fri 06:00-10:00", Date.parse("2027-03-12T11:00:00Z"))!; assert.ok(!fri.now); assert.equal(iso(fri.from), "2027-03-15T06:00:00.000Z"); assert.equal(iso(peak("Fri-Mon 22:00-02:00", Date.parse("2027-03-13T01:00:00Z"))!.to), "2027-03-13T02:00:00.000Z"); assert.equal(peak("in the morning", wed), undefined);
  const a = advise(R(wed), ["zai-glm-coding-pro"]).find((x) => x.kind === "hours")!; assert.match(a.say, /in its busy hours/); assert.ok(a.source && a.read); assert.match(advise(R(), ["zai-glm-coding-pro"]).find((x) => x.kind === "hours")!.say, /counts half now/);
});
test("an offer is told while it holds, with its page", () => { const a = advise(R(Date.parse("2026-12-30T12:00:00Z")), ["anthropic-claude-max"]).find((x) => x.kind === "offer")!; assert.match(a.say, /counts half/); assert.ok(a.source?.startsWith("https://")); assert.ok(!kinds({}).includes("offer"), "it is over by March"); });
test("a smaller size is named only from three whole weeks, where every window would have held, and never after it ran out", () => {
  const r = weeks("anthropic-claude", [0.1, 0.12, 0.08]), a = advise(R(), ["anthropic-claude-max"], { readings: r }).find((x) => x.kind === "smaller")!; assert.match(a.say, /Pro, at \$20 a month in place of \$100/); assert.match(a.say, /60% of it/); assert.match(a.rests_on, /3 whole weeks/);
  assert.ok(!kinds({ readings: weeks("anthropic-claude", [0.1, 0.12]) }).includes("smaller")); assert.ok(!kinds({ readings: weeks("anthropic-claude", [0.1, 0.19, 0.1]) }).includes("smaller"), "95% of it is too near"); assert.ok(!kinds({ readings: weeks("anthropic-claude", [0.1, 0.1, 0.1], 0.5) }).includes("smaller"), "its five hours would have run out"); assert.ok(!kinds({ readings: r, hits: [{ t: NOW - D, plan: "anthropic-claude", why: "limit" }] }).includes("smaller"));
  assert.ok(!kinds({ readings: r.filter((x) => x.window === "week") }).includes("smaller"), "its five hours were never seen"); assert.ok(kinds({ readings: weeks("anthropic-claude", [0.02, 0, 0.04]) }).includes("hardly_used"));
  // The same weeks, under an offer by which use counted half.
  const o = structuredClone(reg); o.plans.find((p) => p.id === "anthropic-claude")!.offers = [{ id: "x", text: "Half.", from: "2027-02-10", until: "2027-03-09", multiplier: 0.5, source: "https://claude.com", read: "2027-02-10" }]; assert.ok(!kinds({ readings: r }, undefined, R(NOW, o)).includes("smaller"));
});
test("times gather only when they really do", () => {
  const h = (hours: number[]): Hit[] => hours.map((x, i) => ({ t: new Date(new Date(NOW - (i + 1) * 2 * D).setHours(x, 10)).getTime(), plan: "openai-chatgpt", why: "limit" as const }));
  const say = (l: Hit[]) => advise(R(), ["openai-chatgpt-plus"], { hits: l }).find((a) => a.kind === "runs_out")?.say ?? ""; assert.match(say(h([14, 15, 14, 16])), /4 times in the last four weeks, mostly between 13:00 and 17:00/); assert.doesNotMatch(say(h([2, 9, 15, 21])), /mostly/); assert.equal(say(h([14, 15])), ""); assert.equal(gathers([1, 2, 3, 4].map((m) => NOW + m * 6e4)), undefined, "all on one day");
});
test("nothing is said of a plan that isn't theirs, nor of what they don't want to hear", () => { const k: Known = { left: left("anthropic-claude", 0.7, NOW + 3.5 * D) }; assert.deepEqual(kinds(k, ["openai-chatgpt-plus"]), []); assert.ok(!kinds({ ...k, off: ["pace"] }).includes("pace")); assert.doesNotMatch(JSON.stringify(advise(R(), ["anthropic-claude-max", "zai-glm-coding-pro"], k)), /\b(best|cheapest|recommend|winner)\b/i); });
test("a history is kept of what changed and no more, stands a broken line, and stops when its owner says so", () => {
  let nth = 0; const l = fileLedger(), now = Date.now(), put = (used: number, ends = now + 3 * D) => l.change((s) => { s.left["anthropic-claude"] = { meters: [{ window: "week", used, resets: iso(ends) }], at: iso(now + nth++ * 1000) }; });
  put(0.1); put(0.101); put(0.105); put(0.13); put(0.13, now + 10 * D); l.change((s) => { s.out["anthropic-claude"] = { until: iso(now + H), why: "limit" }; }); l.change((s) => { s.out["anthropic-claude"] = { until: iso(now + 2 * H), why: "limit" }; });
  writeFileSync(historyFile(), `${readFileSync(historyFile(), "utf8")}broken\n["u",1]\n`); const h = history(); assert.deepEqual(h.readings.map((x) => x.used), [0.1, 0.13, 0.13]); assert.equal(h.hits.length, 1, "one stop is told once"); assert.doesNotMatch(readFileSync(historyFile(), "utf8"), /\/(tmp|home)\//);
  // Small steps add up, though none is large by itself.
  const s = (u: number) => ({ version: 1 as const, out: {}, left: { p: { meters: [{ window: "week", used: u, resets: iso(now + D) }], at: iso(now + u * 1e6) } }, seen: {}, kinds: {}, spent: {} }); let n = 0; for (let u = 0; u < 0.5; u += 0.01) n += news(s(u), s(u + 0.01)).length; assert.ok(n >= 23 && n <= 26, `${n}`);
  setQuiet(["all"]); const size = readFileSync(historyFile(), "utf8").length; put(0.5); assert.equal(readFileSync(historyFile(), "utf8").length, size); setQuiet([]); assert.deepEqual(quiet(), []);
  assert.equal(whole([{ t: 1, plan: "p", window: "week", used: 0.2, resets: 1000 }, { t: 2, plan: "p", window: "week", used: 0.4, resets: 2000 }], NOW)[0]!.most, 0.4); assert.match(at(NOW + H, NOW), /^at \d\d:\d\d today$/);
});
test("every busy spell that is held can be read by the program that speaks of it", () => {
  let n = 0; for (const p of JSON.parse(readFileSync(new URL("../v2/registry.json", import.meta.url), "utf8")).plans) { const q = p.allowance?.quiet_hours; if (q) { n++; assert.ok(peak(q.peak_utc, Date.now()), p.id); assert.ok(q.multiplier > 0 && q.multiplier < 1, p.id); } } assert.ok(n >= 4);
  const live = (t: string) => new Routes(JSON.parse(readFileSync(new URL("../v2/registry.json", import.meta.url), "utf8")) as Registry, new Date(t));
  assert.match(advise(live("2027-01-04T11:00:00Z"), ["stepfun-flash-pro"]).find((x) => x.kind === "hours")!.say, /step-5 and deepseek-v4\.1-flash count half now/); assert.match(advise(live("2027-01-04T17:00:00Z"), ["xiaomi-token-pro"]).find((x) => x.kind === "hours")!.say, /counts 20% less now/);
});
