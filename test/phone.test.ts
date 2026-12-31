// A yes from the phone: a made-up ntfy server, a stand-in for each AI, and the real program between them.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { askAway, setTelling, telling } from "../src/tell.ts";

process.env.ROUTES_SEED = fileURLToPath(new URL("./held/v2/registry.json", import.meta.url));
/** As much of ntfy as is used: a topic takes messages, and gives them to whoever listens, those from before too. */
interface Note { topic: string; body: string; title?: string; actions: { label: string; to: string; body: string }[] }
const notes: Note[] = [], ears = new Map<string, Set<ServerResponse>>(), line = (n: Note) => `${JSON.stringify({ event: "message", message: n.body })}\n`;
const server = createServer((q, s) => { const [, topic = "", rest] = new URL(q.url!, "http://x").pathname.split("/"); if (q.method === "POST") { let t = ""; q.on("data", (d) => { t += d; }); q.on("end", () => { const n: Note = { topic, body: t, title: String(q.headers.title ?? ""), actions: String(q.headers.actions ?? "").split("; ").filter(Boolean).map((a) => { const [, label, to, , body] = a.split(", "); return { label: label!, to: to!.split("/").pop()!, body: body!.slice(5) }; }) }; notes.push(n); for (const e of ears.get(topic) ?? []) e.write(line(n)); s.end("{}"); }); }
  else if (rest === "json") { s.writeHead(200); s.write('{"event":"open"}\n'); for (const n of notes.filter((x) => x.topic === topic)) s.write(line(n)); if (!ears.has(topic)) ears.set(topic, new Set()); ears.get(topic)!.add(s); s.on("close", () => ears.get(topic)?.delete(s)); } else s.writeHead(404).end(); });
await new Promise<void>((f) => server.listen(0, "127.0.0.1", f)); const PORT = (server.address() as AddressInfo).port; after(() => { server.closeAllConnections(); server.close(); });
const get = ((u: string, o: any) => fetch(String(u).replace("https://ntfy.sh", `http://127.0.0.1:${PORT}`), o)) as typeof fetch, nap = (ms: number) => new Promise((f) => setTimeout(f, ms)), wait = async (f: () => boolean, say: () => string = () => "") => { for (let i = 0; i < 200 && !f(); i++) await nap(100); assert.ok(f(), say()); };
const press = (n: Note, label: string) => { const a = n.actions.find((x) => x.label === label)!; return get(`https://ntfy.sh/${a.to}`, { method: "POST", body: a.body }); };

test("one press gives one answer, a wrong word gives none, and the reply goes to a topic made up for that question", async () => {
  const ask = (topic: string, o: object = {}) => askAway(`https://ntfy.sh/${topic}`, "Claude Code has run out", "In work.", ["Codex", "OpenCode"], { get, ...o }), last = async (topic: string) => { await wait(() => notes.some((n) => n.topic === topic)); return notes.findLast((n) => n.topic === topic)!; };
  const a = ask("one"), n = await last("one"); assert.deepEqual(n.actions.map((x) => x.label), ["Codex", "OpenCode", "Not now"]); assert.equal(new Set(n.actions.map((x) => x.body)).size, 3); assert.notEqual(n.actions[0]!.to, "one"); assert.match(n.actions[0]!.to, /^routes-yes-[0-9a-f]{36}$/); await get(`https://ntfy.sh/${n.actions[0]!.to}`, { method: "POST", body: "Codex" }); await get(`https://ntfy.sh/${n.actions[0]!.to}`, { method: "POST", body: "yes" }); await press(n, "OpenCode"); await press(n, "Codex"); assert.equal(await a, "OpenCode");
  const b = ask("two"), m = await last("two"); assert.notEqual(m.actions[0]!.to, n.actions[0]!.to); await press(m, "Not now"); assert.equal(await b, false);
  assert.equal(await ask("three", { minutes: 0.005 }), undefined, "nobody answered"); const stop = new AbortController(), c = ask("four", { stop: stop.signal }); await last("four"); stop.abort(); assert.equal(await c, undefined, "answered elsewhere"); assert.equal(await askAway("https://hooks.slack.com/x", "a", "b", ["Codex"], { get }), undefined, "only ntfy can bring an answer back");
});
test("a yes from the phone counts only where its owner has let it, and only by ntfy", () => {
  process.env.ROUTES_HOME = mkdtempSync("/tmp/routes-tell-"); setTelling({ here: true, away: "https://ntfy.sh/x", answer: "change" }); assert.equal(telling().answer, "change"); setTelling({ here: true, away: "https://hooks.slack.com/x", answer: "change" }); assert.equal(telling().answer, undefined); writeFileSync(join(process.env.ROUTES_HOME, "tell.json"), '{"away":"https://ntfy.sh/x","answer":"all"}'); assert.equal(telling().answer, undefined);
});

/** A home, a project, and an AI that writes down how it was started. */
const box = (name: string, answer?: string) => { const d = realpathSync(mkdtempSync("/tmp/routes-phone-")), bin = join(d, "bin"), home = join(d, "home"), dir = join(d, "work"); for (const x of [bin, home, dir, join(home, ".routes")]) mkdirSync(x); const put = (n: string, b: string) => { writeFileSync(join(bin, n), `#!/bin/sh\n${b}\n`); chmodSync(join(bin, n), 0o755); }; writeFileSync(join(dir, "a.txt"), "one");
  put("codex", `[ "$1" = login ] && { echo "Logged in using ChatGPT"; exit 0; }\n[ "$1" = app-server ] && exit 0\n[ "$1" = exec ] && { cat > "${d}/in"; echo "$*" > "${d}/args"; echo '{"type":"item.completed","item":{"type":"agent_message","text":"All done"}}'; echo '{"type":"turn.completed"}'; exit 0; }\nexit 0`); writeFileSync(join(home, ".routes/mine.json"), JSON.stringify({ tiers: ["openai-chatgpt-plus"], met: ["no-credits-held"] })); writeFileSync(join(home, ".routes/tell.json"), JSON.stringify({ here: false, away: `https://ntfy.sh/${name}`, ...(answer ? { answer } : {}) }));
  writeFileSync(join(d, "net.mjs"), `const f = globalThis.fetch; globalThis.fetch = (u, o) => f(String(u).replace("https://ntfy.sh", "http://127.0.0.1:${PORT}"), o);`);
  const env = { PATH: `${bin}:${join(process.execPath, "..")}:/usr/bin:/bin`, HOME: home, ROUTES_HOME: join(home, ".routes"), ROUTES_ADDRESS: "off", ROUTES_SEED: process.env.ROUTES_SEED!, NODE_OPTIONS: `--import ${join(d, "net.mjs")} --disable-warning=ExperimentalWarning`, ROUTES_PARENT: "4194999" }, p = spawn(process.execPath, [fileURLToPath(new URL("../src/heard.ts", import.meta.url)), "claude-code"], { cwd: dir, env, stdio: ["pipe", "ignore", "inherit"] }); p.stdin.end(JSON.stringify({ hook_event_name: "StopFailure", error: "rate_limit", last_assistant_message: "You've hit your session limit", cwd: dir, session_id: "s-1" }));
  const read = (f: string) => existsSync(join(d, f)) ? readFileSync(join(d, f), "utf8") : "", one = (f: string) => { const at = join(home, ".routes", f), n = existsSync(at) ? readdirSync(at).find((x) => x.endsWith(".json")) : undefined; return n ? JSON.parse(readFileSync(join(at, n), "utf8")) : undefined; }; return { d, dir, read, left: () => one("handovers"), work: () => one("work") }; };
test("the whole of it: Claude Code runs out, Codex is pressed on the phone, and Codex goes on by itself with the files copied", async () => {
  const b = box("whole", "change"); await wait(() => notes.some((n) => n.topic === "whole")); const n = notes.find((x) => x.topic === "whole")!; assert.equal(n.title, "Claude Code has run out"); assert.deepEqual(n.actions.map((a) => a.label), ["Codex", "Not now"]); assert.match(n.body, /may change files, which are copied first/); assert.ok(!b.read("args"), "nothing starts before the yes"); await press(n, "Codex");
  await wait(() => notes.filter((x) => x.topic === "whole").length > 1, () => JSON.stringify([b.left(), b.work()])); assert.match(notes.findLast((x) => x.topic === "whole")!.title!, /Codex went on and finished/); assert.match(b.read("args"), /exec/); assert.match(b.read("args"), /workspace-write/); assert.match(b.read("in"), /handover\.md/); const w = b.work().events.map((e: any) => `${e.what} ${e.say ?? ""}`.trim()); assert.ok(w.includes("yes on your phone"), w.join()); assert.ok(w.includes("copied")); assert.equal(b.left().state, "taken");
});
test("not now, and nothing goes on; with no leave for it, the phone is told and shows no button", async () => {
  const b = box("not-now", "read"); await wait(() => notes.some((n) => n.topic === "not-now")); const n = notes.find((x) => x.topic === "not-now")!; assert.match(n.body, /may only read/); await press(n, "Not now"); await wait(() => b.left()?.state === "left"); await nap(300); assert.equal(b.read("args"), "");
  const c = box("only-told"); await wait(() => notes.some((x) => x.topic === "only-told")); assert.deepEqual(notes.find((x) => x.topic === "only-told")!.actions, []); await nap(300); assert.equal(c.read("args"), "");
});
