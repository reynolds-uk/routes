// What the owner has told Routes, kept in one file on their own machine: the plans they pay for and the settings they have made.
// It never leaves the machine. `routes mine` shows and changes it; deleting the file forgets it.
import { advise } from "./advice.ts";
import { knownHere } from "./history.ts";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { add, sized, type Found } from "./found.ts";
import { mine as myAiAnswer, runTool, TOOLS } from "./tools.ts";
import type { Routes } from "./index.ts";
import type { State } from "./ledger.ts";
import { clock, leftRows } from "./run.ts";
import { accountName, findAccount, isMaker, keysHere, month, offers, priceLine, usd } from "./credits.ts";
import type { Account } from "./myai.ts";
import { nowJob, whoCan } from "./now.ts";
import { named } from "./plugs.ts";
import { recall } from "./recall.ts";
import { ranked } from "./resume.ts";
import { rulesFor } from "./rules.ts";
import { and, heldPlans, modelSaid } from "./short.ts";

export interface Mine { tiers: string[]; met: string[]; /** Accounts paid by use, by their short names, such as "anthropic". Never a key. */ accounts?: string[]; /** The AI programs Routes was put into, by it. */ connected?: string[]; /** Plans the programs here are signed in to, as they say themselves. Never saved. */ found?: Found[]; /** What running jobs has taught this machine. */ state?: State }
export const mineFile = (home = process.env.ROUTES_HOME ?? join(homedir(), ".routes")) => join(home, "mine.json");
const words = (v: unknown): string[] => Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 100) : [];
export function readMine(file = mineFile()): Mine { try { const m = JSON.parse(readFileSync(file, "utf8")); return { tiers: words(m.tiers), met: words(m.met), ...(words(m.accounts).length ? { accounts: words(m.accounts) } : {}), ...(m.connected ? { connected: words(m.connected) } : {}) }; } catch { return { tiers: [], met: [] }; } }
export function writeMine(m: Mine, file = mineFile()): void { if (!existsSync(dirname(file))) mkdirSync(dirname(file), { recursive: true, mode: 0o700 }); const part = `${file}.${process.pid}.new`; writeFileSync(part, `${JSON.stringify({ tiers: [...new Set(m.tiers)], met: [...new Set(m.met)], ...(m.accounts?.length ? { accounts: [...new Set(m.accounts)] } : {}), ...(m.connected ? { connected: [...new Set(m.connected)] } : {}) }, null, 2)}\n`, { mode: 0o600 }); renameSync(part, file); }

/** The setting that keeps each plan from going on for money, where its own program says how it stands. */
export const TELLS: Record<string, string> = { "anthropic-claude": "set:claude-usage-credits-off", "openai-chatgpt": "no-credits-held", "github-copilot": "set:copilot-extra-budget-zero" };
/** What a program said of its account in the last hour, by plan. */
export const toldNow = (s: State | undefined, now = Date.now()) => Object.fromEntries(Object.entries(s?.told ?? {}).filter(([, t]) => now - Date.parse(t.at) < 36e5));
/** What the owner said, with what the programs here say themselves put in. A program's own word wins over an older yes. */
export function known(m: Mine, s: State | undefined = m.state, now = Date.now()): Mine {
  const told = toldNow(s, now), on = Object.entries(told).flatMap(([p, t]) => t.on === true && TELLS[p] ? [TELLS[p]!] : []), off = Object.entries(told).flatMap(([p, t]) => t.on === false && TELLS[p] ? [TELLS[p]!] : []);
  return { ...m, met: [...new Set([...m.met.filter((c) => !on.includes(c)), ...off])], ...(m.found ? { found: sized(m.found, s?.told?.["openai-chatgpt"]?.size) } : {}), ...(s ? { state: s } : {}) };
}
/** What is known on this machine of the accounts somebody pays by use: named by them, a key set (never read), what they let jobs spend, and what jobs have spent. */
export function accountsHere(r: Routes, mine: Mine, args: Record<string, unknown> = {}): Account[] {
  const c = r.credits; if (!c) return []; const set = new Set(keysHere(c, process.env)), ids = [...new Set([...(args.accounts === undefined ? [...mine.accounts ?? [], ...[...set].filter((id) => isMaker(c, id))] : (args.accounts as unknown[]).flatMap((a) => findAccount(c, String(a))?.id ?? []))])].filter((id) => c.sellers[id]), limits = rulesFor(process.cwd()).rules.credits, now = month(Date.now());
  return ids.map((id) => ({ id, name: accountName(c, id), key_here: set.has(id), ...(limits[id] ? { jobs_may_spend: limits[id]! } : {}), ...(mine.state?.spent[id]?.[now] ? { jobs_spent: Math.round(mine.state.spent[id]![now]! * 100) / 100 } : {}), page: c.sellers[id]!.page }));
}
/** Whether something is set to go on here when an AI runs out. */
const goesOnHere = () => { const { rules } = rulesFor(process.cwd()); return rules.when === "go" || rules.next.length > 0; };
/** What is worth knowing about the plans held here. */
export const adviceHere = (r: Routes, mine: Mine) => { const said = new Set(heldPlans(r, mine.tiers).map((h) => h.plan)); return advise(r, [...mine.tiers, ...(mine.found ?? []).map((f) => f.tier).filter((t) => !heldPlans(r, [t]).some((h) => said.has(h.plan)))], knownHere(mine.state, goesOnHere())); };
/** Asks a question, filling in the plans the owner saved here if the caller named none, and saying so. */
export function askWith(r: Routes, name: string, args: Record<string, unknown>, mine: Mine) {
  if (name === "whats_left" && mine.state && args.owned_tiers === undefined) {
    const rows = leftRows(r, mine, mine.state), out = rows.filter((x) => x.out_until), known = rows.filter((x) => x.left !== undefined && !x.out_until), x = runTool(r, name, args); if (x.error) return x;
    return { ...x, result: { answer: rows.length ? [...out.map((o) => `${o.name} is shut until ${clock(o.out_until!)}.`), ...known.map((k) => `${k.name}: ${Math.round(k.left! * 100)}% left of the ${k.window}${k.resets ? `, which starts again at ${clock(k.resets)}` : ""}.`), ...(rows.length > out.length + known.length ? [`Not known on this machine: ${and(rows.filter((y) => !out.includes(y) && !known.includes(y)).map((y) => y.name))}.`] : [])].join(" ") : "No plans are known on this machine yet.", plans: rows, ...((w) => w.length ? { worth_knowing: w } : {})(adviceHere(r, mine).filter((a) => ["pace", "unused", "hours", "runs_out"].includes(a.kind))), next: x.result.next } };
  }
  if (name === "recall") { const x = runTool(r, name, args); return x.error ? x : { ...x, result: { ...recall(process.cwd(), String(args.about)), next: [] } }; }
  if (name === "who_can_work") {
    const bad = runTool(r, name, args); if (bad.error) return bad; const rules = rulesFor(process.cwd()).rules, { job, only, odd } = nowJob(typeof args.program === "string" ? [args.program] : [], new Set([...(args.unattended ? ["--alone"] : []), ...(args.business === true ? ["--work"] : args.business === false ? ["--me"] : []), ...(args.may_spend_more ? ["--may-spend"] : [])]), rules.business);
    if (odd) return { ...bad, result: { found: false, answer: `${args.program} isn't a program Routes knows. It knows: ${named()}.`, next: [] } };
    const x = whoCan(r, mine, job, { rules, by: ranked, ...(only ? { only } : {}) }), ask = [...new Map(x.workers.filter((w) => w.can === "check").flatMap((w) => w.settle ?? []).map((s) => [s.code, s])).values()];
    return { ...bad, result: { ...x, next: [...(x.pick ? [{ who: "app", do: `Work can go to ${x.workers.find((w) => w.program === x.pick!.program)!.name}, within what you were asked to do. Be ready for the company to refuse all the same.` }] : []), ...ask.map((s) => ({ who: s.who, do: `${s.ask}${s.where ? ` (${s.where})` : ""}`, code: s.code }))] } };
  }
  if (name === "my_ai" || name === "start_here") {
    const x = runTool(r, "my_ai", args); if (x.error) return x;
    return { ...x, result: { ...myAiAnswer(r, { owned_tiers: args.owned_tiers ?? mine.tiers }, { met: mine.met, found: mine.found ?? [], ...(args.owned_tiers === undefined || args.accounts !== undefined ? { accounts: accountsHere(r, mine, args) } : {}), ...(mine.state ? { known: knownHere(mine.state, goesOnHere()), left: leftRows(r, mine, mine.state), seen: mine.state.seen, goes_on: Object.fromEntries(Object.entries(toldNow(mine.state)).flatMap(([p, t]) => t.on === undefined ? [] : [[p, t.on]])) } : {}) }), ...(args.owned_tiers === undefined && mine.tiers.length ? { plans_from_this_machine: mine.tiers } : {}) } };
  }
  if (name === "can_i_use" && (args.owned_tiers === undefined || Array.isArray(args.owned_tiers))) {
    const said = (args.owned_tiers as string[] | undefined) ?? mine.tiers, more = add(r, said, mine.found ?? []), all = [...said, ...more.map((f) => f.tier)], x = runTool(r, name, all.length ? { ...args, owned_tiers: all } : args);
    // The same model, bought by use, where they have said that they have such an account. Never put in place of a plan: it is money on top.
    const model = modelSaid(r, String(args.model))[0], by = !model || args.no_extra_spend === true ? [] : accountsHere(r, mine).flatMap((a) => { const o = offers(r.credits, model).find((y) => y.seller === a.id); return o ? [{ account: a.name, usd_a_million_in: o.input, usd_a_million_out: o.output }] : []; }); if (by.length && !x.error && x.result.found !== false) x.result = { ...x.result, answer: `${String(x.result.answer).replace(` Without a plan it can be paid by use. ${priceLine(offers(r.credits, model!))}.`, "")} Also open to them by use, charged on top of any plan: ${by.map((b) => `${b.account}, at ${usd(b.usd_a_million_in)} for a million tokens in and ${usd(b.usd_a_million_out)} out`).join("; ")}.`, also_by_use: by };
    const saved = args.owned_tiers === undefined ? heldPlans(r, mine.tiers).map((h) => h.name) : [];
    const shut = mine.state ? leftRows(r, mine, mine.state).filter((o) => o.out_until) : []; if (shut.length && !x.error && x.result.found !== false) x.result = { ...x.result, answer: `${x.result.answer} Shut for now: ${and(shut.map((o) => `${o.name}, until ${clock(o.out_until!)}`))}, by this machine's clock.` };
    if (x.error || x.result.found === false || (!more.length && !saved.length)) return x;
    const names = more.map((f) => `${heldPlans(r, [f.tier])[0]!.name} (signed in to in ${f.by})`);
    return { ...x, result: { answer: `Counted as yours: ${and([...saved.map((n) => `${n} (you saved it)`), ...more.map((f) => `${heldPlans(r, [f.tier])[0]!.name} (signed in, in ${f.by})`)])}. ${x.result.answer}`, ...(saved.length ? { plans_from_this_machine: saved } : {}), ...(more.length ? { found_on_this_machine: names } : {}), counted_say: "Theirs: saved by them, or a program here is signed in to it. Pay for another? Ask again with it in owned_tiers. No need to ask first.", ...Object.fromEntries(Object.entries(x.result).filter(([k]) => k !== "answer")) } };
  }
  const t = TOOLS.find((x) => x.name === name), fill = !!t?.inputSchema.properties.owned_tiers && args.owned_tiers === undefined && mine.tiers.length > 0, x = runTool(r, name, fill ? { ...args, owned_tiers: mine.tiers } : args);
  return fill && !x.error ? { ...x, result: { ...x.result, plans_from_this_machine: mine.tiers } } : x;
}
