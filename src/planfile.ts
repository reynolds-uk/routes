// A file a company can put on its own site to say, in a form software can read, what its AI plans allow: /.well-known/ai-plans.json
// This reads one, says what is wrong with it, and says in plain words what it means. The format is a draft of ours, open to anyone.
import { readFileSync } from "node:fs";
import { check } from "./schema.ts";

export const WHERE = "/.well-known/ai-plans.json";
/** "not_said" is only for a file somebody else wrote about a company: a company that hasn't decided leaves its file out. */
export type Said = "yes" | "no" | "limited" | "not_said";
export interface PlanFile { ai_plans: "0.1"; company: string; updated: string; /** Who wrote it. Only the company itself speaks for the company. */ stated_by?: string; plans: { id: string; name: string; page?: string; tiers: { name: string; price?: { amount: number; currency: string; per: string } }[]; rules: Record<"own_software" | "unattended" | "business" | "sharing", { is: Said; text?: string; only_if?: string[] }>; at_limit: { is: "stops" | "spends" | "not_said"; turn_off?: string }; windows?: { name: string; hours?: number }[]; programs?: string[]; usage?: string; models?: string; ends?: { model: string; on: string }[] }[] }
const schema = () => JSON.parse(readFileSync(new URL("../schema/ai-plans.schema.json", import.meta.url), "utf8"));
/** The same site, or a part of it. www. is taken off, so that api.example.com may stand beside www.example.com. */
const home = (h: string) => h.toLowerCase().replace(/^www\./, ""), within = (a: string, b: string) => home(a) === home(b) || home(a).endsWith(`.${home(b)}`);

/** What is wrong with a file. Empty: nothing. `host`: where it was fetched from; its links may only go to the same company. */
export function faults(file: unknown, host?: string): string[] {
  const bad = check(file, schema()); if (bad.length) return bad.slice(0, 20);
  const f = file as PlanFile, out: string[] = [], ids = new Set<string>();
  for (const p of f.plans) {
    if (ids.has(p.id)) out.push(`Two plans are called "${p.id}".`); ids.add(p.id);
    for (const k of ["page", "usage", "models"] as const) if (p[k]) { const u = new URL(p[k]!); if (u.protocol !== "https:") out.push(`${p.id}: ${k} must begin with https.`); else if (host && !within(u.host, host)) out.push(`${p.id}: ${k} goes to ${u.host}, which isn't part of ${home(host)}. A file may only point to its own company.`); }
    for (const [k, r] of Object.entries(p.rules)) if (r.is === "limited" && !r.text) out.push(`${p.id}: ${k} is "limited", so it must say how, in "text".`);
    if (!f.stated_by) for (const [k, r] of [...Object.entries(p.rules), ["at_limit", p.at_limit] as const]) if (r.is === "not_said") out.push(`${p.id}: ${k} is "not_said". Only you can say it: yes, no or limited, or for the limit, stops or spends.`);
    if (p.at_limit.is === "spends" && !p.at_limit.turn_off) out.push(`${p.id}: it spends at the limit, so say how that is turned off, or that it can't be.`);
  }
  return out;
}
const RULE = { own_software: "your own program", unattended: "nobody there", business: "for a business", sharing: "shared with others" };
/** The file in plain words. */
export const tell = (f: PlanFile): string => f.plans.map((p) => [`${p.name}${p.tiers.length ? `: ${p.tiers.map((t) => `${t.name}${t.price ? ` ${t.price.currency} ${t.price.amount} a ${t.price.per}` : ""}`).join(", ")}` : ""}`, ...Object.entries(RULE).map(([k, w]) => { const r = p.rules[k as keyof typeof RULE]; return `  ${w.padEnd(20)}${r.is.replace("_", " ")}${r.text ? `. ${r.text}` : ""}`; }), `  ${"at the limit".padEnd(20)}${p.at_limit.is.replace("_", " ")}${p.at_limit.turn_off ? `. ${p.at_limit.turn_off}` : ""}`].join("\n")).join("\n\n");
/** Fetches a company's file from its own site. Only https, only that site, and no bigger than 256 KB. */
export async function fetchPlanFile(site: string, get: typeof fetch = fetch): Promise<{ url: string; file?: PlanFile; faults: string[] }> {
  const u = new URL(site.includes("://") ? site : `https://${site}`), url = new URL(u.pathname.length > 1 ? u.pathname : WHERE, u).href; if (u.protocol !== "https:") return { url, faults: ["Only an https address is read."] };
  const r = await get(url, { redirect: "error", signal: AbortSignal.timeout(15_000), headers: { accept: "application/json" } }).catch(() => undefined); if (!r?.ok) return { url, faults: [r ? `Nothing there: ${r.status}.` : "It couldn't be read."] };
  const text = await r.text(); if (text.length > 262_144) return { url, faults: ["It is bigger than 256 KB."] };
  let file: unknown; try { file = JSON.parse(text); } catch { return { url, faults: ["It isn't JSON."] }; }
  const f = faults(file, u.host); return { url, ...(f.length ? {} : { file: file as PlanFile }), faults: f };
}
