// The record of a handover: what happened, when, and how it ended. It is what Routes can show for itself, so it says what wasn't seen as plainly as
// what was. It names programs, times, counts and file names. It holds none of the work: no question, no answer, no line of code.
import { createHash } from "./later.ts";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, sep } from "node:path";
import type { Copy, Since } from "./safe.ts";

export type What = "ran_out" | "moved" | "asked" | "yes" | "no" | "refused" | "closed" | "found_stopped" | "told_to_stop" | "said_stopped" | "copied" | "not_copied" | "started" | "working" | "ended" | "checked" | "put_back";
export interface Event { at: string; what: What; /** Which program. */ who?: string; say?: string; ok?: boolean }
export interface Work { version: "0.1"; id: string; folder: string; from: string; to?: string; model?: string; alone: boolean; rehearsal?: true; events: Event[]; copy?: Copy; since?: { changed: number; added: number; gone: string[] }; check?: { command: string; passed: boolean } }
const home = () => process.env.ROUTES_HOME ?? join(homedir(), ".routes"), dir = () => join(home(), "work"), real = (d: string) => { try { return realpathSync(d); } catch { return d; } };
const put = (f: string, t: string) => { mkdirSync(dir(), { recursive: true, mode: 0o700 }); const part = `${f}.${process.pid}.new`; writeFileSync(part, t, { mode: 0o600 }); renameSync(part, f); };
export const works = (): Work[] => { try { return readdirSync(dir()).filter((f) => f.endsWith(".json")).flatMap((f) => { try { const o = JSON.parse(readFileSync(join(dir(), f), "utf8")); return o?.version === "0.1" && Array.isArray(o.events) ? [o as Work] : []; } catch { return []; } }).sort((a, b) => (b.events[0]?.at ?? "").localeCompare(a.events[0]?.at ?? "")); } catch { return []; } };
export const work = (id: string) => /^[a-z0-9]+$/.test(id) ? works().find((w) => w.id === id) : undefined;
/** Alters a record, or begins one. The last two hundred are kept. */
export function note(id: string, f: (w: Work) => void, begin?: Omit<Work, "version" | "events">): Work | undefined { let w = work(id); if (!w) { if (!begin) return undefined; w = { version: "0.1", ...begin, events: [] }; for (const old of works().slice(199)) rmSync(join(dir(), `${old.id}.json`), { force: true }); } f(w); put(join(dir(), `${id}.json`), `${JSON.stringify(w, null, 2)}\n`); return w; }
export const event = (id: string, what: What, more: Omit<Event, "at" | "what"> = {}, now = Date.now()) => note(id, (w) => { w.events.push({ at: new Date(now).toISOString(), what, ...more }); });

/** A small mark for a folder where the next AI has been started and hasn't yet been seen at work. Looking for it costs nothing, and is all that happens on an ordinary turn. */
const mark = (cwd: string) => join(dir(), `.waiting-${createHash("sha256").update(real(cwd)).digest("hex").slice(0, 24)}`);
export function expect(cwd: string, id: string, program: string): void { put(mark(cwd), JSON.stringify({ id, program })); }
export const forget = (cwd: string) => rmSync(mark(cwd), { force: true });
/** A program did something in this folder. If it is the one that was waited for, that is its first sign of work. */
/** Whether anybody waits at all. This is asked at every step of every AI, so the common "no" is quick. */
const waits = () => { try { return readdirSync(dir()).some((f) => f.startsWith(".waiting-")); } catch { return false; } };
export function seen(cwd: string, program: string): void { if (!waits()) return; const f = mark(cwd); if (!existsSync(f)) return; try { const o = JSON.parse(readFileSync(f, "utf8")); if (o.program !== program) return; rmSync(f, { force: true }); event(o.id, "working", { who: program }); } catch { /* nobody waits */ } }

/** Which programs told of work in which folder in the last few minutes. It is how one that works in the background, with no window, is noticed. */
const lately_ = () => join(dir(), ".lately"), FEW = 5 * 6e4;
/** Who worked where in the last five minutes, as their own programs said. */
export const readLately = (now = Date.now()): { folder: string; program: string; at: number }[] => { try { return (JSON.parse(readFileSync(lately_(), "utf8")) as any[]).filter((x) => now - x.at < FEW && now >= x.at); } catch { return []; } };
export function atWork(cwd: string, program: string, now = Date.now()): void { const folder = real(cwd), l = readLately(now), old = l.find((x) => x.folder === folder && x.program === program); if (old && now - old.at < 20_000) return; put(lately_(), JSON.stringify([...l.filter((x) => x !== old), { folder, program, at: now }].slice(-50))); }
export const lately = (cwd: string, now = Date.now()): string[] => { const d = real(cwd), over = (a: string, b: string) => a === b || a.startsWith(b.endsWith(sep) ? b : b + sep); return [...new Set(readLately(now).filter((x) => over(x.folder, d) || over(d, x.folder)).map((x) => x.program))]; };

/** The last conversation that each program told of, in each folder: by its own name for it, and never what was said. It is how work can be moved before anything runs out. */
export interface Talk { folder: string; program: string; session: string; transcript?: string; pid?: number; at: number }
const talks_ = () => join(dir(), ".talks"), FORTNIGHT = 14 * 864e5;
const talks = (now: number): Talk[] => { try { return (JSON.parse(readFileSync(talks_(), "utf8")) as Talk[]).filter((t) => typeof t?.folder === "string" && typeof t.session === "string" && now - t.at < FORTNIGHT); } catch { return []; } };
export function keepTalk(t: Omit<Talk, "at" | "folder"> & { cwd: string }, now = Date.now()): void { const { cwd, ...more } = t, folder = real(cwd), l = talks(now), old = l.find((y) => y.folder === folder && y.program === t.program); if (old && old.session === t.session && old.pid === t.pid && now - old.at < 20_000) return; put(talks_(), JSON.stringify([...l.filter((y) => y !== old), { folder, ...more, at: now }].slice(-50))); }
/** The newest in this folder, or else in one inside it or round it. In the home folder only its own counts: everything else is inside that. */
export function lastTalk(cwd: string, but?: string, now = Date.now()): Talk | undefined { const d = real(cwd), wide = d === real(homedir()) || d === sep, l = talks(now).filter((t) => t.program !== but).sort((a, b) => b.at - a.at), under = (a: string, b: string) => a.startsWith(b + sep); return l.find((t) => t.folder === d) ?? (wide ? undefined : l.find((t) => under(t.folder, d) || (under(d, t.folder) && t.folder !== real(homedir())))); }

/** Every folder where one was lately at work, the newest first. */
export const talkedIn = (now = Date.now()): { folder: string; program: string }[] => { const l = talks(now).filter((t) => existsSync(t.folder)).sort((a, b) => b.at - a.at); return l.filter((t, i) => l.findIndex((y) => y.folder === t.folder) === i); };

export const when = (w: Work, what: What) => { const e = [...w.events].reverse().find((x) => x.what === what); return e ? Date.parse(e.at) : undefined; };
/** The two times that matter: from the yes to the start, and from the start to the first thing it did. Only what was seen. */
export const times = (w: Work) => { const go = when(w, "said_stopped") ?? when(w, "yes") ?? when(w, "ran_out"), start = when(w, "started"), first = when(w, "working"); return { ...(go !== undefined && start !== undefined && start >= go ? { to_start: Math.round((start - go) / 100) / 10 } : {}), ...(start !== undefined && first !== undefined && first >= start ? { to_work: Math.round((first - start) / 100) / 10 } : {}) }; };
export const count = (s: Since | undefined) => s && { changed: s.changed.length, added: s.added.length, gone: s.gone.slice(0, 50) };
/** How each program has done here, by the owner's own check and nothing else. Rehearsals don't count. */
export function results(all = works()): Record<string, { passed: number; of: number }> { const out: Record<string, { passed: number; of: number }> = {}; for (const w of all) if (w.check && w.to && !w.rehearsal) { const r = out[w.to] ??= { passed: 0, of: 0 }; if (r.of < 10) { r.of++; if (w.check.passed) r.passed++; } } return out; }
