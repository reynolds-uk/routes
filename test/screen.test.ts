// The screens a person moves about in: what keys mean, what is drawn, and that nothing anybody presses can break it.
import "./held/use.ts";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { app, type After, type Start, type World } from "../src/app.ts";
import { Routes } from "../src/index.ts";
import { asked, readJob } from "../src/say.ts";
import { bare, clip, depthOf, Left, mark, near, readKeys, view, wide, wordmark, type Depth, type Key, type Screen } from "../src/screen.ts";

const R = new Routes(JSON.parse(readFileSync(new URL("./held/v2/registry.json", import.meta.url), "utf8")), new Date("2026-12-30T12:00:00Z"));
const NAMED: Record<string, Key> = Object.fromEntries((["up", "down", "left", "right", "enter", "esc", "tab", "back", "home", "end", "pageup", "pagedown", "clear", "resize"] as const).map((name) => [name, { name }]));
/** A screen with no terminal: it takes keys from a list, keeps what was drawn, and leaves when the keys run out. */
function pretend(keys: Iterator<string>, cols = 100, rows = 30, depth: Depth = 0) {
  const seen: string[][] = [], s: Screen & { cols: number; rows: number } = { cols, rows, depth, light: false, still: true, paint(l) { seen.push(l); }, async key() { const n = keys.next(); if (n.done) throw new Left(); return NAMED[n.value] ?? { name: "text", text: n.value }; }, aside: (f) => f() };
  return { s, seen, now: () => seen.at(-1)!.map(bare).join("\n") };
}
const world = (more: Partial<World> = {}): World => ({ routes: R, mine: { tiers: [], met: [] }, version: "0.0.0", place: { home: "/nowhere", path: "", run: ["routes", "mcp"] }, save: () => {}, open: () => {}, ...more });
async function press(keys: string[], start: Start = { at: "home" }, w = world(), cols = 100, rows = 30) { const p = pretend(keys[Symbol.iterator](), cols, rows), after: After = {}; await app(p.s, w, start, after).catch((e) => { if (!(e instanceof Left)) throw e; }); return { ...p, after, w }; }

test("keys are read whatever the terminal sends, even in pieces, and a reply from the terminal is never taken for typing", () => {
  const names = (s: string) => readKeys(s).keys.map((k) => k.text ?? k.name);
  assert.deepEqual(names("\x1b[A\x1b[B\x1bOC\x1b[D\r \x7f\x03"), ["up", "down", "right", "left", "enter", " ", "back", "quit"]); assert.deepEqual(names("glm-5.4"), [..."glm-5.4"]); assert.deepEqual(names("\x1b[1;5A\x1b[5~\x1b[6~\x1b[H\x1b[F"), ["up", "pageup", "pagedown", "home", "end"]);
  assert.deepEqual(readKeys("a\x1b"), { keys: [{ name: "text", text: "a" }], rest: "\x1b" }); assert.equal(readKeys("\x1b[").rest, "\x1b["); assert.deepEqual(names("\x1bx"), ["esc", "x"]);
  assert.deepEqual(readKeys("\x1b]11;rgb:ffff/ffff/ffff\x07b").keys, [{ name: "ground", text: "ffff/ffff/ffff" }, { name: "text", text: "b" }]); assert.deepEqual(readKeys("\x1b]11;rgb:1e1e/1e1e/1e1e\x1b\\").keys[0]!.name, "ground"); assert.deepEqual(names("\x1b[?62;4c\x1b]0;x\x07"), []);
});
test("colours fall back to what the terminal can show, and lines are cut without breaking them", () => {
  assert.equal(depthOf({ COLORTERM: "truecolor", TERM: "xterm-256color" }, true), 24); assert.equal(depthOf({ TERM: "xterm-256color" }, true), 8); assert.equal(depthOf({ TERM: "xterm" }, true), 4); assert.equal(depthOf({ NO_COLOR: "1", COLORTERM: "truecolor" }, true), 0); assert.equal(depthOf({ COLORTERM: "truecolor" }, false), 0);
  assert.equal(near([255, 255, 255]), 231); assert.equal(near([0, 0, 0]), 16); assert.equal(near([128, 128, 128]), 244);
  assert.equal(bare(clip("\x1b[1mabcdef\x1b[22m", 4)), "abc…"); assert.equal(clip("abc", 3), "abc"); assert.equal(view(9, 20, 5, 0), 5); assert.equal(view(2, 20, 5, 5), 2); assert.equal(view(3, 4, 5, 0), 0);
  for (const depth of [0, 4, 8, 24] as Depth[]) for (const part of [0, 0.5, 1]) { const m = mark({ depth, light: false }, part); assert.equal(m.length, 8); assert.ok(m.every((l) => wide(l) === 16)); } assert.ok(wordmark().every((l) => wide(l) === 49));
});
test("from the first screen: type a model, answer with the arrows, settle what's left, and its line runs through", async () => {
  const w = world({ mine: { tiers: ["opencode-go-plus"], met: [] } });
  let x = await press([..."glm-5.4", "enter"], undefined, w); assert.match(x.now(), /Which program will use it\?[\s\S]*❯ OpenCode[\s\S]*━/);
  x = await press([..."glm-5.4", "enter", "enter", "enter", "enter", "enter"], undefined, w); assert.match(x.now(), /glm-5\.4, in OpenCode, with you there, for yourself, never spending extra/); assert.match(x.now(), /❯ OpenCode Go: OpenCode itself/); assert.doesNotMatch(x.now(), /● ?Ready/);
  x = await press([..."glm-5.4", "enter", "enter", "enter", "enter", "enter", "enter", " ", " "], undefined, w); assert.match(x.now(), /━● *Ready/); assert.deepEqual(w.mine.met, ["set:opencode-use-balance-off", "connected:opencode-go/opencode"]);
  assert.deepEqual(readJob(R, asked(x.after.answer!.job).split(" ").slice(1)), { job: x.after.answer!.job, lost: [] });
  x = await press(["enter", "enter", "enter", "enter", "enter", "enter", " "], { at: "job", job: { model: "glm-5.4" } }, w); assert.equal(w.mine.met.length, 2, "a space in the question list ticks nothing");
});
test("a question can be left open or gone back to, and what was already said isn't asked again", async () => {
  let x = await press(["up", "enter"], { at: "job", job: { model: "glm-5.4" } }); assert.match(x.now(), /routes {3}glm-5\.4\n[\s\S]*Will you be there[\s\S]*2 of 4/);
  x = await press(["down", "enter", "esc"], { at: "job", job: { model: "glm-5.4" } }); assert.match(x.now(), /Which program[\s\S]*❯ Claude Code/);
  x = await press([], { at: "job", job: { model: "glm-5.4", application: "codex", unattended: true, business: true } }); assert.match(x.now(), /cost you more\?/); assert.doesNotMatch(x.now(), /of 4/);
});
test("plans are ticked with the space bar, kept only when saved, and shown as yours", async () => {
  let kept = 0; const w = world({ save: () => { kept++; } });
  await press([..."opencode", "down", " ", "esc", "esc"], { at: "mine" }, w); assert.deepEqual([w.mine.tiers, kept], [[], 0]);
  await press([..."opencode", "down", " ", "enter"], { at: "mine" }, w); assert.deepEqual([w.mine.tiers, kept], [["opencode-go-plus"], 1]);
  assert.match((await press(["down", "down", "down", "enter"], undefined, w)).now(), /OpenCode Go .*yours/);
});
test("the first time, it says what it is and offers to set itself up; every change to another program is shown first", async () => {
  const h = mkdtempSync(join(tmpdir(), "routes-screen-")), bin = join(h, "bin"); mkdirSync(bin); writeFileSync(join(bin, "claude"), `#!/bin/sh\necho "$@" >> ${h}/calls\n`); chmodSync(join(bin, "claude"), 0o755); const place = { home: h, path: `${bin}:/bin:/usr/bin`, run: ["routes", "mcp"] };
  let x = await press([], undefined, world({ first: true, place })); assert.match(x.now(), /Welcome\.[\s\S]*❯ Set it up/);
  x = await press(["enter", "enter", "enter"], undefined, world({ first: true, place })); assert.match(x.now(), /everything that will change[\s\S]*claude mcp add[\s\S]*❯ Go ahead/); assert.throws(() => readFileSync(join(h, "calls")));
  x = await press(["enter", "enter", "enter", "down", "enter"], undefined, world({ first: true, place })); assert.throws(() => readFileSync(join(h, "calls")));
  x = await press(["enter", "enter", "enter", "enter"], undefined, world({ first: true, place })); assert.match(x.now(), /Done\./); assert.deepEqual(x.w.mine.connected, ["claude"]); assert.deepEqual(x.after.connected?.well.map((h) => h.id), ["claude"]); assert.match(readFileSync(join(h, "calls"), "utf8"), /mcp add --scope user routes/);
});
const EXTRA: World["extra"] = { left: async () => ["  OpenCode Go Plus  ━━━━  used up, opens 21:14"], jobs: () => [{ id: "tidy", side: "begins with glm-5.4 on OpenCode Go", lines: ["  glm-5.4", "    ━━━━● OpenCode Go"], open: true }, { id: "stuck", side: "nothing is open now", lines: ["  glm-5.4"], open: false }], demo: async () => ["", "  A demonstration.", "  Done.", "", ""] };
test("a job is seen before it is run, and only one that can run is; what's left is one press away", async () => {
  const w = world({ extra: EXTRA }), go = (n: number) => [...Array(n).fill("down"), "enter"]; const at = (await press([], undefined, w)).now().split("\n").map((l) => l.trim()).filter((l) => /^(❯ )?(When an|Check a|Look|Say what|See|Carry|Connect)/.test(l)), job = at.findIndex((l) => /Carry a job on/.test(l)), left = at.findIndex((l) => /See what's left/.test(l)); assert.ok(job > 0 && left > 0);
  let x = await press(go(left), undefined, w); assert.match(x.now(), /used up, opens 21:14[\s\S]*routes left <plan>/); x = await press([...go(job), "enter"], undefined, w); assert.match(x.now(), /Nothing is running[\s\S]*do it now/); assert.equal(x.after.run, undefined);
  x = await press([...go(job), "enter", "enter"], undefined, w); assert.equal(x.after.run, "tidy"); x = await press([...go(job), "down", "enter", "enter"], undefined, w); assert.equal(x.after.run, undefined); x = await press([...go(job), "down", "down", "enter"], undefined, w); assert.match(x.now(), /A demonstration/); x = await press([...go(job), "down", "down", "down", "enter"], undefined, w); assert.match(x.now(), /routes do "Tidy the tests"/);
  assert.doesNotMatch((await press([])).now(), /Carry a job on/, "without the command line behind it, it isn't offered");
});
test("whatever is pressed, in a window of any size, it draws within the window and never fails", async () => {
  let seed = 7; const next = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; }, KEYS = ["up", "down", "down", "down", "enter", "enter", "enter", "right", "left", "esc", "tab", "pagedown", "pageup", "home", "end", "back", "clear", " ", "e", "m", "l", "p", "o", "g", "5", "resize"], sizes: [number, number][] = [[80, 24], [120, 40], [200, 60], [60, 16], [40, 12], [20, 5], [100, 8]];
  for (let run = 0; run < 28; run++) {
    const [cols, rows] = sizes[run % sizes.length]!; let left = 220; const keys: Iterator<string> = { next: () => left-- > 0 ? { done: false, value: KEYS[next(KEYS.length)]! } : { done: true, value: undefined } }, p = pretend(keys, cols, rows, ([0, 4, 8, 24] as Depth[])[run % 4]!), w = world({ first: run % 3 === 0, newer: run % 2 ? "9.9.9" : undefined as any, extra: EXTRA });
    for (let again = 0; left > 0 && again < 400; again++) await app(p.s, w, run % 5 ? { at: "home" } : { at: "job", job: { model: "glm-5.4" } }).catch((e) => { if (!(e instanceof Left)) throw e; });
    for (const f of p.seen) { assert.ok(f.length <= rows, `${f.length} lines in ${rows}`); assert.ok(f.every((l) => !l.includes("\n") && !/undefined|NaN|\[object/.test(l)), f.map(bare).find((l) => /undefined|NaN|\[object|\n/.test(l))); if (cols >= 60 && rows >= 16) assert.match(bare(f.at(-1)!), /esc|enter|carry on|^ *$/); }
  }
});
