// Reads a local copy of models.dev (MIT) and writes data/upstream.json: which models each of our providers carries,
// and who else carries them. We never keep model facts of our own.
// Use: node tools/import-models.mjs <folder of models.dev> <day it was fetched> [where to write instead]
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
const [root, day] = process.argv.slice(2);
if (!root || !/^\d{4}-\d{2}-\d{2}$/.test(day ?? "")) { console.error("Use: import-models.mjs <models.dev folder> <YYYY-MM-DD>"); process.exit(2); }
const plansDir = new URL("../data/plans/", import.meta.url);
const plans = readdirSync(plansDir).sort().map((f) => JSON.parse(readFileSync(new URL(f, plansDir), "utf8")));
const wanted = new Set(plans.flatMap((p) => [p.models_from, ...p.routes.map((r) => r.models_from)]).filter(Boolean));
const tomls = (dir) => existsSync(dir) ? readdirSync(dir).flatMap((f) => { const x = join(dir, f); return statSync(x).isDirectory() ? tomls(x) : f.endsWith(".toml") ? [x] : []; }) : [];
const providers = {}, carriers = {}, leaving = {};
for (const p of readdirSync(join(root, "providers")).sort()) {
  const dir = join(root, "providers", p, "models"), found = {};
  for (const f of tomls(dir).sort()) {
    const id = f.slice(dir.length + 1, -5), text = readFileSync(f, "utf8");
    const base = text.match(/^base_model\s*=\s*"([^"]+)"/m)?.[1];
    if (!base) continue;
    found[base] ??= id;
    if (wanted.has(p) && /^status\s*=\s*"deprecated"/m.test(text)) (leaving[p] ??= new Set()).add(base);
    (carriers[base] ??= new Set()).add(p);
  }
  if (wanted.has(p)) providers[p] = found;
}
const ours = new Set([...Object.values(providers).flatMap(Object.keys), ...plans.flatMap((p) => Object.keys(p.models.ids ?? {}))]);
const count = Object.fromEntries([...ours].sort().map((m) => [m, carriers[m]?.size ?? 0]));
writeFileSync(process.argv[4] ?? new URL("../data/upstream.json", import.meta.url), JSON.stringify({ source: "https://models.dev", licence: "MIT", read: day, providers, leaving: Object.fromEntries(Object.entries(leaving).map(([k, v]) => [k, [...v].sort()])), carriers: count }, null, 1) + "\n");
console.log(Object.entries(providers).map(([k, v]) => `${k} ${Object.keys(v).length}`).join(", "), "|", ours.size, "models");
