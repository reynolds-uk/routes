// The answer first. A person asks one thing; this says what can be said from only what is known, and never waits for the rest.
// Where a part of the job wasn't given, every case of it is worked through: if they all come out the same it isn't asked, and if they don't, both are told.
import { tierName } from "./alternatives.ts";
import type { Answer, Need, Plan, Routes, Tier, ToConfirm } from "./index.ts";

export type Can = "yes" | "not_known" | "no" | "no_model";
export interface PlanAnswer { plan: string; name: string; yours?: true; answer: Can | "depends"; say: string; /** Where the job's cases differ: what each comes to. */ cases?: { when: string; answer: Can; say: string }[]; price?: string; may_spend_more?: Answer["may_spend_more"]; route?: string; in?: string; needs?: { say: string; code: string; who: "app" | "person"; where?: string }[]; source?: string; read?: string }
/** A model from the words people use: "Opus 5.6", "GLM 5.4". One name, or those it could be; never a guess between two. */
export function modelSaid(r: Routes, said: string): string[] {
  const whole = r.model(said.trim()); if (whole) return [whole];
  const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, ""), n = flat(said), all = Object.keys(r.registry.carriers), tail = (m: string) => flat(m.split("/").pop()!); if (n.length < 3) return [];
  for (const f of [(m: string) => tail(m) === n, (m: string) => flat(m) === n, (m: string) => tail(m).endsWith(n), (m: string) => tail(m).includes(n)]) { const hit = all.filter(f); if (hit.length) return hit; }
  return [];
}
export interface Held { plan: string; name: string; /** The sizes held, where they are known. */ tiers?: string[] }
export const APPS: Record<string, string> = { opencode: "OpenCode", "claude-code": "Claude Code", codex: "Codex", "grok-build": "Grok Build", antigravity: "Antigravity", custom: "your own program" };
const RANK: Record<Can, number> = { yes: 0, not_known: 1, no: 2, no_model: 3 };
export const nameOf = (p: Plan) => (p.name.includes(p.company) ? p.name : `${p.company} ${p.name}`).replace(", Personal Edition", "").replace(/^Moonshot AI (Kimi Code).*/, "$1").replace(/^(?:Anthropic|OpenAI) /, "");
export const and = (l: string[], w = "and") => l.length < 2 ? l[0] ?? "" : `${l.slice(0, -1).join(", ")} ${w} ${l.at(-1)}`;
const least = (p: Plan, only?: string[]) => { const t = p.tiers.filter((x) => !only || only.includes(x.id)).map((x) => x.price).filter((x) => x.amount !== null).sort((a, b) => a.amount! - b.amount!)[0]; return t ? `${(only ?? p.tiers).length > 1 ? "from " : ""}${t.currency === "USD" ? "$" : `${t.currency} `}${t.amount} a ${t.per}` : undefined; };
const GAP: Record<string, string> = { unattended: "whether it may run with nobody there", business: "whether it may be used for a business", own_software: "whether your own program may use it", tool: "whether that program may use it", model: "whether it has this model", spending: "whether it can spend beyond the plan" };

export interface Case { can: Can; a: Answer; app: string }
const SPEND: Record<Answer["may_spend_more"], number> = { no: 0, unless_set: 1, unknown: 2, yes: 3 };
const settledBy = (n: Need) => [...(n.business === false ? ["use:personal"] : []), ...(n.unattended === false ? ["person:present"] : [])];
/** The best way in on one plan for one whole case. A program that wasn't named is the person's to choose, so the best one counts and is named. */
export function best(r: Routes, p: Plan, need: Need, apps: string[]): Case {
  let out: Case | undefined;
  for (const app of need.application ? [need.application] : apps) for (const x of p.routes) {
    const n = { ...need, application: app, have: [...(need.have ?? []), ...settledBy(need)] }, a = r.one(x.id, n)!, can: Can = a.no.some((w) => w.about === "model" && w.why === "not_offered") ? "no_model" : a.no.length ? "no" : a.status === "uncertain" ? "not_known" : "yes";
    const work = (c: Case) => RANK[c.can] * 100 + c.a.unsure.filter((u) => u.why !== "condition").length * 10 + steps(c.a).length + SPEND[c.a.may_spend_more] * 2 - (c.a.route.endsWith(`/${c.app}`) ? 0.5 : 0), c = { can, a, app };
    if (!out || work(c) < work(out)) out = c;
  }
  return out!;
}
export const steps = (a: Answer): ToConfirm[] => a.to_confirm.filter((c) => c.kind === "condition" || c.kind === "setting");
/** A reason in one sentence. The rest is on the page it names. */
export const first = (s: string) => /^(.+?\.)\s+[A-Z]/.exec(s)?.[1] ?? s;
export const lower = (s: string) => /^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s;
function words(p: Plan, c: Case, name = nameOf(p)): string {
  if (c.can === "no_model") return `${name} doesn't have it.`;
  if (c.can === "no") return `${name} doesn't allow it: ${lower(first(c.a.no[0]!.say))}`;
  if (c.can === "yes") return `${name} allows it.`;
  return c.a.unsure.some((u) => u.about === "model" && u.why === "not_checked") ? `Nobody has checked whether ${name} has it.` : `${name} has it, but ${gaps(p, c, true)}`;
}
/** What isn't known of a way in, in one sentence. `within`: it follows other words. */
export function gaps(p: Plan, c: Case, within = false): string {
  const open = c.a.unsure.filter((u) => u.why !== "condition"), of = (...w: string[]) => [...new Set(open.filter((u) => w.includes(u.why)).map((u) => GAP[u.about] ?? u.about))], silent = of("not_said"), unread = of("not_checked");
  // Where the page says something short of an answer, that is told in place of "it isn't said".
  const near = open.filter((u) => u.why === "not_said" && !/^.*, as far as we read them, don't say/.test(u.say)), blank = silent.filter((s) => !near.some((u) => (GAP[u.about] ?? u.about) === s));
  const rest = open.filter((u) => u.why !== "not_said" && u.why !== "not_checked").map((u) => u.why === "old" || u.why === "page_changed" ? "a fact it rests on is due to be read again" : u.why === "secondhand" ? "a fact it rests on wasn't read on the company's own page" : lower(u.say).replace(/\.$/, ""));
 const s = and([...near.map((u) => first(u.say).replace(/\.$/, "")), ...(blank.length ? [`${p.company}'s pages don't say ${and(blank, "or")}`] : []), ...(unread.length ? [`nobody has checked ${and(unread, "or")}`] : []), ...new Set(rest)]); return `${within ? s : s.charAt(0).toUpperCase() + s.slice(1)}.`;
}

/** Yes in at least one case of the job. */
export const mayDo = (x: PlanAnswer) => x.answer === "depends" && x.cases!.some((c) => c.answer === "yes");
export interface Short { answer: string; can: "yes" | "depends" | "not_known" | "no"; yours: PlanAnswer[]; others: PlanAnswer[]; /** Plans already paid for that may do this kind of job now, with another model. */ instead?: { plan: string; name: string; in: string; route: string; /** Only in these cases. */ when?: string; source?: string; read?: string }[]; assumed?: string; ask?: string; plans_known: boolean }
export function short(r: Routes, need: Need & { model: string }, held: Held[]): Short {
  const model = r.model(need.model)!, m = model.split("/").pop()!, apps = Object.keys(APPS), mine = new Map(held.map((h) => [h.plan, h.name])), own = new Map(held.map((h) => [h.plan, h.tiers]));
  const cases = (need.unattended === undefined ? [false, true] : [need.unattended]).flatMap((unattended) => (need.business === undefined ? [false, true] : [need.business]).map((business) => ({ unattended, business })));
  const when = (c: { unattended: boolean; business: boolean }) => and([...(need.unattended === undefined ? [c.unattended ? "with nobody there" : "with you there"] : []), ...(need.business === undefined ? [c.business ? "for a business" : "for yourself"] : [])]);
  const one = (p: Plan): PlanAnswer => {
    const all = cases.map((c) => ({ c, got: best(r, p, { ...need, ...c, ...(own.get(p.id) ? { mine: own.get(p.id)!.map((tier) => ({ tier })) } : {}) }, apps) })), kinds = new Set(all.map((x) => x.got.can)), top = [...all].sort((a, b) => RANK[a.got.can] - RANK[b.got.can])[0]!;
    // One word for every case only when every case comes to it. What is said is then what holds in all of them.
    const same = kinds.size === 1, shown = same ? [...all].sort((a, b) => a.got.a.unsure.length - b.got.a.unsure.length)[0]!.got : top.got, a = shown.a, needs = shown.can === "yes" ? steps(a) : [], fact = (shown.can === "yes" ? a.evidence.find((e) => e.about === "unattended") ?? a.evidence[0] : a.no[0] ?? a.unsure.find((u) => u.why !== "condition")) as { source?: string; read?: string } | undefined;
    const parts = same ? undefined : [...new Map(all.map((x) => [x.got.can, x])).keys()].map((k) => { const l = all.filter((x) => x.got.can === k); return { when: phrase(l.map((x) => x.c)), answer: k, say: words(p, [...l].sort((a, b) => b.got.a.unsure.length - a.got.a.unsure.length)[0]!.got, mine.get(p.id)) }; });
    const price = mine.has(p.id) ? undefined : least(p, r.route(a.route)?.route.tiers);
    return { plan: p.id, name: mine.get(p.id) ?? nameOf(p), ...(mine.has(p.id) ? { yours: true as const } : {}), answer: same ? shown.can : "depends", say: words(p, shown, mine.get(p.id)), ...(parts ? { cases: parts } : {}), ...(price && shown.can !== "no_model" ? { price } : {}), ...(shown.can === "yes" ? { may_spend_more: a.may_spend_more } : {}), ...(shown.can === "yes" || shown.can === "not_known" ? { route: a.route, ...(need.application === undefined ? { in: APPS[shown.app]! } : {}) } : {}), ...(needs.length ? { needs: needs.map((n) => ({ say: n.ask, code: n.code, who: n.who, ...(n.setting ? { where: `${n.setting.setting}: ${n.setting.value}, in ${n.setting.where}` } : {}) })) } : {}), ...(fact?.source ? { source: fact.source, read: fact.read } : {}) };
  };
  /** Says which cases, in as few words as they need. */
  function phrase(l: { unattended: boolean; business: boolean }[]): string {
    const u = new Set(l.map((c) => c.unattended)), b = new Set(l.map((c) => c.business)), full = l.length === u.size * b.size;
    if (!full) return l.map(when).join(", or ");
    return and([...(need.unattended === undefined && u.size === 1 ? [[...u][0] ? "with nobody there" : "with you there"] : []), ...(need.business === undefined && b.size === 1 ? [[...b][0] ? "for a business" : "for yourself"] : [])]);
  }
  const plans = [...r.registry.plans].sort((a, b) => a.name.localeCompare(b.name)).map(one), order = (x: PlanAnswer) => x.answer === "depends" ? 0.5 : RANK[x.answer];
  const yours = plans.filter((x) => x.yours).sort((a, b) => order(a) - order(b)), others = plans.filter((x) => !x.yours && x.answer !== "no_model").sort((a, b) => order(a) - order(b)), top = yours[0] ? yours[0].answer : undefined;
  const job = [m, need.application && `in ${APPS[need.application] ?? need.application}`, need.unattended === undefined ? "" : need.unattended ? "with nobody there" : "with you there", need.business === undefined ? "" : need.business ? "for a business" : "for yourself"].filter(Boolean).join(" ");
  const depends = (x: PlanAnswer) => {
    const why = (c: { answer: Can; say: string }) => c.say.replace(/^.*?(?:doesn't allow it: |has it, but )/, "").replace(/\.$/, ""), l = [...x.cases!].sort((p, q) => RANK[p.answer] - RANK[q.answer]), last = l.at(-1)!;
    return `${x.name}: ${l.map((c, i) => `${c === last && i ? "otherwise" : c.when}, ${c.answer === "yes" ? "yes" : c.answer === "no" ? `no, as ${why(c)}` : `nobody can say, as ${why(c)}`}`).join(". ").replace(/\. ([a-z])/g, (_m, q: string) => `. ${q.toUpperCase()}`)}.`;
  };
  const can = (x: PlanAnswer) => `${x.name}${x.in ? `, in ${x.in}` : ""}${x.needs ? `, once ${x.needs.length === 1 ? "one thing is" : `${x.needs.length} things are`} settled` : ""}`;
  const spend = (l: PlanAnswer[]) => l.flatMap((y) => { const x = { may_spend_more: y.may_spend_more, name: l.length === 1 ? "it" : y.name }, up = l.length === 1 ? "It" : y.name; return x.may_spend_more === "yes" ? [`${up} can spend beyond the plan.`] : x.may_spend_more === "unless_set" ? [`${up} can spend beyond the plan unless that is turned off.`] : x.may_spend_more === "unknown" ? [`Whether ${x.name} can spend beyond the plan isn't known.`] : []; });
  const yes = yours.filter((x) => x.answer === "yes"), dep = yours.filter((x) => x.answer === "depends"), dunno = yours.filter((x) => x.answer === "not_known"), no = yours.filter((x) => x.answer === "no"), none = yours.filter((x) => x.answer === "no_model"), free = others.filter((x) => x.answer === "yes"), some = others.filter(mayDo);
  // A plan already paid for that may do such a job with another model is worth more than one to buy.
  const instead = yes.length || dep.length ? [] : held.flatMap((h) => { const p = r.registry.plans.find((x) => x.id === h.plan); if (!p) return []; const { model: _m, ...job_ } = need, all = cases.map((c) => ({ c, got: best(r, p, { ...job_, ...c, ...(h.tiers ? { mine: h.tiers.map((tier) => ({ tier })) } : {}) }, apps) })), good = all.filter((x) => x.got.can === "yes"), got = good[0]?.got; if (!got) return []; const e = got.a.evidence.find((x) => x.about === "unattended") ?? got.a.evidence[0]; return [{ plan: p.id, name: h.name, in: APPS[got.app] ?? got.app, route: got.a.route, ...(good.length < all.length ? { when: phrase(good.map((x) => x.c)) } : {}), ...(e?.source ? { source: e.source, read: e.read } : {}) }]; });
  const lines = [
    ...(yes.length ? [`Yes, for ${job}: ${and(yes.map(can))}.`, ...spend(yes)] : []), ...dep.map(depends),
    ...(yours.length && !yes.length && !dep.length ? [dunno.length ? `None of your plans is known to allow ${job}.` : `No. None of your plans can do ${job}.`] : []),
    ...dunno.map((x) => x.say), ...no.map((x) => x.say), ...(none.length ? [`${and(none.map((x) => x.name))} ${none.length > 1 ? "don't" : "doesn't"} have it.`] : []),
    ...(instead.length ? [`What you already pay for may do this kind of job with another model${new Set(instead.map((x) => x.when)).size === 1 && instead[0]!.when ? `, ${instead[0]!.when}` : ""}: ${and(instead.map((x) => `${x.name} in ${x.in}${x.when && new Set(instead.map((y) => y.when)).size > 1 ? ` (${x.when})` : ""}`), "or")}.`] : yes.length ? [] : free.length ? [`${yours.length ? "Known to allow it, of the other plans held" : `Known to allow ${job}`}: ${and(free.map((x) => `${x.name}${x.price ? ` (${x.price})` : ""}`))}.`] : [`No ${yours.length ? "other " : ""}plan held is known to allow ${yours.length ? "it" : job}${some.length ? ` in every case. In some: ${and(some.map((x) => x.name))}` : ""}.`]),
  ];
  const open = [need.unattended === undefined && "with nobody there", need.business === undefined && "for a business"].filter((x): x is string => !!x), differs = [...yours, ...(yours.length ? [] : others)].some((x) => x.answer === "depends");
  return { answer: lines.join(" "), can: top === undefined ? (free.length ? "yes" : some.length ? "depends" : others.length ? "not_known" : "no") : top === "no_model" ? "no" : top, yours, others, ...(instead.length ? { instead } : {}), plans_known: held.length > 0,
    ...(open.length && !differs ? { assumed: `Whether it is ${and(open, "or")} wasn't said. It makes no difference to this answer.` } : {}), ...(held.length ? {} : { ask: "Which AI plans do you pay for?" }) };
}
/** Plans named by tier id, or "plan:<id>" where the size isn't known. */
export function heldPlans(r: Routes, ids: string[]): Held[] {
  const out = new Map<string, Held>(); for (const id of ids) for (const p of r.registry.plans) { const t: Tier | undefined = p.tiers.find((x) => x.id === id); if (t) out.set(p.id, { plan: p.id, name: tierName(p, t).replace(/^(?:Anthropic|OpenAI) /, ""), tiers: [...new Set([...(out.get(p.id)?.tiers ?? []), t.id])] }); else if (id === `plan:${p.id}` && !out.has(p.id)) out.set(p.id, { plan: p.id, name: nameOf(p) }); }
  return [...out.values()];
}
