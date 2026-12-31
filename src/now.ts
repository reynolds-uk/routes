// Who can take work now: one small answer that other software can lean on. For each AI program on this machine it says yes, likely, not known or no,
// and why. Version 1 of the answer is fixed: fields may be added, and none is taken away, renamed or given another meaning (schema/now.schema.json).
import { fromSignIn } from "./myai.ts";
import type { Routes } from "./index.ts";
import { accountName } from "./credits.ts";
import type { State } from "./ledger.ts";
import { toldNow, type Mine } from "./mine.ts";
import { has, plugs } from "./plugs.ts";
import { KEY, oddModel } from "./programs.ts";
import { DEFAULT, nameOf, type Rules } from "./rules.ts";
import { best, first, gaps, heldPlans, steps } from "./short.ts";
import { clock } from "./run.ts";
import { pen, wrap, type Look } from "./say.ts";
import { left as leastLeft } from "./signals.ts";

export interface NowJob { unattended: boolean; business: boolean; no_extra_spend: boolean }
/** yes: allowed, signed in, and the company itself says it may be used now. likely: the same, but only a meter with something left on it says so.
 *  check: allowed once what is in `settle` is checked or set, by the app or its owner. unknown: something isn't known, and nobody here can settle it by saying so.
 *  no: the rules, a limit, or the company says no. */
export type CanNow = "yes" | "likely" | "check" | "unknown" | "no";
export interface Worker {
  program: string; name: string; plan?: string; plan_name?: string; /** The size in `plan_name` is what the program took down when its owner signed in, so it may be old. Left out: it is the owner's own word, or the program's word now. */ size_from?: "sign_in"; can: CanNow; why: string;
  allowed: "yes" | "once_settled" | "unknown" | "no"; signed_in: "yes" | "not_seen"; /** The company's own word on ordinary use at this moment, where its program gives one. */ company_says: "yes" | "no" | "not_said";
  left?: number; window?: string; resets?: string; as_of?: string; until?: string; may_spend_more?: "no" | "yes" | "unless_set" | "unknown"; /** Whether the account can go on past the plan for money, as its own program says. Left out: it doesn't say. */ goes_on?: "yes" | "no";
  /** Set on a way that is paid by use and not by a plan, and the account it is charged to. */ pays?: "by_use"; account?: string;
  settle?: { code: string; ask: string; who: "app" | "person"; where?: string }[]; source?: string; read?: string;
}
export interface Now { routes_now: 1; at: string; answer: string; job: NowJob; anyone: boolean; pick?: { program: string; plan?: string; why: string }; workers: Worker[]; note: string }

const GOES: Record<string, string> = { "anthropic-claude": "usage credits are on", "openai-chatgpt": "the account holds bought credits", "github-copilot": "a budget beyond the plan is set", "x-subscription": "paying as you go is on" }, cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const RANK: Record<CanNow, number> = { yes: 0, likely: 1, check: 2, unknown: 3, no: 4 }, HOUR = 36e5;
const open = (w: Worker) => w.can === "yes" || w.can === "likely", iso = (n: number) => new Date(n).toISOString();
/** What a meter still tells. One read long ago, or whose window has started again since, tells nothing: recovery isn't worked out from the clock. */
function meter(s: State | undefined, plan: string, now: number) {
  const l = s?.left[plan]; if (!l) return {}; const at = Date.parse(l.at), fresh = now - at <= 2 * HOUR && !l.meters.some((m) => m.resets && Date.parse(m.resets) <= now), x = fresh ? leastLeft(l.meters, now) : undefined;
  return { ...(x ? { left: Math.round(x.left * 100) / 100, window: x.window, ...(x.resets ? { resets: x.resets } : {}), as_of: l.at } : {}), ...(l.may !== undefined && now - at <= HOUR / 6 ? { may: l.may } : {}) };
}
/** @param o.here which programs are on this machine; left out, it looks. @param o.by the owner's own results: which of these passed their check more often, and the words for it. */
export function whoCan(r: Routes, mine: Mine, job: NowJob, o: { rules?: Rules; here?: (command: string) => boolean; now?: number; /** Only this program. */ only?: string; by?: (ids: string[]) => { ids: string[]; by?: string } } = {}): Now {
  const now = o.now ?? Date.now(), rules = o.rules ?? DEFAULT, here = o.here ?? ((c: string) => has(c)), found = mine.found ?? [], planOf = (t: string) => t.startsWith("plan:") ? t.slice(5) : r.registry.plans.find((p) => p.tiers.some((x) => x.id === t))?.id;
  const said = new Set(mine.tiers.map(planOf)), held = heldPlans(r, [...mine.tiers, ...found.filter((f) => !said.has(planOf(f.tier))).map((f) => f.tier)]);
  const one = (p: ReturnType<typeof plugs>[number], h: (typeof held)[number] | undefined): Worker => {
    const base = { program: p.id, name: p.name }; if (!h) return { ...base, can: "unknown", allowed: "unknown", signed_in: "not_seen", company_says: "not_said", why: p.draws_on || p.id === "opencode" ? `No plan of yours is known for ${p.name}. Sign in to it, or say what you pay for.` : `${p.name} doesn't say which plan it uses.` };
    const plan = r.registry.plans.find((x) => x.id === h.plan)!, money = new Set(plan.routes.flatMap((x) => [...(x.spending.prevent ?? []).map((y) => y.code), ...(x.spending.needs ?? [])])), on = toldNow(mine.state, now)[h.plan]?.on, have = [...mine.met, ...(on === false ? money : []) /* its own program says that nothing more can be charged */, ...(job.unattended ? [] : ["person:present"]), ...(job.business ? [] : ["use:personal"])];
    const c = best(r, plan, { unattended: job.unattended, business: job.business, noExtraSpend: job.no_extra_spend, have, ...(h.tiers ? { mine: h.tiers.map((tier) => ({ tier })) } : {}) }, [p.id]);
    // A key in the environment wins over the plan in Claude Code, always when it runs by itself, and is charged for each use: https://code.claude.com/docs/en/authentication
    const diverted = p.id === "claude-code" && h.plan === "anthropic-claude" && !!process.env.ANTHROPIC_API_KEY, odd = p.id === "codex" ? oddModel(mine.state) : undefined, todo: { code: string; ask: string; who: "app" | "person"; setting?: { where: string; setting: string; value: string } }[] = c.can === "yes" ? [...(diverted ? [{ code: "unset:ANTHROPIC_API_KEY", ask: "ANTHROPIC_API_KEY is set here, and Claude Code can charge that key in place of the plan. Is it unset where Claude Code is started?", who: "app" as const }] : []), ...(odd ? [{ code: "set:codex-model", ask: `Codex is set to ${odd}, which it doesn't offer on this account. In Codex, type /model and choose another.`, who: "person" as const }] : []), ...steps(c.a)] : [], allowed = c.can === "yes" ? todo.length ? "once_settled" : "yes" : c.can === "not_known" ? "unknown" : "no";
    const signed = found.some((f) => f.by === p.name && planOf(f.tier) === h.plan) ? "yes" as const : "not_seen" as const, m = meter(mine.state, h.plan, now), out = Object.entries(mine.state?.out ?? {}).find(([k, v]) => (k === h.plan || k.startsWith(`${h.plan}/`)) && Date.parse(v.until) > now)?.[1];
    const where = (code: string) => plan.routes.flatMap((x) => x.spending.prevent ?? []).find((y) => y.code === code)?.where, company_says = m.may === undefined ? "not_said" as const : m.may ? "yes" as const : "no" as const, share = m.left === undefined ? "" : `${Math.round(m.left * 100)}% of the ${m.window} is left`, fact = c.a.no[0] ?? (allowed === "unknown" ? c.a.unsure[0] : undefined) ?? c.a.evidence.find((e) => e.about === (job.unattended ? "unattended" : "tool")) ?? c.a.evidence[0];
    const [can, why]: [CanNow, string] = allowed === "no" ? ["no", first(c.a.no[0]!.say)]
      : company_says === "no" ? ["no", `${plan.company} says it can't be used just now.`]
      : out && !(company_says === "yes" && out.why === "limit") ? ["no", ({ limit: "Its allowance is used up.", pay: "It asks for payment.", sign_in: "It needs you to sign in again." } as Record<string, string>)[out.why] ?? "It is out for now."]
      : m.left !== undefined && m.left <= 0.02 && company_says !== "yes" ? ["no", `Only ${share}.`]
      : c.can === "not_known" ? ["unknown", gaps(plan, c).replace("that program", p.name)] : signed === "not_seen" ? ["unknown", `No sign-in to ${h.name} was seen in ${p.name}.`]
      : todo.length ? ["check", [...(share ? [`${cap(share)}.`] : []), ...new Set(todo.map((t) => !money.has(t.code) ? t.ask : on ? `Past its limit it goes on, and costs extra: ${GOES[h.plan] ?? "paying for more is on"}.` : `It stops at its limit, unless you have turned on paying for more. ${p.name} doesn't say.${where(t.code) ? ` To look: ${where(t.code)}.` : ""}`))].join(" ")]
      : company_says === "yes" ? ["yes", `${plan.company} says it may be used now${share ? `, and ${share}` : ""}.`]
      : m.left !== undefined ? ["likely", `${cap(share)}. Nothing says it is blocked.`] : ["unknown", `Allowed and signed in, but nothing has said how much is left.`];
    return { ...base, plan: h.plan, plan_name: h.name, ...(h.tiers && !said.has(h.plan) && found.some((f) => planOf(f.tier) === h.plan && fromSignIn(f)) ? { size_from: "sign_in" as const } : {}), can, why, allowed, signed_in: signed, company_says, ...(m.left !== undefined ? { left: m.left, window: m.window!, ...(m.resets ? { resets: m.resets } : {}), as_of: m.as_of! } : {}), ...(can === "no" && out && allowed !== "no" && !out.guessed ? { until: out.until } : {}), may_spend_more: c.a.may_spend_more, ...(on === undefined ? {} : { goes_on: on ? "yes" as const : "no" as const }),
      ...(todo.length ? { settle: todo.map((t) => ({ code: t.code, ask: on && money.has(t.code) ? `Past its limit it costs extra, because ${GOES[h.plan] ?? "paying for more is on"}. Is that to be turned off?` : t.ask, who: t.who, ...(t.setting ? { where: `${t.setting.where}: set ${t.setting.setting} to ${t.setting.value}` } : {}) })) } : {}), ...(fact?.source ? { source: fact.source, ...(fact.read ? { read: fact.read } : {}) } : {}) };
  };
  /** An account paid by use, in the maker's own program where there is one, or else in OpenCode, which can sign in to any of them. Its price is money on top, so it never comes before a plan, and is never picked here. */
  const paid = (mine.accounts ?? []).flatMap((id): Worker[] => {
    if (!r.credits?.sellers[id]) return []; const own = ({ anthropic: "claude-code", openai: "codex" } as Record<string, string>)[id], p = [own, "opencode"].flatMap((x) => x ? plugs().filter((y) => y.id === x) : []).find((y) => here(y.command) && (!o.only || y.id === o.only)); if (!p) return [];
    const name = accountName(r.credits, id), need = KEY[`${p.id} credits/${id}`], set = need ? !!process.env[need] : false, out = mine.state?.out[`credits/${id}`], base = { program: p.id, name: p.name, plan_name: name, pays: "by_use" as const, account: id, allowed: "unknown" as const, signed_in: set ? "yes" as const : "not_seen" as const, company_says: "not_said" as const, may_spend_more: "yes" as const };
    if (job.no_extra_spend) return [{ ...base, can: "no", why: "It is charged for each use, and this job may not cost extra." }];
    if (out && Date.parse(out.until) > now) return [{ ...base, can: "no", why: out.why === "pay" ? "It asks for payment." : "It is out for now.", ...(out.guessed ? {} : { until: out.until }) }];
    if (need && !set) return [{ ...base, can: "check", why: `It needs your key, as ${need}, where ${p.name} is started.`, settle: [{ code: `key:${id}`, ask: `Is ${need} set where ${p.name} is started?`, who: "app" }] }];
    return [{ ...base, can: "unknown", why: "It is charged for each use. Nothing says how much credit is left on it." }];
  });
  // A program that draws on one company's plan has one line. OpenCode can be signed in to several, so it has one for each it is signed in to.
  const workers = plugs().filter((p) => here(p.command) && (!o.only || p.id === o.only)).flatMap((p) => { if (p.draws_on) return [one(p, held.find((h) => h.plan === p.draws_on))]; if (p.id !== "opencode" && p.id !== "hermes") return [one(p, undefined)]; const l = held.filter((h) => found.some((f) => f.by === p.name && planOf(f.tier) === h.plan)); return l.length ? l.map((h) => one(p, h)) : [one(p, undefined)]; }).concat(paid)
    .sort((a, b) => RANK[a.can] - RANK[b.can] || Number(!!a.pays) - Number(!!b.pays) || a.name.localeCompare(b.name) || (a.plan ?? "").localeCompare(b.plan ?? ""));
  const free = workers.filter(open), ids = [...new Set(free.map((w) => w.program))], to = (program: string, why: string) => { const w = free.find((x) => x.program === program)!; return { program, ...(w.plan ? { plan: w.plan } : {}), why }; };
  // The same order as everywhere in Routes: the owner's rules, then the only one there is, then their own results. Otherwise nobody is put first.
  // A rule that names only a model can't be settled here, so nothing after it is called the first.
  const vague = rules.next.findIndex((n) => !n.program), ruled = (vague < 0 ? rules.next : rules.next.slice(0, vague)).find((n) => ids.includes(n.program!))?.program, own = !rules.next.length && ids.length > 1 ? o.by?.(ids) : undefined;
  const pick = o.only ? undefined : ruled ? to(ruled, "It is the first in your rules that can.") : rules.next.length ? undefined : ids.length === 1 ? to(ids[0]!, "It is the only one known to be able to.") : own?.by ? to(own.ids[0]!, `By your own results: ${own.by}.`) : undefined;
  const names = (l: Worker[]) => [...new Set(l.map((w) => w.name))].join(", ").replace(/, ([^,]*)$/, " and $1"), say = (c: CanNow) => workers.filter((w) => w.can === c);
  return { routes_now: 1, at: iso(now), answer: !workers.length ? o.only ? `${nameOf(o.only)} isn't on this machine.` : "No AI program that Routes knows was found on this machine." : [...(say("yes").length ? [`Yes: ${names(say("yes"))}.`] : []), ...(say("likely").length ? [`Likely: ${names(say("likely"))}.`] : []), ...(!free.length ? ["None that is known to be able to."] : []), ...(say("check").length ? [`Once something is checked: ${names(say("check"))}.`] : []), ...(say("unknown").length ? [`Not known: ${names(say("unknown"))}.`] : []), ...(say("no").length ? [`No: ${names(say("no"))}.`] : []), ...(pick ? [`Pick: ${nameOf(pick.program)}. ${pick.why}`] : free.length && !o.only ? [rules.next.length ? "Your rules don't settle which." : "More than one can, and nothing says which, so you pick."] : [])].join(" "),
    job, anyone: free.length > 0, ...(pick ? { pick } : {}), workers, note: "A yes is the most that can be known beforehand. The company can still refuse, so be ready for that." };
}
/** The same as lines of text. */
export function nowLines(x: Now, o: Look): string {
  const c = pen(o), w = Math.max(10, ...x.workers.map((y) => y.name.length)), MONEY = /^(?:set:|no-)/, cost = (y: Worker) => y.can === "check" && y.settle!.every((s) => MONEY.test(s.code)), SAY = (y: Worker) => ({ yes: "yes", likely: "likely", check: cost(y) ? "may cost" : "check first", unknown: "not known", no: "no" })[y.can], costs = x.workers.filter(cost), job = `${x.job.unattended ? "With nobody there" : "With you there"}, for ${x.job.business ? "work" : "yourself"}, ${x.job.no_extra_spend ? "never costing more than the plan" : "even if it may cost more than the plan"}`;
  if (!x.workers.length) return `  ${x.answer}`;
  return [`  ${c.bold("Who can take work now")}`, `  ${c.dim(job)}`, "", ...x.workers.map((y) => `  ${y.name.padEnd(w)}  ${(open(y) ? c.bold : (s: string) => s)(SAY(y).padEnd(11))}  ${wrap(`${y.plan_name ? `${y.plan_name}. ` : ""}${y.why}`, o.width - 2, " ".repeat(w + 17)).trimStart()}${y.until ? c.dim(` Opens ${clock(y.until)}`) : ""}`),
    ...(x.pick ? ["", `  ${c.bold(nameOf(x.pick.program))}: ${x.pick.why.charAt(0).toLowerCase()}${x.pick.why.slice(1)}`] : []), ...(costs.length ? ["", `  ${c.bold("routes now --may-spend")}  if it may cost extra`, ...(costs.some((y) => y.goes_on !== "yes") ? [`  ${c.bold("routes now --ask")}        if you know that it can't`] : [])] : []), ...x.workers.filter((y) => y.size_from).slice(0, 1).flatMap((y) => ["", `  ${wrap(`${y.plan_name} is what ${y.name} took down when you signed in to it. If you have changed plan since, say so: routes mine`, o.width - 2, "  ")}`]), "", `  ${c.dim(wrap(x.note, o.width - 2, "  ").trimStart())}`].join("\n");
}
/** What was typed after `routes now`. */
export function nowJob(words: string[], flags: Set<string>, business = false): { job: NowJob; only?: string; odd?: string } {
  const said = words.join(" ").trim().toLowerCase(), one = said ? plugs().find((p) => [p.id, p.command, p.name.toLowerCase()].includes(said))?.id : undefined;
  return { job: { unattended: flags.has("--alone"), business: flags.has("--work") || (business && !flags.has("--me")), no_extra_spend: !flags.has("--may-spend") }, ...(one ? { only: one } : said ? { odd: said } : {}) };
}
