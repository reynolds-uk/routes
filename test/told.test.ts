// A person isn't asked what a program on their machine can say: what is left, the size of the plan, and whether it can go on past the plan for money.
import { later } from "./held/use.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { SAYS, sized } from "../src/found.ts";
import { Routes, type Registry } from "../src/index.ts";
import type { State } from "../src/ledger.ts";
import { known, TELLS } from "../src/mine.ts";
import { goesOn, meters } from "../src/signals.ts";

const LIVE = new Routes(JSON.parse(readFileSync(new URL("../v2/registry.json", import.meta.url), "utf8")) as Registry), T = Date.parse("2026-12-31T09:00:00Z"), at = (min: number) => new Date(T + min * 6e4).toISOString();
/** As the real Claude Code 2.1.358 gave it, with its company's server played by ours. */
const usage = (on: boolean | null) => ({ session: { total_cost_usd: 0 }, rate_limits: { limits: [{ kind: "session", group: "session", percent: 29, resets_at: at(180), scope: null, severity: "normal", is_active: true }, { kind: "weekly_all", group: "weekly", percent: 41, resets_at: at(3600), scope: null, severity: "normal", is_active: false }, { kind: "weekly_scoped", group: "weekly", percent: 90, resets_at: at(3600), scope: { model: { display_name: "Opus" }, surface: null }, severity: "warning", is_active: false }], ...(on === null ? {} : { extra_usage: { is_enabled: on, monthly_limit: null, used_credits: null, utilization: null } }) } });

test("what Claude Code says of itself is read: what is left of the plan, not of one model, and whether usage credits are on", () => {
  assert.deepEqual(meters(usage(false), T), [{ window: "5 hours", used: 0.29, resets: at(180) }, { window: "week", used: 0.41, resets: at(3600) }]); assert.equal(goesOn(usage(false)), false); assert.equal(goesOn(usage(true)), true); assert.equal(goesOn(usage(null)), undefined, "not said is not known"); assert.equal(goesOn({ rate_limits: null }), undefined); assert.deepEqual(meters({ rate_limits: null }, T), []);
});
test("what Codex says of bought credits is read, and silence is never taken for none", () => {
  const c = (credits: unknown) => ({ rateLimits: { primary: { usedPercent: 38, windowDurationMins: 300, resetsAt: T / 1000 }, credits } }); assert.equal(goesOn(c({ hasCredits: false, unlimited: false, balance: "0" })), false); assert.equal(goesOn(c({ hasCredits: true, unlimited: false, balance: "40" })), true); assert.equal(goesOn(c({ hasCredits: false, unlimited: true })), true); for (const x of [c(null), c({}), {}, null, "no"]) assert.equal(goesOn(x), undefined);
});
test("the size of a plan is the program's own: Max and Ultra are told apart, and an older program that can't isn't guessed for", () => {
  const read = (o: object) => SAYS.find((s) => s.by === "Claude Code")!.read(JSON.stringify({ loggedIn: true, ...o }), LIVE); assert.deepEqual(read({ subscriptionType: "max", planTier: "max_20x" }), ["anthropic-claude-ultra"]); assert.deepEqual(read({ subscriptionType: "max", planTier: "max_5x" }), ["anthropic-claude-max"]); assert.deepEqual(read({ subscriptionType: "pro", planTier: "pro" }), ["anthropic-claude-pro"]);
  for (const o of [{ subscriptionType: "max" }, { subscriptionType: "max", planTier: "max_other" }]) assert.deepEqual(read(o), ["plan:anthropic-claude"], "it may be either"); assert.deepEqual(read({ loggedIn: false, subscriptionType: "max", planTier: "max_20x" }), []);
  const f = [{ tier: "plan:openai-chatgpt", by: "Codex" }]; assert.equal(sized(f, "plus")[0]!.tier, "openai-chatgpt-plus"); assert.equal(sized(f, "prolite")[0]!.tier, "openai-chatgpt-pro"); for (const s of [undefined, "team", "unknown"]) assert.equal(sized(f, s)[0]!.tier, "plan:openai-chatgpt");
});
test("a program's own word stands in for a question for an hour, and wins over an older yes. It is never saved as the owner's", () => {
  const s = (on: boolean, min: number): State => ({ version: 1, out: {}, left: {}, seen: {}, kinds: {}, spent: {}, told: { "anthropic-claude": { on, at: at(min) } } }), code = TELLS["anthropic-claude"]!;
  assert.deepEqual(known({ tiers: [], met: [] }, s(false, -5), T).met, [code]); assert.deepEqual(known({ tiers: [], met: [] }, s(false, -61), T).met, [], "old news settles nothing"); assert.deepEqual(known({ tiers: [], met: [code, "x"] }, s(true, -5), T).met, ["x"], "they said off once, and it is on now"); assert.deepEqual(known({ tiers: [], met: [code] }, s(true, -61), T).met, [code]);
  for (const [p, c] of Object.entries(TELLS)) assert.ok(LIVE.registry.plans.find((x) => x.id === p)!.routes.some((r) => r.spending.prevent?.some((y) => y.code === c) || r.spending.needs?.includes(c)), `${p}: ${c}`);
});

const box = (claude: object | undefined, credits: boolean) => {
  const d = mkdtempSync(join(tmpdir(), "routes-told-")), bin = join(d, "bin"), home = join(d, "home"); mkdirSync(bin); mkdirSync(home); const put = (n: string, b: string) => { writeFileSync(join(bin, n), b); chmodSync(join(bin, n), 0o755); };
  put("claude", `#!/bin/sh\necho "$@" >> "${d}/asked"; env >> "${d}/env"\nif [ "$1" = auth ]; then echo '{"loggedIn":true,"subscriptionType":"max","planTier":"max_20x"}'; exit 0; fi\n${claude ? `echo '${JSON.stringify({ type: "assistant", usage_report: claude })}'` : "echo 'error: unknown option' >&2; exit 1"}\n`);
  put("codex", `#!/usr/bin/env node\nif (process.argv[2] === "login") { console.log("Logged in using ChatGPT"); process.exit(0); }\nrequire("node:readline").createInterface({ input: process.stdin }).on("line", (l) => { const m = JSON.parse(l); if (m.id === 1) console.log('{"id":1,"result":{}}'); if (m.id === 2) console.log(JSON.stringify({ id: 2, result: { ordinaryUsageAllowed: true, rateLimits: { planType: "plus", credits: { hasCredits: ${credits}, unlimited: false, balance: "0" }, primary: { usedPercent: 38, windowDurationMins: 300, resetsAt: Math.round(Date.now() / 1000) + 9000 } } } })); });\n`);
  const run = (...a: string[]) => spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", fileURLToPath(new URL("../src/cli.ts", import.meta.url)), ...a], { encoding: "utf8", timeout: 30_000, env: { PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: home, ROUTES_HOME: join(home, ".routes"), ROUTES_ADDRESS: "off", ROUTES_SEED: later, ANTHROPIC_AUTH_TOKEN: "do-not-pass-on" } });
  const file = (f: string) => existsSync(join(d, f)) ? readFileSync(join(d, f), "utf8") : ""; return { run, file };
};
const fresh = (on: boolean) => { const u = usage(on) as any; for (const l of u.rate_limits.limits) l.resets_at = new Date(Date.now() + 36e5 * 5).toISOString(); return u; };
test("routes now asks the programs and not the person: nothing to pay is a plain answer", () => {
  const b = box(fresh(false), false), x = b.run("now"); assert.equal(x.status, 0, x.stderr); assert.match(x.stdout, /Codex +yes +ChatGPT Plus\. OpenAI says it may be used now/); assert.match(x.stdout, /Claude Code +likely +Claude Ultra\. 59% of the week is left/); assert.doesNotMatch(x.stdout, /\?|may cost/, "no question is put");
  assert.match(b.file("asked"), /-p \/usage --output-format stream-json --verbose --no-session-persistence --safe-mode/); assert.equal(b.file("env").split("\n").filter((l) => l.startsWith("ROUTES_LISTEN=off")).length, 1); assert.equal(b.file("home/.routes/mine.json"), "", "nothing is written down as said by the owner");
  const j = JSON.parse(b.run("now", "--json").stdout); for (const w of j.workers) { assert.equal(w.goes_on, "no", w.program); assert.equal(w.settle, undefined); } const m = JSON.parse(b.run("mine", "--json").stdout); assert.deepEqual(m.can.find((c: any) => c.id === "no_extra").ways.map((w: any) => w.answer), ["yes", "yes"]);
});
test("where paying for more is on, that is said as it is, and it isn't called open for a job that may not cost extra", () => {
  const b = box(fresh(true), true), x = b.run("now"); assert.equal(x.status, 3); assert.match(x.stdout.replace(/\s+/g, " "), /Claude Code may cost Claude Ultra\. 59% of the week is left\. Past its limit it goes on, and costs extra: usage credits are on\./); assert.match(x.stdout.replace(/\s+/g, " "), /the account holds bought credits/); assert.match(x.stdout, /routes now --may-spend/); assert.doesNotMatch(x.stdout, /routes now --ask/, "it is known, so there is nothing to say");
  assert.equal(b.run("now", "--may-spend").status, 0); assert.ok(JSON.parse(b.run("now", "--json").stdout).workers.every((w: any) => w.goes_on === "yes" && w.can === "check"));
});
test("a Claude Code too old to say is told as that, with where to look, and nothing is made up for it", () => {
  const b = box(undefined, false), x = b.run("now", "claude"); assert.equal(x.status, 3); assert.match(x.stdout.replace(/\s+/g, " "), /unless you have turned on paying for more\. Claude Code doesn't say\. To look: https:\/\/claude\.ai\/settings\/usage/); assert.match(x.stdout, /routes now --ask/); assert.equal(JSON.parse(b.run("now", "--json").stdout).workers.find((w: any) => w.program === "claude-code").goes_on, undefined);
});
test("Claude Code's size is from when its owner signed in: that is said, and the owner's own word wins", () => {
  const b = box(fresh(false), false), flat = (s: string) => s.replace(/\s+/g, " "), one = () => JSON.parse(b.run("now", "--json").stdout).workers as any[], is = (id: string) => one().find((w) => w.program === id);
  assert.match(flat(b.run("now").stdout), /Claude Ultra is what Claude Code took down when you signed in to it\. If you have changed plan since, say so: routes mine/); assert.equal(is("claude-code").size_from, "sign_in"); assert.equal(is("codex").size_from, undefined, "Codex says its size each time");
  assert.match(flat(b.run("mine").stdout), /Whether it is still Claude Ultra\. Claude Code took that down/);
  const said = b.run("mine", "add", "Claude Max"); assert.equal(said.status, 0); assert.match(said.stdout, /Claude Max +\$100 a month/); assert.ok(said.stdout.split("\n").length < 12, "a small change gets a short answer"); assert.doesNotMatch(b.run("mine").stdout, /mine add "Claude/, "no plan is put forward as an example"); const c = is("claude-code"); assert.equal(c.plan_name, "Claude Max"); assert.equal(c.size_from, undefined); assert.doesNotMatch(b.run("now").stdout, /took down/);
  const m = flat(b.run("mine").stdout); assert.match(m, /Why Claude Code says Claude Ultra, where you said Claude Max\. Yours is used\./); assert.doesNotMatch(m, /Which size is right/);
});
