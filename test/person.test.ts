// The command line for a person, connecting an AI, and the install file.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { COLOURS } from "../src/colours.ts";
import { connect, disconnect, SKILL } from "../src/connect.ts";
import { Routes } from "../src/index.ts";
import { askWith } from "../src/mine.ts";
import { map, readJob } from "../src/say.ts";
import { runTool } from "../src/tools.ts";
import { installer, pack } from "../tools/pack.ts";

const reg = readFileSync(new URL("../v2/registry.json", import.meta.url), "utf8"), R = new Routes(JSON.parse(reg), new Date("2026-12-30T12:00:00Z")), cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const home = () => mkdtempSync(join(tmpdir(), "routes-person-")), go = (h: string, ...a: string[]) => { const r = spawnSync(process.execPath, [cli, ...a], { env: { ...process.env, HOME: h, ROUTES_HOME: join(h, ".routes"), ROUTES_ADDRESS: "off" }, encoding: "utf8" }); return { out: r.stdout, err: r.stderr, code: r.status }; };

test("what a person types is read as said, nothing more, and what isn't understood is given back", () => {
  const j = (s: string) => readJob(R, s.split(" "));
  assert.deepEqual(j("glm-5.4").job, { model: "glm-5.4" });
  assert.deepEqual(j("glm 5.4 in opencode overnight for work").job, { model: "glm-5.4", application: "opencode", unattended: true, business: true });
  assert.deepEqual(j("claude opus 4.5 in claude code with me there for myself never spending extra"), { job: { model: "claude-opus-4-5", application: "claude-code", unattended: false, business: false, no_extra_spend: true }, lost: [] });
  assert.deepEqual(j("glm-5.4 on mars").lost, ["mars"]); assert.equal(j("nothing-like-it").job, undefined);
});
test("every choice in the website's command can be typed as it stands", () => {
  const app = readFileSync(new URL("../site/app.js", import.meta.url), "utf8"), said = [...app.matchAll(/pick\("(yes|no)", "([^"]+)"/g)].map((m) => m[2]!), apps = [...app.match(/const APPS = (\[\[.*?\]\]);/)![1]!.matchAll(/\["([\w-]+)", "([^"]+)"\]/g)];
  assert.equal(said.length, 6); for (const w of said) { const x = readJob(R, `glm-5.4 ${w}`.split(" ")); assert.deepEqual(x.lost, [], w); assert.equal(Object.keys(x.job!).length, 2, w); }
  for (const [, id, w] of apps) assert.equal(readJob(R, `glm-5.4 in ${w}`.split(" ")).job!.application, id, w);
});
test("a line runs right across only when the route is ready", () => {
  const job = { model: "glm-5.4", application: "opencode", unattended: false, business: false, no_extra_spend: true }, draw = (met: string[]) => map(runTool(R, "check_use", { ...job, owned_tiers: ["opencode-go-plus"], conditions_met: met }).result, job, { colour: false, width: 100 });
  assert.doesNotMatch(draw([]), /●/); assert.equal(draw(["set:opencode-use-balance-off", "connected:opencode-go/opencode"]).match(/●/g)!.length, 1); assert.ok(draw([]).split("\n").every((l) => l.length <= 101));
});
test("from the shell: words for people, JSON for software, and errors only where they mean something", () => {
  const h = home(); assert.match(go(h).out, /routes connect/); assert.match(go(h, "mine", "add", "OpenCode Go Plus, Nonsense").out, /"Nonsense" wasn't recognised[\s\S]*OpenCode Go Plus/); assert.deepEqual(JSON.parse(readFileSync(join(h, ".routes/mine.json"), "utf8")).tiers, ["opencode-go-plus"]);
  assert.match(go(h, "glm-5.4").out, /━/); assert.equal(JSON.parse(go(h, "glm-5.4", "--json").out).plans_from_this_machine[0], "opencode-go-plus"); assert.equal(go(h, "glm-5.4", "on", "mars").code, 1); assert.equal(go(h, "ending", "claude-opus-4-5").code, 0);
  const f = join(h, "routes.json"), job = { id: "a", route: "opencode-go/opencode", model: "glm-5.4", application: "opencode", unattended: false, business: false, no_extra_spend: true }; writeFileSync(f, JSON.stringify({ jobs: [job] })); assert.equal(go(h, "check", f).code, 1); assert.match(go(h, "check", f).out, /STOP/);
  writeFileSync(f, JSON.stringify({ jobs: [{ ...job, conditions_met: ["set:opencode-use-balance-off", "connected:opencode-go/opencode"] }] })); const ok = go(h, "check", f, "--json"); assert.equal(ok.code, 0, ok.out); assert.equal(JSON.parse(ok.out).ok, true); assert.equal(go(h, "check", join(h, "none.json")).code, 2);
  go(h, "mine", "remove", "OpenCode Go Plus"); assert.equal(go(h, "check", f).code, 1, "a plan no longer paid for stops its job");
});
test("saved plans are used only when the caller names none, and it is said", () => {
  const m = { tiers: ["opencode-go-plus"], met: ["set:opencode-use-balance-off"] }; assert.deepEqual((askWith(R, "start_here", {}, m).result as any).plans_from_this_machine, ["opencode-go-plus"]); assert.equal((askWith(R, "start_here", { owned_tiers: ["ollama-pro"] }, m).result as any).plans_from_this_machine, undefined);
  assert.ok(!JSON.stringify(askWith(R, "check_use", { model: "glm-5.4" }, m).result).includes('"ready"' + ',"connection"'));
});
test("connecting shows every step first, touches only its own entry, and can be undone", () => {
  const h = home(), bin = join(h, "bin"), log = join(h, "log"); mkdirSync(bin); mkdirSync(join(h, ".cursor")); writeFileSync(join(h, ".cursor/mcp.json"), '{"mcpServers":{"other":{"command":"x"}},"keep":1}');
  for (const c of ["claude", "opencode", "codex", "gemini"]) { writeFileSync(join(bin, c), `#!/bin/sh\necho "${c} $*" >> "${log}"\n`); chmodSync(join(bin, c), 0o755); }
  const place = { home: h, path: `${bin}:/usr/bin:/bin`, run: ["/n/node", "/r/cli.js", "mcp"] }, steps = connect(place); assert.ok(!existsSync(log), "nothing happens until it is said"); assert.ok(steps.every((s) => s.do() === undefined));
  const said = readFileSync(log, "utf8"); for (const l of ["claude mcp add --scope user routes -- /n/node /r/cli.js mcp", "opencode mcp add routes --global -- /n/node", "codex mcp add routes -- /n/node", "gemini mcp add --scope user routes /n/node"]) assert.ok(said.includes(l), l);
  const c = () => JSON.parse(readFileSync(join(h, ".cursor/mcp.json"), "utf8")); assert.equal(c().keep, 1); assert.equal(c().mcpServers.other.command, "x"); assert.equal(c().mcpServers.routes.command, "/n/node"); for (const d of [".claude", ".agents"]) assert.equal(readFileSync(join(h, d, "skills/routes/SKILL.md"), "utf8"), SKILL);
  for (const s of disconnect(place)) s.do(); assert.equal(c().mcpServers.routes, undefined); assert.equal(c().mcpServers.other.command, "x"); assert.ok(!existsSync(join(h, ".claude/skills/routes")));
  writeFileSync(join(h, ".cursor/mcp.json"), "// notes\n{}"); assert.match(connect(place, ["cursor"])[0]!.do()!, /left alone/); assert.equal(readFileSync(join(h, ".cursor/mcp.json"), "utf8"), "// notes\n{}");
});
test("the install file is the same each time, and what doesn't match its fingerprint is refused", () => {
  const a = pack(reg); assert.equal(a.sha256, pack(reg).sha256); assert.ok(a.tgz.length < 200_000, String(a.tgz.length)); const h = home(), sh = join(h, "bin"); mkdirSync(sh); mkdirSync(join(h, "get")); writeFileSync(join(h, "get/routes.tgz"), a.tgz);
  const run = (sum: string) => spawnSync("sh", ["-c", installer(`file://${h}`, sum)], { env: { ...process.env, HOME: h, ROUTES_HOME: join(h, ".routes") }, encoding: "utf8" });
  const bad = run("0".repeat(64)); assert.equal(bad.status, 1); assert.ok(!existsSync(join(h, ".routes/app"))); const ok = run(a.sha256); assert.equal(ok.status, 0, ok.stderr); assert.match(execFileSync(join(h, ".local/bin/routes"), ["--version"], { encoding: "utf8" }), /^\d/); assert.equal(run(a.sha256).status, 0, "again, over itself");
});
test("one colour for each plan held", () => assert.deepEqual(Object.keys(COLOURS).sort(), R.registry.plans.map((p) => p.id).sort()));
