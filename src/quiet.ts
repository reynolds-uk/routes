// Codex, OpenCode 2 and Hermes can keep their work in one server in the background, shared by all their windows, so that a closed window shows nothing.
// The server itself knows what is running, and tells its owner's other programs. So it is asked, and its owner needn't be. Only which tasks are at work and
// in which folder is taken from what it says. It is a local call, by the program's own door, and nothing goes over the network. Read in their code:
// https://github.com/openai/codex (0.180.0, app-server-transport and app-server-protocol) and https://github.com/anomalyco/opencode (2.7.0, `opencode api`).
import { aside } from "./aside.ts";
import { spawn } from "./later.ts";
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
/** Looked up only when a program is asked: naming it at the top loads everything Node.js has for the web, in every run. */
const request = (o: import("node:http").RequestOptions) => process.getBuiltinModule("node:http").request(o);
import { homedir } from "node:os";
import { join, sep } from "node:path";
import { background, processes } from "./writer.ts";

/** idle: nothing of it is at work in this folder. `stopped`: it was, and was told to stop, and did. busy: something is, and `mine` is the task that was asked about. */
export type Quiet = { is: "idle"; stopped?: true } | { is: "busy"; mine: boolean } | { is: "unknown" };
interface Task { id: string; folder: string }
const real = (d: string) => { try { return realpathSync(d); } catch { return d; } }, over = (a: string, b: string) => a === b || a.startsWith(b.endsWith(sep) ? b : b + sep) || b.startsWith(a.endsWith(sep) ? a : a + sep);

/** A few questions to a server that speaks JSON over a WebSocket on a local socket. Undefined: it didn't answer. */
export function overSocket(path: string, talk: (ask: (method: string, params: object) => Promise<any>, tell: (method: string, params: object) => void) => Promise<Task[] | undefined>, ms = 6000): Promise<Task[] | undefined> {
  return new Promise((done) => {
    let over_ = false, close = () => {}; const end = (x?: Task[]) => { if (over_) return; over_ = true; clearTimeout(t); close(); done(x); }, t = setTimeout(() => end(), ms), wait = new Map<number, (m: any) => void>(); let n = 0;
    const q = request({ socketPath: path, path: "/", headers: { Host: "localhost", Connection: "Upgrade", Upgrade: "websocket", "Sec-WebSocket-Version": "13", "Sec-WebSocket-Key": randomBytes(16).toString("base64") } }); q.on("error", () => end()); q.on("response", (r) => { r.resume(); end(); });
    q.on("upgrade", (_r, s, head) => {
      close = () => s.destroy(); s.on("error", () => end()); s.on("close", () => end()); let buf = Buffer.alloc(0), parts: Buffer[] = [];
      const send = (o: object) => { const b = Buffer.from(JSON.stringify({ jsonrpc: "2.0", ...o })), mask = randomBytes(4), h = b.length < 126 ? Buffer.from([0x81, 0x80 | b.length]) : b.length < 65536 ? Buffer.from([0x81, 0xfe, b.length >> 8, b.length & 255]) : undefined; if (!h) return end(); for (let i = 0; i < b.length; i++) b[i]! ^= mask[i % 4]!; s.write(Buffer.concat([h, mask, b])); };
      const take = (d: Buffer) => { buf = Buffer.concat([buf, d]); if (buf.length > 50_000_000) return end(); for (;;) { if (buf.length < 2) return; let len = buf[1]! & 127, at = 2; if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); at = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); at = 10; } if (buf.length < at + len) return;
        const code = buf[0]! & 15, last = !!(buf[0]! & 128), body = buf.subarray(at, at + len); buf = buf.subarray(at + len); if (code === 8) return end(); if (code > 2) continue; parts.push(Buffer.from(body)); if (!last) continue; let m: any; try { m = JSON.parse(Buffer.concat(parts).toString("utf8")); } catch { /* not for us */ } parts = []; if (m && wait.has(m.id) && !m.method) { const f = wait.get(m.id)!; wait.delete(m.id); f(m.error ? undefined : m.result); } } };
      s.on("data", take); if (head.length) take(head); talk((method, params) => new Promise((f) => { const id = ++n; wait.set(id, f); send({ id, method, params }); }), (method, params) => send({ method, params })).then(end, () => end());
    }); q.end();
  });
}
/** Codex's tasks that are at work now. */
const codexTasks = (): Promise<Task[] | undefined> => {
  const f = join(process.env.CODEX_HOME ?? join(homedir(), ".codex"), "app-server-control/app-server-control.sock"); if (!existsSync(f)) return Promise.resolve(undefined);
  return overSocket(f, async (ask, tell) => { if (!await ask("initialize", { clientInfo: { name: "routes", title: "Routes", version: "1" } })) return undefined; tell("initialized", {}); const out: Task[] = []; let cursor: string | undefined;
    for (let page = 0; page < 20; page++) { const l = await ask("thread/loaded/list", { limit: 100, ...(cursor ? { cursor } : {}) }); if (!Array.isArray(l?.data)) return undefined; const all = await Promise.all(l.data.map((threadId: string) => ask("thread/read", { threadId }))); for (const [i, a] of all.entries()) { const th = a?.thread; if (typeof th?.status?.type !== "string" || typeof th.cwd !== "string") return undefined; if (th.status.type === "active") out.push({ id: String(l.data[i]), folder: th.cwd }); } cursor = l.nextCursor ?? undefined; if (!cursor) return out; }
    return undefined; });
};
/** One of OpenCode's own calls, by its own command. */
const api = (words: string[], ms = 8000) => new Promise<any>((done) => { const p = spawn("opencode", ["api", ...words], { cwd: aside(), env: { ...process.env, NO_COLOR: "1" }, stdio: ["ignore", "pipe", "ignore"] }); let out = ""; const t = setTimeout(() => { p.kill(); done(undefined); }, ms); p.on("error", () => { clearTimeout(t); done(undefined); }); p.stdout.on("data", (d) => { out += d; }); p.on("close", (c) => { clearTimeout(t); try { done(c === 0 ? JSON.parse(out) : undefined); } catch { done(undefined); } }); });
const opencodeTasks = async (): Promise<Task[] | undefined> => { const l = (await api(["session.active"]))?.data; if (!l || typeof l !== "object") return undefined; const ids = Object.keys(l).slice(0, 50), all = await Promise.all(ids.map((id) => api(["session.get", "--param", `sessionID=${id}`]))); const out = all.map((x, i) => ({ id: ids[i]!, folder: x?.data?.location?.directory })); return out.every((x) => typeof x.folder === "string") ? out : undefined; };

/** Hermes' gateway keeps no list that can be asked for. What Routes put in it writes down which conversations are at work, and takes each away when its turn is over. */
const hermesTasks = async (): Promise<Task[] | undefined> => { const d = join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "hermes"), pids = new Set(processes()?.map((x) => x.pid)); if (!existsSync(d)) return undefined;
  return readdirSync(d).filter((f) => f.endsWith(".json")).flatMap((f) => { try { const o = JSON.parse(readFileSync(join(d, f), "utf8")); return pids.has(o.pid) ? [{ id: String(o.id), folder: typeof o.folder === "string" ? o.folder : sep }] : []; } catch { return []; } }); };
const ASK: Record<string, () => Promise<Task[] | undefined>> = { codex: codexTasks, opencode: opencodeTasks, hermes: hermesTasks };
/** What the program's own server says of this folder. With `stop`, the one task that ran out is told to stop if it is still going. No other task is ever stopped from here. */
export async function quiet(program: string, cwd: string, session?: string, stop = false): Promise<Quiet> {
  if (!ASK[program]) return { is: "unknown" }; if (!background([program]).length) return { is: "idle" };
  const here = async () => (await ASK[program]!())?.filter((t) => over(real(t.folder), real(cwd))); let l = await here(); if (!l) return { is: "unknown" }; if (!l.length) return { is: "idle" };
  const mine = !!session && l.some((t) => t.id === session); if (!mine || !stop || program !== "opencode" || !/^[\w-]+$/.test(session!)) return { is: "busy", mine };
  await api(["session.interrupt", "--param", `sessionID=${session}`]); for (let i = 0; i < 5; i++) { l = await here(); if (!l) return { is: "unknown" }; if (!l.length) return { is: "idle", stopped: true }; await new Promise((f) => setTimeout(f, 500)); } return { is: "busy", mine: l.some((t) => t.id === session) };
}
