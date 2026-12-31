// GitHub Copilot, Grok Build and Hermes: what each says when it runs out, in the words the real programs used, and what Routes puts in and takes out.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { connect, disconnect, found, hermesPlugin } from "../src/connect.ts";
import { talk } from "../src/handover.ts";
import { comes, isOurs, MORE, plugs, wrong } from "../src/plugs.ts";
import { signal } from "../src/signals.ts";
import { isProgram } from "../src/writer.ts";
import { JOINS, REST, restLine } from "../tools/connect-page.ts";

const heard = fileURLToPath(new URL("../src/heard.ts", import.meta.url));
/** Gives the listener one message, as the program does, and says what was kept. */
function told(program: string, o: object, env: object = {}) { const h = mkdtempSync(join(tmpdir(), "routes-three-")); spawnSync(process.execPath, [heard, program], { input: JSON.stringify({ cwd: h, ...o }), env: { PATH: "/usr/bin:/bin", HOME: h, ROUTES_HOME: join(h, "r"), ROUTES_ADDRESS: "off", ROUTES_PARENT: "1", ...env }, encoding: "utf8" }); const d = join(h, "r/handovers"); return { h, kept: existsSync(d) ? readdirSync(d).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(d, f), "utf8"))) : [], ledger: existsSync(join(h, "r")) ? readdirSync(join(h, "r")).map((f) => { try { return readFileSync(join(h, "r", f), "utf8"); } catch { return ""; } }).join("") : "" }; }
test("each is described soundly, comes with Routes, and is never run where nobody is", () => { for (const p of MORE) { assert.deepEqual(wrong(p), [], p.id); assert.ok(comes(p.id) && !isOurs(p.id) && !p.start.alone, p.id); assert.ok(plugs().some((x) => x.id === p.id)); } });
test("Copilot's word that it has run out is heard, and a fault of another kind isn't", () => {
  const e = (message: string) => ({ hook_event_name: "ErrorOccurred", session_id: "a403acfa-9791", error: { name: "Error", message }, error_context: "model_call", recoverable: true });
  const a = told("copilot", e('{"type":"usage_limit_reached","code":"rate_limit_exceeded","message":"Usage limit reached. It resets in 2 hours."}')); assert.equal(a.kept.length, 1); assert.equal(a.kept[0].program, "copilot"); assert.equal(a.kept[0].why, "limit"); assert.ok(a.kept[0].until); assert.match(a.ledger, /github-copilot/);
  assert.equal(told("copilot", e("fetch failed: ECONNRESET")).kept.length, 0); for (const m of ["You have exceeded your premium request allowance.", "quota_exceeded"]) assert.equal(signal({ message: m }).kind, "limit", m);
});
test("Grok Build is heard by its own listener, and never taken for Claude Code", () => {
  const o = { hook_event_name: "StopFailure", session_id: "01a2ccf3", error: "rate_limit", errorDetails: "Usage limit reached. It resets in 2 hours." }, env = { GROK_HOOK_EVENT: "stop_failure" }; const g = told("grok-build", o, env); assert.equal(g.kept[0]?.program, "grok-build"); assert.equal(g.kept[0].why, "limit"); assert.equal(told("claude-code", o, env).kept.length, 0); assert.equal(signal({ message: "You ran out of credits" }).kind, "pay");
});
test("what was asked is read from each one's own record, without the program's own notes", () => {
  assert.deepEqual(talk(['{"type":"system","content":"You are Grok"}', '{"type":"user","content":[{"type":"text","text":"<user_info>x</user_info>"}],"synthetic_reason":"context"}', '{"type":"user","content":[{"type":"text","text":"<user_query>\\nWrite it.\\n</user_query>"}]}', '{"type":"assistant","content":"Half done."}'].join("\n")), { asked: ["Write it."], last: "Half done." });
  assert.deepEqual(talk(['{"type":"user.message","data":{"content":"Write it.","transformedContent":"<now/>Write it."}}', '{"type":"assistant.message","data":{"content":"Half done."}}', '{"type":"system.message","data":{"content":"You are Copilot"}}'].join("\n")), { asked: ["Write it."], last: "Half done." });
});
test("what is put into each comes out again, and nothing else is touched", () => {
  const home = mkdtempSync(join(tmpdir(), "routes-put-")), bin = join(home, "bin"); mkdirSync(bin); for (const c of ["copilot", "grok", "hermes"]) { writeFileSync(join(bin, c), `#!/bin/sh\n[ "$1" = --version ] && echo "GitHub Copilot CLI 1.0.129."\necho "${c} $*" >> "${home}/log"\nexit 0\n`); chmodSync(join(bin, c), 0o755); }
  const p = { home, path: `${bin}:/usr/bin:/bin`, run: ["/node", "/cli.js", "mcp"], hear: ["/node", "/heard.js"] }; mkdirSync(join(home, ".grok/hooks"), { recursive: true }); writeFileSync(join(home, ".grok/hooks/mine.json"), "{}"); assert.deepEqual(found(p).map((f) => f.id).sort(), ["copilot", "grok", "hermes"]); for (const s of connect(p)) assert.equal(s.do(), undefined, s.say);
  assert.match(readFileSync(join(home, ".copilot/hooks/routes.json"), "utf8"), /ErrorOccurred[\s\S]*heard\.js copilot/); assert.match(readFileSync(join(home, ".grok/hooks/routes.json"), "utf8"), /StopFailure[\s\S]*heard\.js grok-build/); assert.ok(existsSync(join(home, ".hermes/plugins/routes/plugin.yaml"))); assert.match(readFileSync(join(home, "log"), "utf8"), /hermes plugins enable routes/);
  for (const s of disconnect(p)) s.do(); for (const f of [".copilot/hooks/routes.json", ".grok/hooks/routes.json", ".hermes/plugins/routes", ".hermes/skills/routes"]) assert.ok(!existsSync(join(home, f)), f); assert.ok(existsSync(join(home, ".grok/hooks/mine.json")));
});
test("Amazon's program of the same name isn't taken for Copilot", () => { const home = mkdtempSync(join(tmpdir(), "routes-aws-")); writeFileSync(join(home, "copilot"), "#!/bin/sh\necho 'copilot version: v1.34.1'\n"); chmodSync(join(home, "copilot"), 0o755); assert.deepEqual(found({ home, path: `${home}:/usr/bin:/bin`, run: [] }), []); });
test("Hermes' plugin says who is at work, passes a limit on once for each turn, and is quiet about the rest", { skip: spawnSync("python3", ["--version"]).status !== 0 }, () => {
  const d = mkdtempSync(join(tmpdir(), "routes-hermes-")), ear = join(d, "ear.sh"); writeFileSync(ear, `#!/bin/sh\ncat >> "${d}/got"; echo >> "${d}/got"\n`); chmodSync(ear, 0o755); writeFileSync(join(d, "p.py"), hermesPlugin([ear]));
  writeFileSync(join(d, "t.py"), `import sys, os, time, json\nsys.path.insert(0, ${JSON.stringify(d)})\nimport p\nclass C:\n    h = {}\n    def session_cwd(self): return "/shop"\n    def register_hook(self, n, f): self.h[n] = f\nc = C(); p.register(c)\nc.h["pre_llm_call"](session_id="local-1", turn_id="t")\nprint(os.listdir(${JSON.stringify(join(d, "r/hermes"))}))\nfor r in ("server_error", "rate_limit", "rate_limit"): c.h["api_request_error"](session_id="local-1", turn_id="t", reason=r, status_code=429, provider="custom", error={"type": "E", "message": "Usage limit reached"})\nc.h["on_session_end"](session_id="local-1")\ntime.sleep(0.6)\nprint(os.listdir(${JSON.stringify(join(d, "r/hermes"))}))\n`);
  const x = spawnSync("python3", [join(d, "t.py")], { env: { PATH: process.env.PATH, ROUTES_HOME: join(d, "r") }, encoding: "utf8" }); assert.equal(x.status, 0, x.stderr); assert.deepEqual(x.stdout.trim().split("\n"), ["['local-1.json']", "[]"]); const got = readFileSync(join(d, "got"), "utf8").trim().split("\n").map((l) => JSON.parse(l)); assert.equal(got.length, 1); assert.equal(got[0].cwd, "/shop"); assert.equal(got[0].error.status, 429);
  assert.ok(isProgram("/x/venv/bin/python -m hermes_cli.main gateway run --quiet", "hermes"));
});
test("the wider list names only tools the other project knows, none twice, and says that they only ask", () => { assert.ok(REST.length >= 12); for (const n of ["Amp", "OpenClaw", "Zed"]) assert.ok(REST.some((t) => t.name === n), n); for (const t of REST) assert.match(t.id, /^[a-z0-9-]+$/); assert.equal(restLine(["zed", "amp"]), 'npx -y add-mcp "npx -y routes.sh mcp" --name routes -g -y -a zed -a amp'); assert.ok(JOINS.tools.filter((t) => t.depth === "hand_over").length === 6); });
