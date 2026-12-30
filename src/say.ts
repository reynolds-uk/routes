// Answers drawn for a person at a terminal. The same facts as the JSON; nothing is worked out here.
import { COLOURS } from "./colours.ts";
import type { Routes } from "./index.ts";

export interface Look { colour: boolean; width: number }
export interface Job { model: string; application?: string; unattended?: boolean; business?: boolean; no_extra_spend?: boolean }
const APPS: Record<string, string> = { opencode: "OpenCode", "claude-code": "Claude Code", codex: "Codex", cursor: "Cursor", custom: "my own program" };
export const pen = (o: Look) => ({ bold: (s: string) => o.colour ? `\x1b[1m${s}\x1b[22m` : s, dim: (s: string) => o.colour ? `\x1b[2m${s}\x1b[22m` : s, of: (plan: string, s: string) => { const h = COLOURS[plan]; return o.colour && h ? `\x1b[38;2;${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(";")}m${s}\x1b[39m` : s; } });
const cut = (s: string, n: number) => s.length > n ? `${s.slice(0, Math.max(1, n - 1)).trimEnd()}…` : s;
export function wrap(s: string, width: number, indent = ""): string { const out: string[] = []; let l = ""; for (const w of s.split(/\s+/)) { if (l && `${l} ${w}`.length + indent.length > width) { out.push(l); l = w; } else l = l ? `${l} ${w}` : w; } out.push(l); return out.join(`\n${indent}`); }
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const day = (d: string) => { const [y, m, n] = d.slice(0, 10).split("-").map(Number) as [number, number, number], th = n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"; return `${n}${th} ${MONTH[m - 1]} ${y}`; };
const usd = (s: string) => s.replace(/USD (?=\d)/g, "$");
const days = (s: string) => s.replace(/\b20\d\d-\d\d-\d\d\b/g, (d) => day(d));

const PLAIN: [RegExp, Partial<Job>][] = [[/\b(?:un-?attended|overnight|at night|alone|with nobody there)\b/, { unattended: true }], [/\b(?:attended|with me(?: there)?)\b/, { unattended: false }], [/\b(?:for )?(?:a |my |our )?(?:business|work|company)\b/, { business: true }], [/\b(?:for )?(?:myself|personal(?: use)?|me)\b/, { business: false }], [/\b(?:may|can) spend(?: extra| more)?\b/, { no_extra_spend: false }], [/\b(?:no|never|without)(?: spending| spend)?(?: extra| more)(?: spending| spend)?\b/, { no_extra_spend: true }]];
const TOOL: [RegExp, string][] = [[/\bmy own (?:program|software|app|code)\b|\bcustom\b|\bmy app\b/, "custom"], [/\bopen ?code\b/, "opencode"], [/\bclaude[ -]code\b/, "claude-code"], [/\bcodex\b/, "codex"], [/\bcursor\b/, "cursor"]];
/** "glm-5.4 in opencode overnight for work" -> a job. Only what was really said is filled in; what wasn't understood is given back. */
export function readJob(r: Routes, words: string[]): { job?: Job; lost: string[] } {
  let s = ` ${words.join(" ").toLowerCase()} `; let model: string | undefined, named = "";
  const parts = words.join(" ").split(/\s+/);
  find: for (let n = Math.min(4, parts.length); n; n--) for (let i = 0; i + n <= parts.length; i++) for (const j of ["-", ""]) { const t = parts.slice(i, i + n).join(j), m = r.model(t) ?? r.model(t.replaceAll(".", "-")); if (m) { model = m; named = parts.slice(i, i + n).join(" ").toLowerCase(); break find; } }
  if (!model) return { lost: words };
  s = s.replace(` ${named} `, "  ");
  const job: Job = { model: model.split("/").pop()!.toLowerCase() }; if (r.model(job.model) !== model) job.model = model;
  for (const [re, to] of TOOL) if (re.test(s)) { job.application = to; s = s.replace(re, " "); break; }
  for (const [re, part] of PLAIN) if (re.test(s)) { for (const [k, v] of Object.entries(part)) if (!(k in job)) (job as any)[k] = v; s = s.replace(re, " "); }
  return { job, lost: s.split(/\s+/).filter((w) => w && !["in", "on", "with", "for", "and", "use", "using", "a", "the", ",", "to"].includes(w)) };
}
export const jobWords = (j: Job) => [j.model, j.application && `in ${APPS[j.application] ?? j.application}`, j.unattended === undefined ? "" : j.unattended ? "with nobody there" : "with you there", j.business === undefined ? "" : j.business ? "for a business" : "for yourself", j.no_extra_spend === undefined ? "" : j.no_extra_spend ? "never spending extra" : "may spend extra"].filter(Boolean).join(", ");

const short = (s: string) => s.replace(", Personal Edition", "").replace(/^Moonshot AI Kimi Code \(Kimi membership\)/, "Kimi Code");
/** Every way in as a line. Where the line ends is the answer. */
export function map(x: any, j: Job, o: Look, all = false): string {
  const p = pen(o), rows: { route: string; name: string; mine: boolean; rank: number; mark: string; say: string }[] = [], who = Math.min(42, Math.floor(o.width * 0.42)), run = Math.max(8, Math.min(22, o.width - who - 34)), vague = !!x.left_out?.length;
  for (const r of x.routes ?? []) { const t = (r.to_confirm ?? []).filter((c: any) => !c.code.startsWith("say:")), bad = t.find((c: any) => c.known_to_be_wrong);
    rows.push({ route: r.route, name: short(r.name), mine: r.tiers.some((t: any) => t.owned), rank: r.status === "ready" ? 0 : r.status === "requires_configuration" ? 1 : 2, mark: r.status === "ready" ? `${"━".repeat(run)}●` : r.status === "requires_configuration" ? `${"━".repeat(run - 4)}○   ` + " " : `${"━".repeat(Math.ceil(run / 3))}┄┄`, say: vague ? usd(r.tiers.find((t: any) => t.owned)?.price ?? r.tiers[0]?.price ?? "").replace(/ \(.*/, "") : r.status === "ready" ? "ready" : bad?.set ? `set ${bad.set}` : r.status === "requires_configuration" ? `${t.length} thing${t.length === 1 ? "" : "s"} to settle` : r.not_certain?.[0]?.say ?? "not certain" }); }
  for (const r of x.ruled_out ?? []) rows.push({ route: r.route, name: short(r.name), mine: !!r.owned, rank: 3, mark: `${"━".repeat(Math.ceil(run / 3))}┫`, say: r.because[0]?.say ?? "ruled out" });
  rows.sort((a, b) => Number(b.mine) - Number(a.mine) || a.rank - b.rank || a.name.localeCompare(b.name));
  const shown = all ? rows : rows.filter((r, i) => r.mine || r.rank < 2 || i < 8), body = shown.map((r) => { const plan = r.route.split("/")[0]!, name = cut(r.name, who); return `  ${r.mine ? p.bold(name.padEnd(who)) : name.padEnd(who)} ${p.of(plan, r.mark.padEnd(run + 1))} ${cut(days(r.say), Math.max(12, o.width - who - run - 6))}`; });
  return [`  ${p.bold(jobWords(j))}`, "", ...body, ...(rows.length > shown.length ? [p.dim(`  and ${rows.length - shown.length} more that aren't certain or are ruled out: add --all`)] : []), "", `  ${wrap(days(x.answer.replace(/^For [^:]+: ?/, (m: string) => m.trim() + " ")), o.width, "  ")}`, ...(x.warning ? ["", `  ${wrap(x.warning, o.width, "  ")}`] : [])].join("\n");
}
export function ending(x: any, o: Look): string {
  const p = pen(o), rows = (l: any[]) => l.map((e) => `  ${day(e.on).padEnd(20)} ${p.bold(cut(e.name.split("/").pop()!, 44))}\n  ${"".padEnd(20)} ${wrap([`${e.what === "model" ? "stops at" : `${e.what} on`} ${e.stops_at}`, e.days_left >= 0 ? `${e.days_left} day${e.days_left === 1 ? "" : "s"} left` : "", e.company_suggests ? `they suggest ${e.company_suggests.map((m: string) => m.split("/").pop()).join(" or ")}` : "", e.but ?? ""].filter(Boolean).join(". "), o.width, " ".repeat(23))}`);
  const soft = (x.leaving_with_no_day ?? []) as any[];
  return [`  ${wrap(days(x.answer), o.width, "  ")}`, "", ...rows(x.ending ?? []), ...(x.ended_lately?.length ? ["", p.dim("  Already gone"), ...rows(x.ended_lately)] : []), ...(soft.length ? ["", p.dim("  Marked as leaving, with no day given"), ...soft.map((e) => `  ${e.model.split("/").pop()}, on ${e.plan}`)] : []), "", `  ${p.dim(wrap(x.note ?? "", o.width, "  "))}`].join("\n");
}
export function alike(x: any, o: Look, all = false): string {
  const p = pen(o), list = (x.alternatives ?? []) as any[], shown = all ? list : list.slice(0, 6); return [`  ${wrap(usd(x.answer), o.width, "  ")}`, "", ...shown.flatMap((a: any) => [`  ${p.of(a.plan, "━━━")} ${p.bold(short(a.name))}`, ...a.tiers.map((t: any) => `      ${short(t.name)}: ${usd(t.price)}${t.owned ? ", yours" : ""}${t.allowance_against_reference ? `. Less of ${t.allowance_against_reference.smaller} models, the same of ${t.allowance_against_reference.same}, more of ${t.allowance_against_reference.larger}` : ""}`), `      ${wrap(`${a.models.shared} models in common${a.models.lost !== undefined ? `, ${a.models.lost} lost` : ""}, ${a.models.gained} gained`, o.width, "      ")}`, ""]), ...(list.length > shown.length ? [p.dim(`  and ${list.length - shown.length} more with fewer models in common: add --all`), ""] : []), `  ${p.dim("In no order of merit. Which gives more isn't said unless both companies publish it by model.")}`].join("\n");
}
