// What was seen of the owner's plans over time: how full each window was, and when one ran out. Names of plans, shares and times, for 60 days, in one file on this machine.
// It holds nothing of the work. Nothing sends it anywhere.
import { appendFileSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { Hit, Known, Reading } from "./advice.ts";
import type { State } from "./ledger.ts";

const KEEP = 60 * 864e5, MOST = 1_500_000;
export const historyFile = (home = process.env.ROUTES_HOME ?? join(homedir(), ".routes")) => join(home, "history.jsonl");
const offFile = (home = process.env.ROUTES_HOME ?? join(homedir(), ".routes")) => join(home, "advice.json");
/** What the owner doesn't want to hear. "all" keeps no history either. */
export function quiet(): string[] { try { const o = JSON.parse(readFileSync(offFile(), "utf8")); return Array.isArray(o.off) ? o.off.filter((x: unknown) => typeof x === "string").slice(0, 20) : []; } catch { return []; } }
export function setQuiet(off: string[]): void { const f = offFile(); mkdirSync(dirname(f), { recursive: true, mode: 0o700 }); writeFileSync(f, `${JSON.stringify({ off: [...new Set(off)] })}\n`, { mode: 0o600 }); }
export const forgetHistory = () => rmSync(historyFile(), { force: true });

const sec = (t: string) => Math.round(Date.parse(t) / 1000);
/** The lines that a change of what is known here adds: a share that moved by 2 in 100, a window that began again, a plan that ran out. */
export function news(before: State, after: State): unknown[][] {
  const out: unknown[][] = [];
  for (const [plan, x] of Object.entries(after.left)) { const old = before.left[plan]; if (!Array.isArray(x?.meters) || old?.at === x.at) continue; for (const m of x.meters) { const o = old?.meters?.find((y) => y.window === m.window), again = !o || Math.abs((o.resets ? sec(o.resets) : 0) - (m.resets ? sec(m.resets) : 0)) > 1200; if (again || Math.floor(o.used * 50 + 1e-6) !== Math.floor(m.used * 50 + 1e-6)) out.push(["u", sec(x.at), plan, m.window, Math.round(m.used * 1000) / 1000, ...(m.resets ? [sec(m.resets)] : [])]); } }
  for (const [plan, o] of Object.entries(after.out)) if (o.why === "limit" && !plan.includes("/") && !plan.includes(" ") && !(before.out[plan] && Date.parse(before.out[plan]!.until) > Date.now())) out.push(["x", Math.round(Date.now() / 1000), plan, "limit"]);
  return out;
}
export function keep(lines: unknown[][], file = historyFile()): void { if (!lines.length || quiet().includes("all")) return; try { mkdirSync(dirname(file), { recursive: true, mode: 0o700 }); appendFileSync(file, lines.map((l) => `${JSON.stringify(l)}\n`).join(""), { mode: 0o600 }); if (statSync(file).size > MOST) tidy(file); } catch { /* the work matters more than its history */ } }
export const busy = (plan: string, now = Date.now()) => keep([["x", Math.round(now / 1000), plan, "busy"]]);
/** Keeps 60 days, and never more than two thirds of the most it may hold. */
function tidy(file: string): void { const from = (Date.now() - KEEP) / 1000; let l = readFileSync(file, "utf8").split("\n").filter((x) => { try { return JSON.parse(x)[1] > from; } catch { return false; } }); let size = l.reduce((n, x) => n + x.length + 1, 0), i = 0; while (size > MOST * 2 / 3) size -= l[i++]!.length + 1; l = l.slice(i); const part = `${file}.${process.pid}.new`; writeFileSync(part, `${l.join("\n")}\n`, { mode: 0o600 }); renameSync(part, file); }
export function history(file = historyFile(), now = Date.now()): { readings: Reading[]; hits: Hit[] } {
  const readings: Reading[] = [], hits: Hit[] = []; let text = ""; try { text = readFileSync(file, "utf8"); } catch { return { readings, hits }; } const from = (now - KEEP) / 1000, num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  for (const line of text.split("\n")) { if (!line) continue; let x: unknown; try { x = JSON.parse(line); } catch { continue; } if (!Array.isArray(x) || !num(x[1]) || x[1] < from || typeof x[2] !== "string") continue; if (x[0] === "u" && typeof x[3] === "string" && num(x[4])) readings.push({ t: x[1] * 1000, plan: x[2], window: x[3], used: Math.min(1, Math.max(0, x[4])), ...(num(x[5]) ? { resets: x[5] * 1000 } : {}) }); else if (x[0] === "x" && (x[3] === "limit" || x[3] === "busy")) hits.push({ t: x[1] * 1000, plan: x[2], why: x[3] }); }
  return { readings, hits };
}
/** All that the advice may rest on here. */
export const knownHere = (s: State | undefined, goes_on = false): Known => ({ ...history(), left: s?.left ?? {}, off: quiet(), goes_on });
