// Takes in what people chose to share with `routes proof --share`, and keeps only totals: how many people say a way in answered, and when last.
//   node tools/proof.ts issues.json     (from: gh issue list --label proof --state all --json author,body,createdAt)
// Anybody can write an issue, so nothing in one is trusted: only known routes, whole numbers and real days are read, each person counts once
// for each route, and no words of theirs are kept. It says what people report. It never makes a route "tried by us", and opens nothing.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { Registry } from "../src/index.ts";
export interface Totals { people: number; answered: number; limits: number; last: string }
export function totals(issues: { author?: { login?: string }; body?: string; createdAt?: string }[], reg: Registry, today: string): Record<string, Totals> {
  const known = new Set(reg.plans.flatMap((p) => p.routes.map((r) => r.id))), by = new Map<string, Map<string, { answered: number; limits: number; last: string }>>(), whole = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 1e6;
  for (const i of [...issues].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))) {
    const who = i.author?.login, m = /\{"routes_proof":1,[^\n]{0,20000}\}/.exec(i.body ?? ""); if (!who || !m) continue; let v: any; try { v = JSON.parse(m[0]); } catch { continue; }
    for (const w of Array.isArray(v.ways) ? v.ways.slice(0, 200) : []) if (known.has(w?.route) && whole(w.answered) && whole(w.limits) && w.answered > 0 && /^20\d\d-\d\d-\d\d$/.test(w.last) && w.last <= today) { const m_ = by.get(w.route) ?? new Map(); m_.set(who, { answered: Math.min(w.answered, 1000), limits: Math.min(w.limits, 1000), last: w.last }); by.set(w.route, m_); }
  }
  return Object.fromEntries([...by].sort(([a], [b]) => a.localeCompare(b)).map(([route, p]) => { const l = [...p.values()]; return [route, { people: l.length, answered: l.reduce((n, x) => n + x.answered, 0), limits: l.reduce((n, x) => n + x.limits, 0), last: l.map((x) => x.last).sort().at(-1)! }]; }));
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const at = new URL("../data/reports.json", import.meta.url), next = `${JSON.stringify(totals(JSON.parse(readFileSync(process.argv[2]!, "utf8")), JSON.parse(readFileSync(new URL("../v2/registry.json", import.meta.url), "utf8")), new Date().toISOString().slice(0, 10)), null, 1)}\n`, moved = !existsSync(at) || readFileSync(at, "utf8") !== next;
  if (moved) writeFileSync(at, next); console.log(moved ? "Reports: changed" : "Reports: the same"); if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `reports=${moved ? "what people report changed" : ""}\n`, { flag: "a" });
}
