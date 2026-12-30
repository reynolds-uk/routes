// Reads a local copy of models.dev (MIT) and writes v2/credits.json: who sells each model by use, under what name, and at what price.
// Only models our plans carry are kept, and only sellers with a price. Every price is second-hand: it says where it came from and the day.
// Use: node tools/import-prices.mjs <folder of models.dev> <day it was fetched> [where to write instead]
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const [root, day, to] = process.argv.slice(2);
if (!root || !/^\d{4}-\d{2}-\d{2}$/.test(day ?? "")) { console.error("Use: import-prices.mjs <models.dev folder> <YYYY-MM-DD>"); process.exit(2); }
const at = (p) => new URL(`../${p}`, import.meta.url), json = (p) => JSON.parse(readFileSync(at(p), "utf8"));
const plans = readdirSync(at("data/plans/")).filter((f) => f.endsWith(".json")).map((f) => json(`data/plans/${f}`)), known = new Set(Object.keys(json("data/upstream.json").carriers));
// What models.dev lists as a provider may be a plan. Those are held by us, from the company's own page, and aren't sold by use.
const plan = new Map(plans.flatMap((p) => [p.id, p.models_from, ...p.routes.map((r) => r.models_from)].filter(Boolean).map((x) => [x, p.id])));
const tomls = (dir) => existsSync(dir) ? readdirSync(dir).flatMap((f) => { const x = join(dir, f); return statSync(x).isDirectory() ? tomls(x) : f.endsWith(".toml") ? [x] : []; }) : [];
const text = (s, k) => s.match(new RegExp(`^${k}\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)"`, "m"))?.[1], block = (s, name) => s.match(new RegExp(`^\\[${name}\\]\\s*\\n((?:(?!^\\[).*\\n?)*)`, "m"))?.[1] ?? "", num = (s, k) => { const m = s.match(new RegExp(`^${k}\\s*=\\s*([\\d_.eE+-]+)`, "m")); const n = m && Number(m[1].replaceAll("_", "")); return Number.isFinite(n) && n >= 0 ? n : undefined; };
const sellers = {};
for (const p of readdirSync(join(root, "providers")).sort()) {
  if (plan.has(p) || /-(?:token|coding)-plan|coding-plan|token-plan/.test(p)) continue;
  const f = join(root, "providers", p, "provider.toml"); if (!existsSync(f)) continue; const head = readFileSync(f, "utf8"), env = [...(head.match(/^env\s*=\s*\[([^\]]*)\]/m)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((x) => x[1]), models = {}, dir = join(root, "providers", p, "models");
  for (const m of tomls(dir).sort()) {
    const s = readFileSync(m, "utf8"), base = text(s, "base_model"); if (!base || !known.has(base) || /^status\s*=\s*"deprecated"/m.test(s)) continue;
    // Two forms: since late 2026 each price has a part of its own ("cost.text.input", then "price"); before that all stood under "cost".
    const c = block(s, "cost"), into = block(s, "cost\\.text\\.input"), i = num(into, "price") ?? num(c, "input"), o = num(block(s, "cost\\.text\\.output"), "price") ?? num(c, "output"); if (i === undefined || o === undefined) continue;
    const kept = into.match(/^cache\s*=\s*\{[^\n]*?\bread\s*=\s*([\d_.]+)/m), row = [m.slice(dir.length + 1, -5), i, o], r = kept ? Number(kept[1].replaceAll("_", "")) : num(c, "cache_read"); if (Number.isFinite(r)) row.push(r);
    // One model may be listed twice, as a dated name or a faster one. The plainest name is kept.
    if (!models[base] || row[0].length < models[base][0].length) models[base] = row;
  }
  if (Object.keys(models).length) sellers[p] = { name: text(head, "name") ?? p, page: text(head, "doc") ?? "", ...(env.length ? { env } : {}), models };
}
const out = { version: 1, source: "https://models.dev", licence: "MIT", read: day, note: "US dollars for a million tokens: [name to ask for, in, out, cached in]. Second-hand, from models.dev. Look at the seller's own page before you rely on one.", plans: Object.fromEntries([...plan].sort()), sellers };
writeFileSync(to ?? at("v2/credits.json"), `{\n${Object.entries(out).map(([k, v]) => k === "sellers" ? `"sellers": {\n${Object.entries(v).map(([id, s]) => `${JSON.stringify(id)}: ${JSON.stringify(s)}`).join(",\n")}\n}` : `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n")}\n}\n`);
if (!Object.keys(sellers).length) for (const f of ["provider.toml", ...tomls(join(root, "providers", "openrouter", "models")).filter((x) => /glm-5\.4|claude-opus/.test(x)).slice(0, 3)]) { const x = f === "provider.toml" ? join(root, "providers", "openrouter", f) : f; console.log(`--- ${x}\n${existsSync(x) ? readFileSync(x, "utf8").slice(0, 1500) : "not there"}`); }
console.log(`${Object.keys(sellers).length} sellers, ${Object.values(sellers).reduce((n, s) => n + Object.keys(s.models).length, 0)} prices`);
