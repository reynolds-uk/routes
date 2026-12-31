import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { copy, putBack, since, tooWide } from "../src/safe.ts";
import { background, caller, close, hold, isProgram, others, processes, readPs, stands } from "../src/writer.ts";
import { isShared } from "../src/plugs.ts";

process.env.ROUTES_HOME = mkdtempSync(join(tmpdir(), "routes-safe-home-"));
const fresh = () => realpathSync(mkdtempSync(join(tmpdir(), "routes-safe-"))), git = (d: string, ...a: string[]) => execFileSync("git", ["-c", "user.name=a", "-c", "user.email=a@b", ...a], { cwd: d, encoding: "utf8" });
const repo = () => { const d = fresh(); git(d, "init", "-q"); writeFileSync(join(d, ".gitignore"), "dist\n"); writeFileSync(join(d, "a.txt"), "one\n"); writeFileSync(join(d, "b.txt"), "bee\n"); writeFileSync(join(d, "gone.txt"), "x\n"); git(d, "add", "-A"); git(d, "commit", "-qm", "first"); return d; };
const nap = (ms: number) => new Promise((f) => setTimeout(f, ms));

test("a copy holds changed, staged, new, deleted, odd and binary files, and changes nothing of the owner's", () => {
  const d = repo(), odd = "a file*[1] \n name.bin"; writeFileSync(join(d, "a.txt"), "two\n"); git(d, "add", "a.txt"); writeFileSync(join(d, "a.txt"), "three\n"); rmSync(join(d, "gone.txt")); writeFileSync(join(d, odd), Buffer.from([0, 255, 1, 0])); mkdirSync(join(d, "deep/er"), { recursive: true }); writeFileSync(join(d, "deep/er/new.ts"), "new\n"); symlinkSync("a.txt", join(d, "link")); mkdirSync(join(d, "dist")); writeFileSync(join(d, "dist/out.js"), "built\n"); writeFileSync(join(d, ".env"), "KEY=abc\n"); writeFileSync(join(d, ".env.example"), "KEY=\n"); mkdirSync(join(d, "other")); git(join(d, "other"), "init", "-q");
  const before = [git(d, "status", "--porcelain=v2", "-z"), git(d, "stash", "list"), git(d, "branch", "-a"), git(d, "log", "--oneline"), git(d, "diff", "--cached")], c = copy(d, "one");
  assert.equal(c.kind, "git"); assert.deepEqual([git(d, "status", "--porcelain=v2", "-z"), git(d, "stash", "list"), git(d, "branch", "-a"), git(d, "log", "--oneline"), git(d, "diff", "--cached")], before);
  assert.deepEqual(c.left_out.map((x) => x.name).sort(), [".env", "other/"]); const held = git(d, "ls-tree", "-r", "-z", "--name-only", c.at!).split("\0").filter(Boolean).sort(); assert.deepEqual(held, [".env.example", ".gitignore", "a.txt", "b.txt", "deep/er/new.ts", "link", odd].sort()); assert.equal(git(d, "show", `${c.at}:a.txt`), "three\n"); assert.equal(git(d, "show", `${c.staged}:a.txt`), "two\n");
  // Another AI goes on, and makes a mess of it.
  writeFileSync(join(d, "a.txt"), "ruined\n"); rmSync(join(d, odd)); rmSync(join(d, "deep"), { recursive: true }); writeFileSync(join(d, "junk.txt"), "junk\n"); git(d, "add", "-A", "--", "junk.txt", "a.txt"); git(d, "commit", "-qm", "theirs");
  assert.deepEqual(since(d, c), { changed: ["a.txt"], added: ["junk.txt"], gone: [odd, "deep/er/new.ts"] });
  const { now, done } = putBack(d, c, "two"); assert.equal(done.gone.length, 2); assert.equal(readFileSync(join(d, "a.txt"), "utf8"), "three\n"); assert.deepEqual([...readFileSync(join(d, odd))], [0, 255, 1, 0]); assert.equal(readFileSync(join(d, "deep/er/new.ts"), "utf8"), "new\n"); assert.ok(!existsSync(join(d, "junk.txt"))); assert.equal(readFileSync(join(d, ".env"), "utf8"), "KEY=abc\n"); assert.equal(readFileSync(join(d, "dist/out.js"), "utf8"), "built\n"); assert.match(git(d, "log", "--oneline"), /theirs/);
  // And the putting back can itself be put back.
  putBack(d, now, "three"); assert.equal(readFileSync(join(d, "a.txt"), "utf8"), "ruined\n"); assert.ok(existsSync(join(d, "junk.txt")));
});
test("a copy works before the first commit, below the top, in a second worktree and in the middle of a merge", () => {
  const e = fresh(); git(e, "init", "-q"); writeFileSync(join(e, "x"), "1"); assert.equal(copy(e, "n").kind, "git"); mkdirSync(join(e, "sub")); const c = copy(join(e, "sub"), "n2"); writeFileSync(join(e, "x"), "2"); assert.deepEqual(since(join(e, "sub"), c)!.changed, ["x"]);
  const d = repo(), w = `${d}-tree`; git(d, "worktree", "add", "-q", w, "-b", "side"); writeFileSync(join(w, "a.txt"), "side\n"); const k = copy(w, "w"); assert.equal(git(w, "show", `${k.at}:a.txt`), "side\n"); git(w, "commit", "-qam", "side"); writeFileSync(join(d, "a.txt"), "main\n"); git(d, "commit", "-qam", "main"); try { git(d, "merge", "side"); } catch { /* it clashes, as meant */ }
  const m = copy(d, "m"); assert.equal(m.kind, "git"); assert.match(git(d, "show", `${m.at}:a.txt`), /<<<<<<<[\s\S]*main[\s\S]*side/); assert.match(git(d, "status"), /both modified/);
});
test("outside git the files are copied to one side, keys are left out, and a folder too odd to copy is said to be uncopied", () => {
  const d = fresh(); writeFileSync(join(d, "a"), "1"); writeFileSync(join(d, "server.pem"), "k"); mkdirSync(join(d, "node_modules")); writeFileSync(join(d, "node_modules/z"), "z"); const c = copy(d, "plain"); assert.equal(c.kind, "files"); assert.equal(c.files, 1); assert.deepEqual(c.left_out.map((x) => x.name), ["server.pem"]);
  writeFileSync(join(d, "a"), "2"); writeFileSync(join(d, "b"), "b"); assert.deepEqual(since(d, c), { changed: ["a"], added: ["b"], gone: [] }); putBack(d, c, "plain2"); assert.equal(readFileSync(join(d, "a"), "utf8"), "1"); assert.ok(!existsSync(join(d, "b"))); assert.equal(readFileSync(join(d, "server.pem"), "utf8"), "k");
  const g = repo(); writeFileSync(join(g, ".git/HEAD"), "nonsense"); const bad = copy(g, "bad"); if (bad.kind === "none") assert.ok(bad.why); assert.throws(() => copy(d, "../x"));
});
/** A stand-in for an AI program: its own name, a child of its own if asked, and the ordinary answer to being closed. */
function pretend(name: string, cwd: string, how = "exec sleep 60") { const b = mkdtempSync(join(tmpdir(), "routes-bin-")), f = join(b, name); writeFileSync(f, `#!${process.execPath}\n${how.startsWith("js:") ? how.slice(3) : "setInterval(()=>{},1e3)"}\n`); chmodSync(f, 0o755); return spawn(process.execPath, [f], { cwd, stdio: "ignore" }); }
test("whether the first AI has stopped is looked up, by its number and the moment it began", async () => {
  assert.ok(isProgram("/Users/a/.local/bin/claude --resume x", "claude") && isProgram("node /opt/lib/node_modules/@openai/codex/bin/codex.js", "codex") && isProgram("claude", "claude")); assert.ok(!isProgram("vim claude.md", "claude") && !isProgram("node /x/claude-helper/run.js", "claude") && !isProgram("grep codex", "codex"));
  const d = fresh(), p = pretend("claude", d); await nap(400); const me = caller(p.pid!, "claude")!; assert.equal(me.pid, p.pid); assert.equal(caller(process.pid, "claude"), undefined, "an AI further up, that started this test, is not the one that spoke"); assert.equal(stands(me).is, "open"); assert.equal(stands({ ...me, started: "Thu Jan 1 00:00:00 1970" }).is, "gone", "the same number, another program"); assert.equal(stands(undefined).is, "unknown");
  assert.equal((await close(me, fresh())).closed, false, "one at work elsewhere is not the one that ran out"); assert.equal(stands(me).is, "open"); const r = await close(me, d); assert.deepEqual(r, { closed: true, left: [] }); assert.equal(stands(me).is, "gone"); assert.deepEqual(await close(me, d), { closed: true, left: [] });
  // One that won't go is told, not forced; what one leaves running is named, not closed.
  const q = pretend("claude", d, "js:process.on('SIGTERM',()=>{});setInterval(()=>{},1e3)"); await nap(400); const stuck = caller(q.pid!, "claude")!; assert.equal((await close(stuck, d, 900)).closed, false); assert.equal(stands(stuck).is, "open"); q.kill("SIGKILL");
  const k = pretend("claude", d, "js:require('child_process').spawn(process.execPath,['-e','setInterval(()=>{},1e3)'],{detached:true,stdio:'ignore'});setInterval(()=>{},1e3)"); await nap(600); const l = await close(caller(k.pid!, "claude")!, d); assert.equal(l.closed, true); assert.equal(l.left.length, 1); process.kill(l.left[0]!.pid, "SIGKILL");
});
test("a Mac's own list of what is running is read, and the program is found through the shell that spoke for it", () => {
  const l = readPs("    1     0 Mon Dec 28 07:02:11 2026     /sbin/launchd\n  812     1 Wed Dec 30 09:00:01 2026     /System/Applications/Utilities/Terminal.app/Contents/MacOS/Terminal\n 9001   812 Wed Dec 30 20:14:55 2026     -zsh\n 9100  9001 Wed Dec 30 20:15:02 2026     claude\n 9155  9100 Wed Dec 30 22:36:29 2026     /bin/sh -c i=$(cat); (printf %s\n 9200  9001 Fri Jan  1 08:05:09 2027     node /opt/homebrew/bin/codex\n");
  assert.equal(l.length, 6); assert.deepEqual(caller(9155, "claude", l), { pid: 9100, started: "Wed Dec 30 20:15:02 2026", command: "claude" }); assert.equal(caller(9200, "codex", l)!.started, "Fri Jan 1 08:05:09 2027"); assert.equal(caller(9200, "claude", l), undefined);
});
test("another AI at work in the folder, above it or below it is seen; one next door, or in the home folder, isn't", async () => {
  const d = fresh(), sub = join(d, "sub"); mkdirSync(sub); const a = pretend("codex", sub), b = pretend("codex", `${mkdtempSync(join(tmpdir(), "routes-next-"))}`); await nap(500);
  const seen = others(d, ["claude", "codex", "opencode"]); assert.deepEqual(seen?.map((x) => x.pid), [a.pid]); assert.deepEqual(others(d, ["codex"], [caller(a.pid!, "codex")!]), []); a.kill("SIGKILL"); b.kill("SIGKILL");
});
test("one writer at a time: the same folder, one above and one below are refused, and a holder that has died holds nothing", async () => {
  const d = fresh(), sub = join(d, "x"); mkdirSync(sub); const a = hold(d, "codex", "w1"); assert.ok("free" in a); assert.ok("held" in hold(d, "codex", "w2")); assert.ok("held" in hold(sub, "codex", "w2")); assert.ok("free" in hold(`${fresh()}`, "codex", "w3")); (a as any).free(); const b = hold(sub, "opencode", "w4"); assert.ok("free" in b); const no = hold(d, "codex", "w5"); assert.equal((no as any).held.program, "opencode"); (b as any).free();
  const go = `import { hold } from ${JSON.stringify(new URL("../src/writer.ts", import.meta.url).href)}; const h = hold(${JSON.stringify(d)}, "codex", String(process.pid)); process.stdout.write("free" in h ? "yes" : "no"); await new Promise((f) => setTimeout(f, 1500));`, l = await Promise.all(Array.from({ length: 6 }, () => new Promise<string>((f) => { let o = ""; const p = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", "--input-type=module", "-e", go], { env: process.env }); p.stdout.on("data", (x) => { o += x; }); p.on("close", () => f(o)); })));
  assert.equal(l.filter((x) => x === "yes").length, 1, l.join()); assert.ok("free" in hold(d, "codex", "after")); assert.ok(processes()!.length > 1);
});
test("a program that works in the background isn't taken for stopped when its window is closed, and what its windows share is never closed", async () => {
  // As the real ones are started: codex-rs/app-server-daemon (0.172.0) and packages/cli/src/services (2.7.0).
  assert.ok(isShared("codex", "/Users/a/.codex/packages/app-server-daemon/releases/0.172.0/bin/codex app-server --listen unix:// --analytics-default-enabled --managed-daemon") && isShared("opencode", "/opt/homebrew/bin/opencode serve --service"));
  assert.ok(!isShared("codex", "codex app-server") && !isShared("codex", "codex --managed-daemon") && !isShared("codex", "codex --no-daemon x") && !isShared("opencode", "opencode serve --stdio --port 0") && !isShared("claude", "claude app-server --managed-daemon"));
  const l = readPs("  10     1 Wed Dec 30 09:00:01 2026     /x/bin/codex app-server --listen unix:// --managed-daemon\n  11    10 Wed Dec 30 09:00:02 2026     /bin/sh -c hook\n  20     5 Wed Dec 30 09:00:03 2026     opencode --standalone\n  21    20 Wed Dec 30 09:00:04 2026     opencode serve --stdio --port 0\n  30     5 Wed Dec 30 09:00:05 2026     codex --no-daemon\n");
  assert.equal(caller(11, "codex", l)?.shared, true); assert.deepEqual([caller(21, "opencode", l)?.pid, caller(21, "opencode", l)?.shared], [20, undefined], "a window's own server speaks for the window"); assert.equal(caller(30, "codex", l)?.shared, undefined);
  const d = fresh(), b = mkdtempSync(join(tmpdir(), "routes-bin-")), f = join(b, "codex"); writeFileSync(f, "setInterval(()=>{},1e3)\n"); const p = spawn(process.execPath, [f, "app-server", "--listen", "unix://", "--managed-daemon"], { cwd: d, stdio: "ignore" }); await nap(400);
  try {
    const it = caller(p.pid!, "codex")!; assert.equal(it.shared, true); const s = stands(it); assert.ok(s.is === "unknown" && s.background); const { shared: _s, ...older } = it; assert.equal(stands(older).is, "unknown", "a record from before this is judged by what is running"); assert.deepEqual(await close(it, d), { closed: false, left: [] }); assert.deepEqual(await close(older, d), { closed: false, left: [] }); assert.equal(p.exitCode, null);
    assert.deepEqual(others(d, ["codex"]), [], "the server isn't at work in the folder it was first started from"); assert.deepEqual(background(["codex", "claude"]), ["codex"]);
  } finally { p.kill("SIGKILL"); } await nap(100); assert.equal(stands({ pid: p.pid!, started: "x", command: "codex", shared: true }).is, "unknown", "the server gone or begun again shows nothing of the task");
});
test("the home folder, one above it and the whole disk aren't projects: nothing is copied there, and nobody is let loose in them", () => {
  const h = mkdtempSync(join(tmpdir(), "routes-wide-")), was = process.env.HOME; process.env.HOME = h; try {
    writeFileSync(join(h, "a.txt"), "a"); mkdirSync(join(h, "project")); writeFileSync(join(h, "project/b.txt"), "b"); for (const d of [h, dirname(h), "/"]) assert.equal(tooWide(d), true, d); assert.equal(tooWide(join(h, "project")), false); assert.equal(tooWide(`${h}-other`), false);
    const c = copy(h, "wide1"); assert.equal(c.kind, "none"); assert.match(c.why!, /home folder/); assert.equal(copy(join(h, "project"), "wide2").kind, "files");
  } finally { process.env.HOME = was; }
});
