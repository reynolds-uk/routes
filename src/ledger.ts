// What this machine has learnt by running jobs: which plans are out and until when, what is left, which ways in really answered,
// and which models passed the owner's own check on which kind of job. Counts and times only: no task, answer, key or name is kept.
// One file on the owner's machine, state.json. Nothing sends it anywhere.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { keep, news } from "./history.ts";
import type { Meter, Signal } from "./signals.ts";

export interface Out { until: string; why: Signal["kind"]; /** The time was guessed, because none was said. */ guessed?: true }
export interface Seen { answered: number; limits: number; troubles: number; first: string; last: string }
export interface Tries { /** The last ten, oldest first: 1 passed the owner's check. */ last: number[]; /** The run it was last tried in. */ run: number }
export interface State { version: 1; out: Record<string, Out>; left: Record<string, { meters: Meter[]; at: string; /** The company's own yes or no to ordinary use, where its program gives one. */ may?: boolean }>; seen: Record<string, Seen>; kinds: Record<string, { runs: number; models: Record<string, Tries> }>; /** What a program said of the account it is signed in to: whether it can go on past the plan for money, and the size of the plan. */ told?: Record<string, { on?: boolean; size?: string; /** The model the program is set to, when it says it doesn't offer that one here. */ odd_model?: string; at: string }>; /** US dollars spent by jobs, by seller and month, as the programs said or as reckoned from the price. */ spent: Record<string, Record<string, number>> }
export interface Ledger { read(): State; change(f: (s: State) => void): void }
const blank = (): State => ({ version: 1, out: {}, left: {}, seen: {}, kinds: {}, spent: {} });
const sound = (v: any): State => { const o = (x: any) => x && typeof x === "object" && !Array.isArray(x) ? x : {}; return v?.version === 1 ? { version: 1, out: o(v.out), left: o(v.left), seen: o(v.seen), kinds: o(v.kinds), spent: o(v.spent), ...(v.told ? { told: o(v.told) } : {}) } : blank(); };

/** Kept only while the app runs. For tests, and for apps that keep their own. */
export function memoryLedger(s: State = blank()): Ledger { return { read: () => structuredClone(s), change(f) { f(s); } }; }
export const stateFile = (home = process.env.ROUTES_HOME ?? join(homedir(), ".routes")) => join(home, "state.json");
/** The file. Two jobs running at once don't lose each other's news: each change reads, alters and puts back under a lock. */
export function fileLedger(file = stateFile()): Ledger {
  const read = () => { try { return sound(JSON.parse(readFileSync(file, "utf8"))); } catch { return blank(); } }, lock = `${file}.lock`, nap = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  return { read, change(f) {
    if (!existsSync(dirname(file))) mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    for (let i = 0; ; i++) { try { mkdirSync(lock); break; } catch { try { if (Date.now() - statSync(lock).mtimeMs > 5000) rmSync(lock, { recursive: true, force: true }); } catch { /* gone meanwhile */ } if (i > 400) break; nap(15); } }
    let more: unknown[][] = []; try { const s = read(), was = structuredClone(s); f(s); more = news(was, s); const now = Date.now(); for (const [k, o] of Object.entries(s.out)) if (!(Date.parse(o.until) > now - 7 * 864e5)) delete s.out[k]; const part = `${file}.${process.pid}.new`; writeFileSync(part, `${JSON.stringify(s)}\n`, { mode: 0o600 }); renameSync(part, file); } finally { rmSync(lock, { recursive: true, force: true }); } keep(more, join(dirname(file), "history.jsonl"));
  } };
}
