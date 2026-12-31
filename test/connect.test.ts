// The Connect page and the one line it makes: the page, its plain version, the program and the installer all go by one list.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { CAN, wanted } from "../src/connect.ts";
import { JOINS, lineFor, linkOf } from "../tools/connect-page.ts";
import { KNOWN, STATUS } from "../tools/works.ts";
import { installer, pack } from "../tools/pack.ts";
import { build } from "../tools/site.ts";

const site = build(JSON.parse(readFileSync(new URL("../v2/registry.json", import.meta.url), "utf8")), true), page = (f: string) => String(site.get(f)), html = page("connect/index.html"), md = page("connect.md"), by = (h: string) => JOINS.tools.filter((t) => t.by === h);
test("every tool in the list is one that the program can connect, and is only said to hand work over where that is ready", () => {
  assert.equal(new Set(JOINS.tools.map((t) => t.id)).size, JOINS.tools.length); const words = CAN.map(([id]) => id).filter((id) => id !== "cursor"); assert.deepEqual(by("line").map((t) => t.id).sort(), words.sort());
  for (const t of by("line")) { assert.equal(t.name, CAN.find(([id]) => id === t.id)![1]); const k = KNOWN.tools.find((x) => x.name === t.name); assert.equal(t.depth === "hand_over", !!k && STATUS[k.ran_out as keyof typeof STATUS] === "ready" && STATUS[k.takes_over as keyof typeof STATUS] === "ready", t.id); }
  for (const t of JOINS.tools) { assert.ok(html.includes(`>${t.name}<`) || html.includes(`>Add to ${t.name}<`), t.name); assert.ok(md.includes(t.name), t.name); assert.ok(t.depth in JOINS.depths); if (t.guide) assert.ok(site.has(`${t.guide.slice(1)}index.html`), t.guide); if (t.by === "link") assert.match(t.source ?? "", /^https:\/\//, t.id); }
  assert.deepEqual(JSON.parse(page("v2/integrations.json")), JOINS); assert.ok(page("index.html").includes('href="/connect/"')); assert.ok(page("search.json").includes("/connect/"));
});
test("a link that adds Routes with a click holds how to start it, and nothing else", () => {
  const l = Object.fromEntries(by("link").map((t) => [t.id, new URL(linkOf(t))])), run = { command: "npx", args: ["-y", "routes.sh", "mcp"] };
  assert.deepEqual(JSON.parse(decodeURIComponent(l.vscode!.search.slice(1))), { name: "routes", ...run }); assert.deepEqual(JSON.parse(l.kiro!.searchParams.get("config")!), run); assert.deepEqual(JSON.parse(Buffer.from(l.lmstudio!.searchParams.get("config")!, "base64").toString()), run); assert.equal(l.goose!.searchParams.get("cmd"), "npx"); assert.deepEqual(l.goose!.searchParams.getAll("arg"), run.args);
  for (const u of Object.values(l)) assert.ok(!/key|token|password/i.test(u.href), u.href); for (const t of by("link")) assert.ok(!html.includes("{") || !/href="[^"]*\{(?:named|entry|entry64|what)\}/.test(html), t.id);
});
test("the words that are given are sorted into here, not here and not known, and a longer name is the same tool", () => {
  const h = mkdtempSync(join(tmpdir(), "routes-words-")), bin = join(h, "bin"); mkdirSync(bin); for (const c of ["claude", "grok"]) { writeFileSync(join(bin, c), "#!/bin/sh\n"); chmodSync(join(bin, c), 0o755); }
  assert.deepEqual(wanted({ home: h, path: bin, run: [] }, ["Claude-Code", "claude", "codex", "grok-build", "; rm"]), { here: ["claude", "grok"], away: ["Codex"], odd: ["; rm"] });
});
test("the one line installs, connects what is there, passes over what isn't, and lists each change", () => {
  const reg = readFileSync(new URL("../v2/registry.json", import.meta.url), "utf8"), box = pack(reg), h = mkdtempSync(join(tmpdir(), "routes-line-")), bin = join(h, "bin"); mkdirSync(bin); mkdirSync(join(h, "get")); writeFileSync(join(h, "get/routes.tgz"), box.tgz); writeFileSync(join(bin, "claude"), `#!/bin/sh\necho "$*" >> "${h}/log"\n`); chmodSync(join(bin, "claude"), 0o755);
  const run = (...w: string[]) => spawnSync("sh", ["-s", "--", ...w], { input: installer(`file://${h}`, box.sha256), env: { PATH: `${bin}:${join(process.execPath, "..")}:/usr/bin:/bin`, HOME: h, ROUTES_ADDRESS: "off" }, encoding: "utf8", timeout: 60_000 });
  const x = run("claude", "codex"); assert.equal(x.status, 0, x.stderr); assert.match(x.stdout, /Passed over, because it isn't on this machine: Codex/); assert.match(x.stdout, /Run: claude mcp add/); assert.match(x.stdout, /routes doctor/); assert.match(readFileSync(join(h, "log"), "utf8"), /mcp add --scope user routes/); assert.match(readFileSync(join(h, ".claude/settings.json"), "utf8"), /StopFailure/);
  assert.ok(!existsSync(join(h, ".codex"))); const odd = run("nonsense"); assert.equal(odd.status, 0); assert.match(odd.stderr, /doesn't know how to connect nonsense/); assert.match(page("install"), /sh -s -- claude codex opencode/); assert.ok(html.includes(lineFor(["claude", "codex", "opencode"])));
});
