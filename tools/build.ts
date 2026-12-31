// Joins data/plans/*.json and data/upstream.json into v2/registry.json. Four checks; any failure stops it.
// 1 form (the schema)  2 source (every fact says where and when)  3 sense (the parts agree)  4 tidy (no adverts, no keys)
// It can't tell whether a fact is TRUE. That takes reading the page; whether a route WORKS takes a real try (data/proof.json).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { SKILL } from "../src/connect.ts";
import { drivenMd, readmeTable, testing } from "./works.ts";
import { check } from "../src/schema.ts";
import { diff, type Ending, type Registry } from "../src/index.ts";
const KEEP_DAYS = 90;
const at = (p: string) => new URL(`../${p}`, import.meta.url), json = (p: string) => JSON.parse(readFileSync(at(p), "utf8"));
export const REVIEW = { price: 14, allowance: 14, models: 14, spending: 14, rules: 30, connect: 30, data: 90 };

/** What the daily look said of each page, kept until the page is read again on a later day. A page seen to change on the day it was read stays in doubt. */
export const stillGood = (looks: Registry["looks"], read: Map<string, string>) => Object.fromEntries(Object.entries(looks ?? {}).filter(([u, l]) => read.has(u) && (l.doubt ?? l.same)! >= read.get(u)!));
export function assemble(plans: any[], upstream: any, needs: Registry["needs"], proof: Record<string, any>, today: string, before?: Registry, more: { endings?: Ending[]; looks?: Registry["looks"]; ours?: boolean } = {}): { registry: Registry; problems: string[] } {
  const problems: string[] = [], bad = (s: string) => problems.push(s), ids = new Set<string>(), used = new Set<string>();
  plans = structuredClone(plans).sort((a, b) => a.id.localeCompare(b.id));
  const once = (id: string) => { if (ids.has(id)) bad(`${id}: used twice`); ids.add(id); };
  for (const p of plans) {
    for (const t of p.tiers) { once(`tier ${t.id}`); for (const m of Object.keys(t.by_model ?? {})) if (p.models.ids && !(m in p.models.ids)) bad(`${t.id}: an amount for ${m}, which the plan does not list`); }
    for (const r of p.routes) {
      once(r.id);
      if (!r.id.startsWith(`${p.id}/`)) bad(`${r.id}: must begin with ${p.id}/`);
      const from = r.models_from ?? p.models_from;
      if (from && !upstream.providers[from]) bad(`${r.id}: ${from} is not in upstream.json`);
      for (const t of r.tiers ?? []) if (!p.tiers.some((x: any) => x.id === t)) bad(`${r.id}: ${t} is not a size of this plan`);
      r.models = r.models ? r.models : p.models.ids && !r.models_from ? p.models.ids : upstream.providers[from] ?? {};
      const out = (p.models.ids && !r.models_from ? [] : upstream.leaving?.[from] ?? []).filter((m: string) => m in r.models); if (out.length) r.leaving = out;
      r.proof = proof[r.id] ?? { state: "documented" };
      if (r.from && r.until && r.from > r.until) bad(`${r.id}: ends before it starts`);
      if (r.spending.at_limit === "stops" && r.spending.fact.is === "not_checked") bad(`${r.id}: says it stops, but nobody has checked`);
      if (r.connect.sign_in === "oauth" && !r.connect.endpoints.length && !/SDK/.test(r.connect.fact.text ?? "")) bad(`${r.id}: no address`);
      if (!r.rules?.own_software && !p.rules.own_software) bad(`${r.id}: no word on use from your own software`);
    }
    for (const o of p.offers ?? []) if (o.from && o.from > o.until) bad(`${o.id}: ends before it starts`);
  }
  const ends = new Set<string>();
  for (const e of more.endings ?? []) {
    const k = `${e.model} at ${e.at}`; if (ends.has(k)) bad(`${k}: two end dates`); ends.add(k);
    if (e.at !== "maker" && !plans.some((p) => p.id === e.at)) bad(`${k}: no such plan`);
    if (e.read > today) bad(`${k}: read in the future`);
  }
  for (const r of Object.keys(proof)) if (!ids.has(r)) bad(`proof for ${r}, which is not here`);
  const walk = (v: any, where: string): void => {
    if (typeof v === "string") {
      if (/[?&](ref|utm_\w+|aff\w*|via)=/i.test(v)) bad(`${where}: a referral or tracking link`);
      if (/\b(best|cheapest|amazing|excellent)\b/i.test(v)) bad(`${where}: praise, not fact`);
      if (/\bsk-[A-Za-z0-9]{12,}/.test(v)) bad(`${where}: looks like a key`);
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
    else if (v && typeof v === "object") {
      if (v.read && !(v.read <= today)) bad(`${where}: read in the future`);
      if (typeof v.is === "string" && !["not_said", "not_checked"].includes(v.is) && !v.text) bad(`${where}: no words`);
      if (v.code && v.ask && !/^set:/.test(v.code)) bad(`${where}: a setting's code begins with set:`);
      if (v.source && !/^(https:\/\/|claude\/)/.test(v.source)) bad(`${where}: the source is not an address`);
      for (const n of v.needs ?? []) { used.add(n); if (!needs[n]) bad(`${where}: "${n}" is not explained in needs.json`); }
      for (const [k, x] of Object.entries(v)) walk(x, `${where}.${k}`);
    }
  };
  for (const p of plans) walk(p, p.id);
  for (const n of Object.keys(needs)) if (!used.has(n)) bad(`needs.json: "${n}" is not used`);
  const strip = plans.map((p) => { const { ids: _i, ...models } = p.models; return { ...p, models, models_from: undefined, routes: p.routes.map((r: any) => ({ ...r, models_from: undefined })) }; });
  const registry = JSON.parse(JSON.stringify({ version: 2, software: json("package.json").version, built: today, note: "In order of id, not of merit. Read the company's page before paying. Our own facts: CC BY 4.0, credit Routes (routes.sh). Others' keep their terms: THIRD-PARTY.md.", review_days: REVIEW, needs, carriers: upstream.carriers, upstream: { source: upstream.source, licence: upstream.licence, read: upstream.read }, plans: strip, ...(more.endings ? { endings: more.endings.filter((e) => e.model in upstream.carriers) } : {}), ...(more.looks ? { looks: more.looks } : {}), changes: [] })) as Registry;
  if (before) {
    const from = new Date(Date.parse(today) - KEEP_DAYS * 864e5).toISOString().slice(0, 10);
    // "ours": we filled in or mended what we hold. Nothing in the market moved, so nothing is told as if it had.
    registry.changes = [...before.changes, ...(more.ours ? [] : diff(before, registry)).map((c) => ({ day: today, ...c }))].filter((c) => c.day >= from);
  }
  problems.push(...check(registry, json("schema/registry.schema.json")));
  return { registry, problems };
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const ours = process.argv.includes("--ours"), today = process.argv.slice(2).find((a) => a !== "--ours") ?? new Date().toISOString().slice(0, 10);
  const plans = readdirSync(at("data/plans/")).filter((f) => f.endsWith(".json")).map((f) => json(`data/plans/${f}`));
  // What the daily turn saw stays, unless a page has been read again since: then only its next look can say.
  const before: Registry | undefined = existsSync(at("v2/registry.json")) ? json("v2/registry.json") : undefined, read = new Map<string, string>();
  const newest = (v: any): void => { if (!v || typeof v !== "object") return; if (typeof v.source === "string" && v.read && v.read > (read.get(v.source) ?? "")) read.set(v.source, v.read); Object.values(v).forEach(newest); }; newest(plans);
  const kept = stillGood(before?.looks, read);
  const { registry, problems } = assemble(plans, json("data/upstream.json"), json("data/needs.json"), existsSync(at("data/proof.json")) ? json("data/proof.json") : {}, today, before, { endings: json("data/endings.json"), ours, ...(Object.keys(kept).length ? { looks: kept } : {}) });
  if (problems.length) { problems.forEach((p) => console.error("WRONG", p)); process.exit(1); }
  mkdirSync(at("v2/"), { recursive: true });
  writeFileSync(at("v2/registry.json"), JSON.stringify(registry) + "\n");
  // The entry for the MCP Registry carries the package's own version. Writing it lists Routes nowhere: that takes its owner.
  const entry = json("server.json"), v = json("package.json").version; entry.version = entry.packages[0].version = v; writeFileSync(at("server.json"), `${JSON.stringify(entry, null, 2)}\n`);
  // The skill, where "npx skills add" looks for it. The same words that `routes connect` puts in.
  mkdirSync(at("skills/routes/"), { recursive: true }); writeFileSync(at("skills/routes/SKILL.md"), SKILL); { const f = at("README.md"), now = readFileSync(f, "utf8"), next = now.replace(/<!-- tools -->[\s\S]*?<!-- \/tools -->/, () => `<!-- tools -->\n${readmeTable()}\n\n${drivenMd("https://routes.sh/docs/acp/")}\n<!-- /tools -->`).replace(/It holds \d+ plans/, `It holds ${JSON.parse(readFileSync(at("v2/registry.json"), "utf8")).plans.length} plans`); if (next !== now) writeFileSync(f, next); } writeFileSync(at("TESTING.md"), testing());
  const routes = registry.plans.flatMap((p) => p.routes);
  console.log(`${registry.plans.length} plans, ${registry.plans.flatMap((p) => p.tiers).length} tiers, ${routes.length} routes, ${routes.filter((r) => r.proof.state === "tested").length} tested, ${Object.keys(registry.carriers).length} models, ${registry.changes.length} recent changes`);
}
