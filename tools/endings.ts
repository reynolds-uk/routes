// Reads the makers' own tables of retirement dates. A table with a day and a model's name in it needs no judgement, so these may
// go in by themselves. Nothing is taken from prose, and a page that has lost most of its rows is not believed.
import type { Ending } from "../src/index.ts";
import { AGENT } from "./pages.ts";

export interface Maker { maker: string; url: string; source: string; earliest?: boolean }
export const MAKERS: Maker[] = [
  { maker: "anthropic", url: "https://platform.claude.com/docs/en/about-claude/model-deprecations.md", source: "https://platform.claude.com/docs/en/about-claude/model-deprecations" },
  { maker: "openai", url: "https://developers.openai.com/api/docs/deprecations.md", source: "https://developers.openai.com/api/docs/deprecations" },
  { maker: "google", url: "https://ai.google.dev/gemini-api/docs/deprecations", source: "https://ai.google.dev/gemini-api/docs/deprecations", earliest: true },
];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export function dayIn(s: string): string | undefined {
  const iso = s.match(/\b(20\d\d-\d\d-\d\d)\b/)?.[1]; if (iso) return iso;
  const m = s.match(/\b([A-Z][a-z]{2})[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?,? (20\d\d)\b/), n = m ? MONTHS.indexOf(m[1]!.toLowerCase()) : -1;
  return m && n >= 0 ? `${m[3]}-${String(n + 1).padStart(2, "0")}-${m[2]!.padStart(2, "0")}` : undefined;
}
/** Every table on a page, as rows of plain cells, from Markdown or HTML. */
export function tables(body: string): string[][][] {
  const clean = (c: string) => c.replace(/<br\s*\/?>/gi, " , ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[`*]/g, "").replace(/\s+/g, " ").trim();
  if (/<table/i.test(body)) return [...body.matchAll(/<table[\s\S]*?<\/table>/gi)].map((t) => [...t[0].matchAll(/<tr[\s\S]*?(?=<tr|<\/table)/gi)].map((r) => [...r[0].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)(?=<t[hd]\b|<\/tr|$)/gi)].map((c) => clean(c[1]!))));
  const out: string[][][] = []; let now: string[][] | undefined;
  for (const l of body.split("\n")) { if (!l.trim().startsWith("|")) { now = undefined; continue; } if (!now) out.push(now = []); if (!/^[\s|:-]+$/.test(l)) now.push(l.trim().slice(1).replace(/\|\s*$/, "").split("|").map(clean)); }
  return out;
}
const names = (cell: string) => [...cell.toLowerCase().matchAll(/\b[a-z][a-z0-9]*(?:[-.][a-z0-9]+)+\b/g)].map((m) => m[0]);
const plainName = (n: string) => n.replace(/-(?:\d{8}|\d{4}-\d\d-\d\d)$/, "");
/** What one page says. `rows` counts every dated row, held or not: the measure of whether the page is whole. */
export function parse(m: Maker, body: string, carriers: Record<string, unknown>, day: string): { rows: number; endings: Ending[] } {
  const found = new Map<string, Ending>(); let rows = 0;
  for (const t of tables(body)) {
    const head = t[0] ?? [], col = (re: RegExp, not?: RegExp) => head.findIndex((h) => re.test(h) && !not?.test(h)), on = col(/shut ?down|retire/i), model = col(/model|system/i, /replace|alternative/i), or = col(/replace|alternative/i);
    if (on < 0 || model < 0) continue;
    for (const r of t.slice(1)) {
      const d = dayIn(r[on] ?? ""); if (!d) continue; rows++;
      const of = (cell: string) => [...new Set(names(cell).map((n) => [n, plainName(n)].map((x) => `${m.maker}/${x}`).find((x) => Object.hasOwn(carriers, x))).filter((x): x is string => !!x))];
      for (const id of of(r[model] ?? "")) if (!found.has(id)) { const instead = or >= 0 ? of(r[or] ?? "") : []; found.set(id, { model: id, at: "maker", on: d, is: m.earliest || /sooner|earliest/i.test(r[on]!) ? "not_before" : "set", ...(instead.length ? { instead } : {}), source: m.source, read: day }); }
    }
  }
  return { rows, endings: [...found.values()] };
}
export interface EndingsLook { endings: Ending[]; rows: Record<string, number>; say: string[] }
/** Sets what the pages say now over what is held. A page that can't be read, or has lost its rows, changes nothing. */
export async function lookEndings(held: Ending[], before: Record<string, number>, carriers: Record<string, unknown>, day: string, get: typeof fetch = fetch, makers = MAKERS): Promise<EndingsLook> {
  const out = new Map(held.map((e) => [`${e.model} ${e.at}`, e])), rows = { ...before }, say: string[] = [];
  for (const m of makers) {
    let body: string; try { const r = await get(m.url, { headers: { "user-agent": AGENT, accept: "text/markdown, text/html;q=0.9" }, signal: AbortSignal.timeout(30_000) }); if (!r.ok) throw new Error(`it answered ${r.status}`); body = await r.text(); } catch (e) { say.push(`${m.source}: not read (${(e as Error).message.slice(0, 80)})`); continue; }
    const x = parse(m, body, carriers, day);
    if (x.rows < 5 || x.rows < (before[m.maker] ?? 0) * 0.6) { say.push(`${m.source}: only ${x.rows} dated rows, where there were ${before[m.maker] ?? "none before"}. Not believed; read it by eye.`); continue; }
    rows[m.maker] = x.rows;
    for (const e of x.endings) { const k = `${e.model} ${e.at}`, was = out.get(k); if (!was) say.push(`${e.model}: ${e.is === "set" ? "stops on" : "no sooner than"} ${e.on}. New.`); else if (was.on !== e.on || was.is !== e.is) say.push(`${e.model}: was ${was.is === "set" ? "" : "no sooner than "}${was.on}, now ${e.is === "set" ? "" : "no sooner than "}${e.on}.`); out.set(k, { ...e, ...(e.instead ? {} : was?.instead ? { instead: was.instead } : {}) }); }
    for (const [k, e] of out) if (e.at === "maker" && e.source === m.source && e.read !== day && e.on >= day) say.push(`${k}: no longer in the table. Kept, and it should be read by eye.`);
  }
  return { endings: [...out.values()].sort((a, b) => a.on.localeCompare(b.on) || a.model.localeCompare(b.model) || a.at.localeCompare(b.at)), rows, say };
}
