// One AI at a time in a folder. Before another goes on, the one that ran out must be shown to have stopped: not guessed from its silence, but looked up as a
// process on this machine. Nothing is closed that wasn't recorded by number and by the moment it began, because numbers are used again.
import { createHash } from "./later.ts";
import { spawnSync } from "./later.ts";
import { existsSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, sep } from "node:path";
import { isShared } from "./plugs.ts";

export interface Proc { pid: number; started: string; command: string; /** A server in the background that serves all the windows of that program. It is never closed from here, and being there says nothing of one task. */ shared?: true }
interface Row extends Proc { parent: number }
const home = () => process.env.ROUTES_HOME ?? join(homedir(), ".routes"), dir = () => join(home(), "writers");
/** Everything running here, or nothing if that can't be seen. */
export function processes(): Row[] | undefined {
  // Linux says it in files, so it works in a small cloud workspace that has no `ps`. The moment is counted from the start of the machine, so the start is told too.
  if (process.platform === "linux") try {
    const boot = readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim(), all = readdirSync("/proc").filter((n) => /^\d+$/.test(n)).flatMap((n): Row[] => { try { const s = readFileSync(`/proc/${n}/stat`, "utf8"), end = s.lastIndexOf(")"), f = s.slice(end + 2).split(" "), words = readFileSync(`/proc/${n}/cmdline`, "utf8").replace(/\0+$/, "").replaceAll("\0", " "); return f[0] === "Z" ? [] : [{ pid: Number(n), parent: Number(f[1]), started: `${f[19]} ${boot}`, command: words || s.slice(s.indexOf("(") + 1, end) }]; } catch { return []; } });
    if (all.some((x) => x.pid === process.pid)) return all;
  } catch { /* ask ps, then */ }
  const r = spawnSync("ps", ["-axww", "-o", "pid=,ppid=,lstart=,command="], { encoding: "utf8", timeout: 10_000, maxBuffer: 50_000_000, env: { ...process.env, LC_ALL: "C", TZ: "UTC" } }); if (r.status !== 0) return undefined;
  return readPs(r.stdout);
}
/** What `ps` prints, on a Mac or on Linux. */
export function readPs(text: string): Row[] {
  return text.split("\n").flatMap((l) => { const m = /^\s*(\d+)\s+(\d+)\s+(\w{3}\s+\w{3}\s+\d+\s+[\d:]{8}\s+\d{4})\s+(.*)$/.exec(l); return m ? [{ pid: Number(m[1]), parent: Number(m[2]), started: m[3]!.replace(/\s+/g, " "), command: m[4]! }] : []; });
}
/** Whether a process is this program: by its own name, or as a script that Node or Bun runs. */
export const isProgram = (command: string, name: string) => { if (name === "hermes" && /\bhermes_cli[./]main\b/.test(command)) return true; /* Python runs it, by the name of its module. */ const [a = "", b = ""] = command.split(/\s+/), n = (s: string) => basename(s).replace(/\.(?:js|cjs|mjs|exe)$/, ""); return n(a) === name || (/^(?:node|bun|deno)$/.test(n(a)) && (n(b) === name || new RegExp(`/${name}(?:-code|-ai)?/`).test(b))); };
/** The AI program that called this one, found from the process that did. Only a shell may stand between them. Anything else, and it isn't known:
 *  an AI may itself have been started by another, and climbing past it would name the wrong one. */
export function caller(from: number, name: string, all = processes()): Proc | undefined { let p = all?.find((x) => x.pid === from); for (let i = 0; p && i < 3; i++) { if (isProgram(p.command, name)) { const up = all!.find((x) => x.pid === p!.parent); if (isShared(name, p.command)) return { pid: p.pid, started: p.started, command: name, shared: true }; /* a window's own server speaks for the window */ if (/\sserve\s.*--stdio\b/.test(p.command) && up && isProgram(up.command, name)) p = up; return { pid: p.pid, started: p.started, command: name }; } if (!/^-?(?:\S*\/)?(?:sh|bash|zsh|dash|fish)$/.test(p.command.split(/\s+/)[0] ?? "")) return undefined; p = all!.find((x) => x.pid === p!.parent); } return undefined; }
const still = (p: Proc, all: Row[]) => all.find((x) => x.pid === p.pid && x.started === p.started);
const under = (pid: number, all: Row[]): Row[] => all.filter((x) => x.parent === pid).flatMap((x) => [x, ...under(x.pid, all)]);
export type Stood = { is: "gone" } | { is: "open"; proc: Proc } | { is: "unknown"; why: string; /** Its work is in a server that goes on when a window is closed. */ background?: true };
/** Whether the AI that ran out is still there. */
export function stands(p: Proc | undefined): Stood { if (!p) return { is: "unknown", why: "it didn't say which process it was" }; const all = processes(), now = all && still(p, all); if (p.shared || (now && isShared(p.command, now.command))) return { is: "unknown", why: "its work is in the background", background: true }; return !all ? { is: "unknown", why: "this machine doesn't say what is running" } : now ? { is: "open", proc: p } : { is: "gone" }; }
const nap = (ms: number) => new Promise((f) => setTimeout(f, ms));
/** Closes it the ordinary way, and waits to see it gone. Only one that is at work in this folder, and never one that this runs inside of. What it had started and left running is named, and never closed here: it may be the owner's. */
export async function close(p: Proc, cwd: string, ms = 10_000): Promise<{ closed: boolean; left: Proc[] }> {
  const before = processes() ?? [], me = still(p, before); if (p.shared || (me && isShared(p.command, me.command))) return { closed: false, left: [] }; if (!me) return { closed: true, left: [] }; const kids = under(p.pid, before);
  const at = folders([p.pid])?.get(p.pid); if (kids.some((k) => k.pid === process.pid) || !at || !overlap(real(at), real(cwd)) || real(at) === sep) return { closed: false, left: [] }; try { process.kill(p.pid, "SIGTERM"); } catch { return { closed: false, left: [] }; }
  for (const end = Date.now() + ms; ;) { await nap(150); const now = processes(); if (now && !still(p, now)) {
    // What it had started is given a moment to end by itself. Our own listener is no danger to the files.
    const rest = kids.filter((k) => !/[\\/](?:heard|cli)\.(?:js|ts)\b/.test(k.command)); let left = rest; for (const till = Date.now() + 4000; ;) { const last = processes() ?? now; left = rest.filter((k) => still(k, last)); if (!left.length || Date.now() > till) return { closed: true, left }; await nap(250); }
  } if (Date.now() > end) return { closed: false, left: [] }; }
}
/** Where a process is at work. */
function folders(pids: number[]): Map<number, string> | undefined {
  const out = new Map<number, string>(); if (!pids.length) return out;
  if (process.platform === "linux") { for (const p of pids) try { out.set(p, readlinkSync(`/proc/${p}/cwd`)); } catch { /* somebody else's, or gone */ } return out; }
  const r = spawnSync(existsSync("/usr/sbin/lsof") ? "/usr/sbin/lsof" : "lsof", [/* a Mac keeps it where not every path leads */ "-a", "-d", "cwd", "-p", pids.join(","), "-Fpn"], { encoding: "utf8", timeout: 10_000 }); if (r.error) return undefined; let at = 0; for (const l of r.stdout.split("\n")) if (l[0] === "p") at = Number(l.slice(1)); else if (l[0] === "n") out.set(at, l.slice(1)); return out;
}
const real = (d: string) => { try { return realpathSync(d); } catch { return d; } }, overlap = (a: string, b: string) => a === b || a.startsWith(b.endsWith(sep) ? b : b + sep) || b.startsWith(a.endsWith(sep) ? a : a + sep);
/** Which of these programs have a shared server running in the background here. What it is at work on can't be seen from outside. */
export const background = (names: string[]): string[] => { const all = processes() ?? []; return names.filter((n) => all.some((x) => isProgram(x.command, n) && isShared(n, x.command))); };
/** Other AI programs at work in this folder, in one above it or below it. Undefined: it can't be seen. The home folder and the top of the disk say nothing. */
export function others(cwd: string, names: string[], but: Proc[] = [], skip: (name: string, line: string) => boolean = () => false): Proc[] | undefined {
  const all = processes(); if (!all) return undefined; const mine = new Set<number>(); for (let p = all.find((x) => x.pid === process.pid); p; p = all.find((x) => x.pid === p!.parent)) { if (mine.has(p.pid)) break; mine.add(p.pid); }
  const l = all.filter((x) => !mine.has(x.pid) && !but.some((b) => b.pid === x.pid && b.started === x.started) && names.some((n) => isProgram(x.command, n) && !isShared(n, x.command) && !skip(n, x.command))), at = folders(l.map((x) => x.pid)); if (!at) return undefined; const here = real(cwd), wide = new Set([real(homedir()), sep]);
  // One program is often several processes: only the topmost of each is told.
  return l.filter((x) => { const d = at.get(x.pid); return d && !wide.has(real(d)) && overlap(real(d), here); }).filter((x, _i, k) => !k.some((y) => y.pid === x.parent)).map((x) => ({ pid: x.pid, started: x.started, command: names.find((n) => isProgram(x.command, n))! }));
}

interface Lease extends Proc { folder: string; program: string; work: string; at: string }
/** The right to change files in a folder. Held by a living process, and lost when it is gone. */
export function hold(cwd: string, program: string, work: string): { free: () => void } | { held: Lease } {
  const folder = real(cwd), f = join(dir(), `${createHash("sha256").update(folder).digest("hex").slice(0, 24)}.json`), gate = join(dir(), ".gate"); mkdirSync(dir(), { recursive: true, mode: 0o700 });
  for (const end = Date.now() + 5000; ;) { try { mkdirSync(gate); break; } catch { try { if (Date.now() - statSync(gate).mtimeMs > 15_000) { rmSync(gate, { recursive: true, force: true }); continue; } } catch { continue; } if (Date.now() > end) return { held: { folder, program: "", work: "", at: "", pid: 0, started: "", command: "" } }; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40); } }
  try {
    const all = processes(), me = all?.find((x) => x.pid === process.pid);
    for (const n of readdirSync(dir())) { if (!n.endsWith(".json")) continue; let l: Lease; try { l = JSON.parse(readFileSync(join(dir(), n), "utf8")); } catch { rmSync(join(dir(), n), { force: true }); continue; } const alive = all ? !!still(l, all) : (() => { try { process.kill(l.pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === "EPERM"; } })(); if (!alive) { rmSync(join(dir(), n), { force: true }); continue; } if (overlap(l.folder, folder)) return { held: l }; }
    const mine: Lease = { folder, program, work, at: new Date().toISOString(), pid: process.pid, started: me?.started ?? "", command: "routes" }, part = `${f}.${process.pid}.new`; writeFileSync(part, JSON.stringify(mine), { mode: 0o600 }); renameSync(part, f);
    return { free: () => { try { if (JSON.parse(readFileSync(f, "utf8")).pid === process.pid) rmSync(f, { force: true }); } catch { /* gone */ } } };
  } finally { rmSync(gate, { recursive: true, force: true }); }
}
