// The only way a fact's day or value changes. Every step is written to data/history.jsonl.
//   list
//   confirm <plan> <path> --by NAME --quote "words now on the page"          the fact still stands: renews the day it was read
//   propose <plan> <path> <new value as JSON> --by NAME --quote "..."         writes data/proposals/<id>.json, changes nothing else
//   accept <id> --by NAME                                                    applies it. Material changes need a different name from the proposer's
//   refuse <id> --by NAME --why "..."
// The quote must be on the company's page at that moment. If this machine can't read it, --unchecked "why" records that instead.
// Paths are written with > and use ids: "tiers>opencode-go>price>amount", "routes>opencode-go/key>connect>fact".
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { MATERIAL, type Change } from "../src/index.ts";
import { read } from "./pages.ts";

const step = (v: any, k: string) => Array.isArray(v) ? v.find((x) => x?.id === k) ?? v[Number(k)] : v && Object.hasOwn(v, k) ? v[k] : undefined;
export const at = (v: any, path: string) => path.split(">").reduce(step, v);
export function put(v: any, path: string, to: unknown) { const keys = path.split(">"), last = keys.pop()!, home = keys.reduce(step, v); if (!home || typeof home !== "object" || Array.isArray(home) || ["__proto__", "constructor", "prototype"].includes(last)) throw new Error(`There is nothing at ${path}`); home[last] = to; }
/** The nearest fact, from the path upwards, that has a page and a day. For a tier's price that is the plan's price. */
export function factAt(plan: any, path: string): { fact: any; path: string } | undefined {
  const keys = path.split(">");
  for (let n = keys.length; n > 0; n--) { const p = keys.slice(0, n).join(">"), f = at(plan, p); if (f?.source && f.read) return { fact: f, path: p }; }
  const parent = keys[0] === "tiers" ? (keys[2] === "price" ? "price" : keys[2] === "by_model" && plan.by_model_source ? "by_model_source" : "allowance") : undefined;
  return parent && plan[parent]?.source ? { fact: plan[parent], path: parent } : undefined;
}
/** Permission, sign-in, where a key goes, price, spending and privacy need a second pair of eyes. Anything not known to be ordinary does too. */
export function material(path: string): boolean {
  const k = path.split(">"), top = k[0] === "routes" ? k[2] ?? "" : k[0]!;
  const kind: Change["kind"] = k.includes("price") ? "price" : (({ allowance: "allowance", resets: "allowance", tiers: "allowance", by_model_source: "allowance", credit_rates: "allowance", models: "models", offers: "offers" }) as Record<string, Change["kind"]>)[top] ?? "rules";
  return MATERIAL.has(kind);
}
const flat = (s: string) => s.replace(/[*_`|]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
export const onPage = (lines: string[], quote: string) => flat(quote).length >= 8 && flat(lines.join(" ")).includes(flat(quote));

export interface Desk { dir: URL; day: string; get: typeof fetch }
export async function review(d: Desk, words_: string[], o: Record<string, string>): Promise<string> {
  const file = (p: string) => new URL(p, d.dir), load = (p: string) => JSON.parse(readFileSync(file(p), "utf8")), save = (p: string, v: unknown) => writeFileSync(file(p), `${JSON.stringify(v, null, 2)}\n`);
  const [verb, a = "", b = "", c = ""] = words_, name = (s: string) => { if (!/^[\w-]+$/.test(s)) throw new Error(`"${s}" isn't an id`); return s; }, by = () => { if (!o.by) throw new Error("Say who, with --by"); return o.by; };
  const log = (x: object) => appendFileSync(file("history.jsonl"), `${JSON.stringify({ day: d.day, ...x })}\n`);
  const prove = async (source: string) => {
    if (o.unchecked) return { quote: o.quote, unchecked: o.unchecked };
    if (!o.quote) throw new Error("Give words that are on the page now, with --quote");
    const lines = await read(source, d.get, new Map()); if (typeof lines === "string") throw new Error(`The page couldn't be read (${lines}) Nothing was changed.`);
    if (!onPage(lines, o.quote)) throw new Error(`Those words aren't on ${source}. Nothing was changed.`);
    return { quote: o.quote };
  };
  if (verb === "list") { const f = existsSync(file("proposals/")) ? readdirSync(file("proposals/")).filter((x) => x.endsWith(".json")) : []; return f.length ? f.map((x) => { const p = load(`proposals/${x}`); return `${p.id}${p.material ? " MATERIAL" : ""}: ${p.plan} ${p.path}: ${JSON.stringify(p.before)} -> ${JSON.stringify(p.after)}, by ${p.by}`; }).join("\n") : "No proposals."; }
  if (verb === "confirm") {
    const plan = load(`plans/${name(a)}.json`), f = factAt(plan, b); if (!f || f.path !== b) throw new Error(`${b} isn't a fact with a page and a day.`);
    const who = by(), proof = await prove(f.fact.source), was = f.fact.read; f.fact.read = d.day; save(`plans/${a}.json`, plan); log({ what: "confirmed", plan: a, path: b, read_before: was, source: f.fact.source, by: who, ...proof }); return `${a} ${b}: still so. Read ${d.day}.`;
  }
  if (verb === "propose") {
    const plan = load(`plans/${name(a)}.json`), f = factAt(plan, b), after = JSON.parse(c), source = after?.source ?? f?.fact.source; if (!source) throw new Error("No page is known for that. Give the whole fact, with its source.");
    put(structuredClone(plan), b, after); const who = by(), proof = await prove(source); mkdirSync(file("proposals/"), { recursive: true }); let n = 1; while (existsSync(file(`proposals/${d.day}-${a}-${n}.json`))) n++;
    const p = { id: `${d.day}-${a}-${n}`, plan: a, path: b, before: at(plan, b) ?? null, after, source, material: material(b), by: who, ...proof }; save(`proposals/${p.id}.json`, p); log({ what: "proposed", ...p }); return `Proposed ${p.id}.${p.material ? " It is material: someone else must accept it." : ""}`;
  }
  if (verb === "accept" || verb === "refuse") {
    const p = load(`proposals/${name(a)}.json`), who = by();
    if (verb === "refuse") { if (!o.why) throw new Error("Say why, with --why"); rmSync(file(`proposals/${a}.json`)); log({ what: "refused", id: a, by: who, why: o.why }); return `Refused ${a}.`; }
    if (p.material && who.trim().toLowerCase() === String(p.by).trim().toLowerCase()) throw new Error("This is material. Someone other than its proposer must accept it.");
    const plan = load(`plans/${p.plan}.json`); if (JSON.stringify(at(plan, p.path) ?? null) !== JSON.stringify(p.before)) throw new Error("The fact has changed since this was proposed. Propose it again.");
    o.quote ??= p.quote; if (p.unchecked) o.unchecked ??= p.unchecked; const proof = await prove(p.source); put(plan, p.path, p.after);
    const f = factAt(plan, p.path); if (f && f.fact.source === p.source) f.fact.read = d.day;
    save(`plans/${p.plan}.json`, plan); rmSync(file(`proposals/${a}.json`)); log({ what: "accepted", id: a, plan: p.plan, path: p.path, before: p.before, after: p.after, source: p.source, proposed_by: p.by, by: who, ...proof }); return `Accepted ${a}. Now run: npm run data && npm test`;
  }
  throw new Error("Use: list, confirm, propose, accept or refuse");
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const said: string[] = [], o: Record<string, string> = {}, v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) if (v[i]!.startsWith("--")) o[v[i]!.slice(2)] = v[++i] ?? ""; else said.push(v[i]!);
  review({ dir: new URL("../data/", import.meta.url), day: new Date().toISOString().slice(0, 10), get: fetch }, said, o).then(console.log, (e) => { console.error((e as Error).message); process.exitCode = 1; });
}
