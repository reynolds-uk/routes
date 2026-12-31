import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { picture, sharePage, shown } from "../src/share.ts";
import type { Work } from "../src/work.ts";

const T = (s: number) => new Date(Date.parse("2027-01-04T10:00:00Z") + s * 1000).toISOString();
const w: Work = { version: "0.1", id: "abc123", folder: "/home/me/secret-project", from: "codex", to: "claude-code", model: "a-model", alone: false, events: [{ at: T(0), what: "ran_out", who: "codex" }, { at: T(9), what: "yes" }, { at: T(13), what: "started", who: "claude-code" }, { at: T(20), what: "working", who: "claude-code" }], since: { changed: 2, added: 1, gone: ["private-name.ts"] }, check: { command: "npm test -- hidden-thing", passed: true } };
test("a handover can be shown, with only what was seen and nothing of whose work it was", () => {
  const s = shown(w)!; assert.equal(s.text, "Codex ran out. Claude Code carried on. 4 seconds to hand over. 3 files changed since. The check passed. routes.sh");
  for (const t of [picture(s), sharePage(s)]) assert.doesNotMatch(t, /secret-project|private-name|hidden-thing|a-model|\/home/); assert.doesNotMatch(sharePage(s), /<[^>]*(src|href)=|https?:\/\/(?!www\.w3\.org)/);
  assert.match(shown({ ...w, check: { command: "x", passed: false } })!.text, /The check didn't pass/); assert.match(shown({ ...w, rehearsal: true })!.text, /^A rehearsal: /);
  assert.equal(shown({ ...w, events: w.events.slice(0, 3), since: undefined, check: undefined } as Work), undefined); assert.match(shown({ ...w, events: w.events.slice(1) })!.first, /stopped/);
  assert.ok(!picture({ ...s, first: '<script>"x"' }).includes("<script>"));
});
test("routes work share writes it on this machine and says that nothing was sent", () => {
  const h = mkdtempSync(join(tmpdir(), "share-")), run = (...a: string[]) => spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", fileURLToPath(new URL("../src/cli.ts", import.meta.url)), "work", ...a], { env: { ...process.env, HOME: h, ROUTES_HOME: h }, encoding: "utf8", timeout: 30_000 });
  assert.match(run("share").stderr, /no handover to show here yet/); mkdirSync(join(h, "work")); writeFileSync(join(h, "work", "abc123.json"), JSON.stringify(w));
  for (const a of [["share"], ["share", "abc123"]]) { const r = run(...a); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /Nothing has been sent/); } assert.match(readFileSync(join(h, "shared", "abc123.html"), "utf8"), /Claude Code carried on\./); assert.match(run("share", "nope").stderr, /No handover called/);
});
