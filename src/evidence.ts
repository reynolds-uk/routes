// What really happened, kept the same way for a job and for a handover: which program, which model where it is known, how long, what the owner's own check
// said, and whether a person had to step in. It holds none of the work: no task, no answer, no line of code. It stays on this machine.
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { when, works, type Work } from "./work.ts";

export interface Try { program: string; model?: string; ended: string }
export interface Did { version: "0.1"; id: string; kind: "job" | "handover"; at: string; /** Every way that was tried, in order. */ tries: Try[]; /** The one that finished it, if one did. */ program?: string; model?: string; minutes?: number; check: "passed" | "not_passed" | "none"; /** How many times a person had to answer something. */ asked: number; ended: "done" | "not_good_enough" | "no_way_open" | "nothing_allowed" | "stopped" | "not_known" }
const home = () => process.env.ROUTES_HOME ?? join(homedir(), ".routes"), file = () => join(home(), "did.jsonl"), KEEP = 500;
export const jobsDone = (): Did[] => { try { return readFileSync(file(), "utf8").split("\n").flatMap((l) => { try { const o = JSON.parse(l); return o?.version === "0.1" && Array.isArray(o.tries) ? [o as Did] : []; } catch { return []; } }); } catch { return []; } };
/** Adds one job. One line each, so two jobs that end together don't lose each other's. */
export function did(d: Omit<Did, "version" | "kind">): void {
  try { mkdirSync(home(), { recursive: true, mode: 0o700 }); appendFileSync(file(), `${JSON.stringify({ version: "0.1", kind: "job", ...d })}\n`, { mode: 0o600 }); const l = existsSync(file()) ? readFileSync(file(), "utf8").trimEnd().split("\n") : []; if (l.length > KEEP * 1.2) { const part = `${file()}.${process.pid}.new`; writeFileSync(part, `${l.slice(-KEEP).join("\n")}\n`, { mode: 0o600 }); renameSync(part, file()); } } catch { /* the job matters more than its record */ }
}
const from = (w: Work): Did => {
  const start = when(w, "started"), end = when(w, "ended") ?? when(w, "checked"), stepped = w.events.filter((e) => ["yes", "no", "said_stopped"].includes(e.what)).length;
  return { version: "0.1", id: w.id, kind: "handover", at: w.events[0]?.at ?? "", tries: [{ program: w.from, ended: "limit" }, ...(w.to ? [{ program: w.to, ...(w.model ? { model: w.model } : {}), ended: w.check ? w.check.passed ? "passed" : "not_good_enough" : "not_known" }] : [])], ...(w.to ? { program: w.to } : {}), ...(w.model ? { model: w.model } : {}), ...(start !== undefined && end !== undefined && end >= start ? { minutes: Math.round((end - start) / 6000) / 10 } : {}), check: w.check ? w.check.passed ? "passed" : "not_passed" : "none", asked: stepped, ended: w.check?.passed ? "done" : w.check ? "not_good_enough" : "not_known" };
};
/** All of it, newest first. A rehearsal proves the way over and not the work, so it is left out. */
export const evidence = (): Did[] => [...works().filter((w) => !w.rehearsal).map(from), ...jobsDone()].sort((a, b) => b.at.localeCompare(a.at));
export interface Sum { program: string; finished: number; checked: number; passed: number; /** The middle of the times that are known. */ minutes?: number; asked: number }
/** Counts for each program, in order of name. Counts only: with few of them they prove little, and different work isn't the same test. */
export function sums(all = evidence()): Sum[] {
  const by = new Map<string, Did[]>(); for (const d of all) if (d.program) by.set(d.program, [...by.get(d.program) ?? [], d]);
  return [...by].sort(([a], [b]) => a.localeCompare(b)).map(([program, l]) => { const t = l.flatMap((d) => d.minutes ?? []).sort((a, b) => a - b), n = l.filter((d) => d.check !== "none"); return { program, finished: l.length, checked: n.length, passed: n.filter((d) => d.check === "passed").length, ...(t.length ? { minutes: t[Math.floor(t.length / 2)]! } : {}), asked: l.reduce((s, d) => s + d.asked, 0) }; });
}
