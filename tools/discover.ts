// Looks for plans we don't hold. It gives leads, never facts. (Models new to a plan, or leaving one, come with import-models.mjs.)
// A lead says "somebody should read this company's page". What was decided about each is kept in data/leads.json, so none is told twice.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export interface Lead { id: string; kind: "plan"; name: string; page?: string; why: string }
/** seen: somebody has read it. "held": now a plan of ours. "later": worth adding. "no": not for us, and why. */
export type Decided = Record<string, { is: "held" | "later" | "no"; day: string; why: string }>;
const files = (d: string): string[] => existsSync(d) ? readdirSync(d).flatMap((f) => { const x = join(d, f); return statSync(x).isDirectory() ? files(x) : f.endsWith(".toml") ? [x] : []; }) : [];
const field = (t: string, k: string) => t.match(new RegExp(`^${k}\\s*=\\s*"?([^"\\n]+)"?`, "m"))?.[1]?.trim();

/** From a copy of models.dev (MIT). A provider whose models all cost nothing by the token, or that calls itself a plan, is a subscription. */
export function discover(root: string, plans: { id: string; models_dev?: string[]; models_from?: string; routes: { models_from?: string }[] }[], decided: Decided): Lead[] {
  const held = new Set(plans.flatMap((p) => [...(p.models_dev ?? []), p.models_from, ...p.routes.map((r) => r.models_from)]).filter(Boolean)), out: Lead[] = [];
  for (const p of readdirSync(join(root, "providers")).sort()) {
    const dir = join(root, "providers", p), about = existsSync(join(dir, "provider.toml")) ? readFileSync(join(dir, "provider.toml"), "utf8") : "", models = files(join(dir, "models")).map((f) => ({ id: f.slice(join(dir, "models").length + 1, -5), t: readFileSync(f, "utf8") }));
    if (held.has(p) || decided[`plan:${p}`] || models.length < 2) continue;
    const name = field(about, "name") ?? p, priced = models.filter((m) => /^\[cost\]/m.test(m.t)), free = priced.length > 1 && priced.every((m) => /^input\s*=\s*0(\.0+)?\s*$/m.test(m.t) && /^output\s*=\s*0(\.0+)?\s*$/m.test(m.t)), called = /\b(plan|pass|subscription)\b/i.test(`${name} ${p.replaceAll("-", " ")}`);
    if (free || called) { const page = field(about, "doc"); out.push({ id: `plan:${p}`, kind: "plan", name, ...(page ? { page } : {}), why: called ? "It calls itself a plan." : "Its models cost nothing by the token, so it may be a subscription." }); }
  }
  return out;
}
