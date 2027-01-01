// The open protocol, against a small agent of our own that speaks it. Whole jobs with the real programs are in tools/real.ts.
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { clean, converse, type Side } from "../src/acp.ts";
import { AGENTS, SPEAKING, type Agent } from "../src/agents.ts";
import { page, TASK, writePage, type Left } from "../src/handover.ts";
import { addPlug, comes, dropPlug, plug, speaks, type Plug } from "../src/plugs.ts";
import { keys } from "../src/window.ts";

const FAKE = `#!/usr/bin/env node
const how = process.argv[2], put = (o) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...o }) + "\\n"), say = (update) => put({ method: "session/update", params: { sessionId: "s1", update } }), text = (t) => say({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: t } });
let prompt; require("readline").createInterface({ input: process.stdin }).on("line", (l) => { const m = JSON.parse(l);
  if (m.method === "initialize") return put({ id: m.id, result: { protocolVersion: how === "newer" ? 2 : 1, agentCapabilities: {} } });
  if (m.method === "session/new") return how === "signed_out" ? put({ id: m.id, error: { code: -32000, message: "Authentication required" } }) : put({ id: m.id, result: { sessionId: "s1", configOptions: [{ id: "model", category: "model", type: "select", options: [{ name: "Ours", options: [{ value: "ours/big", name: "Big" }] }] }] } });
  if (m.method === "session/set_config_option") { text("model " + m.params.value + ". "); return put({ id: m.id, result: { configOptions: [] } }); }
  if (m.method === "session/cancel") return prompt && put({ id: prompt, result: { stopReason: "cancelled" } });
  if (m.method === "session/prompt") { prompt = m.id;
    if (how === "limit") return put({ id: m.id, error: { code: -32603, message: "Internal error", data: "Usage limit reached. It resets in 2 hours." } });
    if (how === "quiet") return text("Thinking.");
    if (how === "retries") return text("Model request failed; retrying (attempt 2) in 1s. rate_limit 429 Usage limit reached. It resets in 2 hours.");
    if (how === "slow") { say({ sessionUpdate: "tool_call", toolCallId: "t", title: "npm test", status: "in_progress" }); return setTimeout(() => { say({ sessionUpdate: "tool_call_update", toolCallId: "t", status: "completed" }); text("ok"); put({ id: m.id, result: { stopReason: "end_turn" } }); }, 700); }
    say({ sessionUpdate: "tool_call", toolCallId: "t", title: "\\u001b[31mrm\\u001b[0m -rf build", status: "pending" }); put({ id: 90, method: "fs/read_text_file", params: { path: "/etc/passwd" } });
    return put({ id: 91, method: "session/request_permission", params: { sessionId: "s1", toolCall: { toolCallId: "t", title: "Shell", rawInput: { command: "rm -rf build" } }, options: [{ optionId: "x", name: "reject_once", kind: "reject_once" }, { optionId: "z", name: "Always", kind: "allow_always" }, { optionId: "o", name: "allow_once", kind: "allow_once" }] } }); }
  if (m.id === 90) return text("file: " + (m.error ? "refused" : "given") + ". ");
  if (m.id === 91) { text(JSON.stringify(m.result.outcome)); return put({ id: prompt, result: { stopReason: "end_turn" } }); }
}); if (how === "quiet") setInterval(() => {}, 1e4);`;
const dir = mkdtempSync("/tmp/routes-acp-"), bin = join(dir, "bin"); mkdirSync(bin); writeFileSync(join(bin, "faker"), FAKE); chmodSync(join(bin, "faker"), 0o755); process.env.ROUTES_HOME = join(dir, ".routes");
const a = (how: string): Agent => ({ id: "goose", name: "Faker", command: "faker", args: [how], site: "https://example.com" });
async function go(how: string, more: Partial<Side> = {}) { const cwd = mkdtempSync(join(dir, "w-")), said: string[] = [], did: string[] = [], asked: string[] = [], r = await converse(a(how), "Tidy the build", { cwd, path: `${bin}:${process.env.PATH}`, say: (t) => { said.push(t); }, does: (t) => { did.push(t); }, allow: async (w, l) => { asked.push(w); return l.find((o) => o.kind === "allow_once")!.id; }, more: async () => "", ...more }); return { r, cwd, said: said.join(""), did, asked }; }

test("a job goes through, each thing asked for is put to the person whole, and nothing on this machine is handed out", async () => {
  const x = await go("job"); assert.equal(x.r.how, "done"); assert.deepEqual(x.asked, ["Shell\nrm -rf build"]); assert.match(x.said, /"optionId":"o"/); assert.match(x.said, /file: refused/); assert.deepEqual(x.did, ["rm -rf build"]);
  const no = await go("job", { allow: async () => undefined }); assert.match(no.said, /"optionId":"x"/, "with nobody to say yes, it is refused");
});
test("a limit is heard, the agent is shown to have stopped, and the words are kept in the project's own folder only", async () => {
  const x = await go("limit"); assert.equal(x.r.how, "ran_out"); assert.equal(x.r.why!.kind, "limit"); const h = JSON.parse(readFileSync(join(process.env.ROUTES_HOME!, "handovers", `${x.r.handover}.json`), "utf8")) as Left;
  assert.ok(h.proc?.pid && h.until); assert.throws(() => process.kill(h.proc!.pid, 0)); assert.ok(!JSON.stringify(h).includes("Tidy the build")); assert.ok(h.transcript!.startsWith(x.cwd)); assert.match(page(h), /> Tidy the build/);
});
test("silence is put to the person, but not while something it started is running", async () => {
  let n = 0; const x = await go("quiet", { patience: 200, quiet: async () => ++n > 1 }); assert.equal(x.r.how, "ran_out"); assert.equal(x.r.why!.kind, "stalled"); assert.equal(n, 2, "said to wait, it asks again later");
  let m = 0; const y = await go("slow", { patience: 200, quiet: async () => { m++; return true; } }); assert.equal(y.r.how, "done"); assert.equal(m, 0);
});
test("one that says it was refused and tries again is put to the person at once, with the time the plan opens and not the next try", async () => {
  let says: any; const x = await go("retries", { patience: 60_000, quiet: async (_n, _s, w) => { says = w; return true; } }); assert.equal(says.kind, "limit"); assert.ok(Date.parse(says.until) > Date.now() + 36e5); assert.equal(x.r.why!.kind, "limit");
});
test("it never signs in for anybody, and never uses another model than the one named", async () => {
  const out = await go("signed_out"); assert.equal(out.r.how, "wrong"); assert.match(out.r.say!, /isn't signed in/); const old = await go("newer"); assert.match(old.r.say!, /version 2/);
  const big = await go("job", { model: "big" }); assert.match(big.said, /model ours\/big/); const none = await go("job", { model: "small" }); assert.equal(none.r.how, "wrong"); assert.match(none.r.say!, /doesn't offer small/); assert.equal(none.said, "");
  assert.match((await converse({ ...a("job"), command: "not-here-at-all" }, "x", { cwd: dir, say: () => {}, does: () => {}, allow: async () => undefined, more: async () => "" })).say!, /isn't on this machine/);
});
test("what an agent sends can't change its owner's terminal", () => { assert.equal(clean("a\x1b[31mb\x1b]0;title\x07c\x1b[2Jd\u202ee\rf\u009b1m"), "abcdef1m"); assert.equal(clean("two\nlines\tand"), "two\nlines\tand"); });
test("yes is always first, in the same words", () => { assert.deepEqual(keys([{ id: "1", name: "Reject", kind: "reject_once" }, { id: "2", name: "allow_once", kind: "allow_once" }, { id: "3", name: "Other", kind: "reject_always" }]).map((k) => [k.key, k.o.name]), [["y", "Allow this once"], ["n", "Reject"], ["1", "Other"]]); });
test("the agents are data: a command and plain words, none that Routes already hands over with, and an owner's own description comes first", () => {
  const known = JSON.parse(readFileSync(new URL("../data/agents.json", import.meta.url), "utf8")).agents; assert.deepEqual(AGENTS.map((x) => x.id).sort(), known.map((x: any) => x.id).sort()); assert.equal(new Set(SPEAKING.map((p) => p.command)).size, SPEAKING.length);
  for (const x of AGENTS) { assert.match(x.command, /^[a-z-]+$/); assert.ok(x.args.every((w) => /^[\w./=:@-]+$/.test(w)), x.id); assert.ok(!/ya?olo|bypass|skip-perm|auto-?approve|dangerous/i.test(JSON.stringify(x)), x.id); }
  assert.ok(speaks("goose") && comes("goose") && !speaks("codex")); const own: Plug = { routes_plug: "0.1", id: "goose", name: "My Goose", command: "goose", start: { open: ["goose", "run", "{task}"] }, stop: "close" }; addPlug(own); assert.equal(plug("goose")!.name, "My Goose"); assert.ok(!speaks("goose"));
  const f = join(process.env.ROUTES_HOME!, "plugs/goose.json"); assert.ok(existsSync(f)); assert.ok(readdirSync(join(process.env.ROUTES_HOME!, "plugs")).length === 1); assert.ok(dropPlug("goose")); assert.ok(speaks("goose"));
});
test("the third AI in a row still hears what the person asked", () => {
  const cwd = mkdtempSync(join(dir, "w-")), put = (n: string, l: [string, string][]) => { const f = join(dir, `${n}.jsonl`); writeFileSync(f, l.map(([type, content]) => JSON.stringify({ type, message: { role: type, content } })).join("\n")); return f; }, left = (id: string, program: string, transcript: string): Left => ({ id, at: "2026-12-31T18:00:00.000Z", program, cwd, transcript, why: "limit", state: "waiting" });
  writePage(left("one", "claude-code", put("one", [["user", "Write price.mjs.\n\nUnder 50 pounds, delivery is 3.99."], ["assistant", "Half done."], ["user", "In pence, please."]])), "Do the rounding now.");
  writePage(left("two", "codex", put("two", [["user", TASK], ["assistant", "More is done."], ["user", "And round down."]]))); const third = readFileSync(join(cwd, ".routes/handover.md"), "utf8");
  assert.match(third, /> Write price\.mjs\.\n> \n> Under 50 pounds, delivery is 3\.99\./); assert.match(third, /> In pence, please\./); assert.match(third, /> In pence, please\.\n[\s\S]*> Do the rounding now\.\n[\s\S]*> And round down\./); assert.doesNotMatch(third, /What the person wants now/, "said to the second, not to the third"); assert.ok(!third.includes(TASK)); assert.match(third, /More is done/);
});
