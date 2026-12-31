// The questions, once, for every way in: the MCP door and the command line both use these. All read-only.
// Every answer has the same frame: `answer` (words to pass on), the facts, `trust` (how far to rely on them) and `next` (what to do now, and who can).
import { costOf, offers, priceLine, some, type Row } from "./credits.ts";
import { against, alternatives, findTier, tierName, traits, TRAITS, type Trait } from "./alternatives.ts";
import { MATERIAL, type Answer, type Need, type Plan, type Reason, type Routes, type Standing, type Tier, type ToConfirm } from "./index.ts";

import { myAi, type Seen } from "./myai.ts";
import { heldPlans, mayDo, modelSaid, short } from "./short.ts";

type Args = Record<string, unknown>;
interface Prop { type: string; description: string; items?: { type: string; enum?: string[] } }
export interface Tool { name: string; title: string; description: string; inputSchema: { type: "object"; properties: Record<string, Prop>; required?: string[]; additionalProperties: false }; run(r: Routes, a: Args): Record<string, unknown> }
/** One thing to do now. "app": the program or AI can do it alone. "person": only the person can. */
export interface Next { who: "app" | "person"; do: string; code?: string; tool?: { name: string; arguments: Args } }

const text = (description: string): Prop => ({ type: "string", description }), yes = (description: string): Prop => ({ type: "boolean", description });
const list = (description: string, only?: string[]): Prop => ({ type: "array", items: { type: "string", ...(only ? { enum: only } : {}) }, description });
const input = (properties: Record<string, Prop>, required: string[] = []): Tool["inputSchema"] => ({ type: "object", properties, ...(required.length ? { required } : {}), additionalProperties: false });
const price = (t: Pick<Tier, "price">) => t.price.amount === null ? "price not held" : `${t.price.currency} ${t.price.amount} a ${t.price.per}${t.price.note ? ` (${t.price.note})` : ""}${t.price.secondhand ? " (second-hand)" : ""}`;
const why = (r: Reason) => ({ about: r.about, why: r.why, say: r.say, ...(r.code ? { code: r.code } : {}), ...(r.source ? { source: r.source, read: r.read } : {}) });
const tiers = (a: Answer) => a.tiers.map((t) => ({ tier: t.id, price: price(t), ...(t.for_model ? { for_this_model: `${t.for_model.amount} ${t.for_model.unit} a ${t.for_model.per}` } : {}), ...(t.mine ? { owned: true, ...t.mine } : {}) }));
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const nameOf = (p: { name: string; company: string }) => p.name.includes(p.company) ? p.name : `${p.company} ${p.name}`;

/** The same words about trust in every answer. Empty lists are left out. */
const trust = (s: Standing) => ({ freshness: s.freshness, oldest_read: s.oldest_read, ...Object.fromEntries((["old", "not_known", "second_hand", "disputed"] as const).filter((k) => s[k].length).map((k) => [k, s[k]])), tried_for_real: s.tried_for_real });
const oldWords = (all: Standing[]) => { const n = all.filter((s) => s.freshness === "old").length; return n ? { warning: `Some of what this rests on needs reading again (${n} of ${all.length}): its day has passed, or the company has changed its page. Don't state it as current; check the company's page first.` } : {}; };
const none = (say: string, next: Next[] = []) => ({ found: false, answer: say, next });
const call = (name: string, args: Args, say: string): Next => ({ who: "app", do: say, tool: { name, arguments: args } });
const NOTE = "Facts, not a recommendation, and in no order of merit. Read the company's page before paying.";

const settle = (c: ToConfirm) => ({ code: c.code, ask: c.ask, who: c.who, ...(c.known === "wrong" ? { known_to_be_wrong: true } : c.known === "contradicted" ? { said_both_ways: true } : {}), ...(c.setting ? { set: `${c.setting.setting}: ${c.setting.value}`, where: c.setting.where } : {}) });
/** One line for each page, naming all it was read for. */
const cites = (a: Answer) => [...new Map(a.evidence.map((e) => [e.source + e.read, e])).values()].map((e) => ({ about: a.evidence.filter((x) => x.source === e.source && x.read === e.read).map((x) => x.about).join(", "), source: e.source, read: e.read }));
const brief = (a: Answer) => ({ route: a.route, name: a.name, status: a.status, connection: a.to_confirm.some((c) => c.kind === "connection") ? "not_confirmed" : "reported_by_you", may_spend_more: a.may_spend_more, ...(a.model_id ? { ask_for_model: a.model_id } : {}), tiers: tiers(a),
  ...(a.to_confirm.length ? { to_confirm: a.to_confirm.map(settle) } : {}), ...(a.unsure.some((u) => u.why !== "condition") ? { not_certain: a.unsure.filter((u) => u.why !== "condition").map(why) } : {}),
  ...(a.offers.length ? { offers: a.offers.map((o) => ({ say: o.text, until: o.until, source: o.source })) } : {}), ...(a.notes.length ? { notes: a.notes.map((n) => n.say) } : {}), ...(a.evidence.length ? { evidence: cites(a) } : {}), trust: trust(a.standing) });

/** Tier ids from what people really say. What isn't recognised is told, never dropped in silence. */
const owned = (r: Routes, a: Args) => {
  const said = (a.owned_tiers ?? []) as string[], hit = said.map((x) => ({ x, id: findTier(r, x)?.tier.id })), lost = hit.filter((h) => !h.id).map((h) => h.x);
  return { ids: hit.flatMap((h) => h.id ?? []), extra: lost.length ? { not_recognised: lost, not_recognised_say: "These weren't matched to a tier, so they were NOT counted. Find the name with list_plans." } : {} };
};
const OWNED = list("What the person already pays for, by id or by name: 'opencode-go-plus' or 'Claude Ultra'."), MET = list("Codes from an earlier answer that are known to be true."), NOT_MET = list("Codes known not to be true.");
const USE = { model: text("The model wanted."), application: text("'custom' for the person's own program, or a tool's name such as 'claude-code', 'opencode', 'codex' or 'grok-build'."), unattended: yes("It runs with nobody there."), business: yes("It is for a business."), no_extra_spend: yes("It must not be able to spend beyond the plan.") };
const USED = list("Of owned_tiers, those with nothing left until they start again.");
/** Plans said to have run out. One subscription has one allowance, so any size of the plan, or its plain name, means the owner's own. What can't be matched is kept, never dropped. */
const usedUp = (r: Routes, a: Args) => { const said = (a.used_up ?? []) as string[], x = heldBy(r, { owned_tiers: said }), near = said.map((s) => ({ s, tier: findTier(r, s)?.tier.id })); return { plans: x.plans.map((p) => p.plan), tiers: near.flatMap((n) => n.tier ?? []), lost: ((x.extra as { not_recognised?: string[] }).not_recognised ?? []) }; };
const codesHeld = (r: Routes) => new Set([...Object.keys(r.registry.needs), ...r.all().flatMap((x) => [`own:${x.plan.id}`, `connected:${x.route.id}`, `allowance:${x.plan.id}`, ...(x.route.spending.prevent ?? []).map((s) => s.code)])]);
const minded = (r: Routes, a: Args) => { const own = owned(r, a).ids, out = usedUp(r, a), planOf = (t: string) => findTier(r, t)!.plan.id, held = new Set(own.map(planOf)); return [...own.map((tier) => ({ tier, ...(out.plans.includes(planOf(tier)) ? { left: 0 } : {}) })), ...out.plans.filter((p) => !held.has(p)).map((p) => ({ tier: out.tiers.find((t) => planOf(t) === p) ?? r.registry.plans.find((y) => y.id === p)!.tiers[0]!.id, left: 0 }))]; };
const unclear = (r: Routes, a: Args) => { const known = codesHeld(r); return [...usedUp(r, a).lost.map((s) => ({ code: `unclear:${s}`, ask: `"${s}" was said to have run out, and isn't a plan held here. Which plan is meant? Send its name as list_plans gives it.` })), ...((a.conditions_not_met ?? []) as string[]).filter((c) => !known.has(c)).map((c) => ({ code: `unclear:${c}`, ask: `"${c}" was said not to be true, and isn't a code Routes knows. Which is meant?` }))]; };
const needOf = (r: Routes, a: Args): Need => ({ ...(a.model !== undefined ? { model: String(a.model) } : {}), ...(a.application !== undefined ? { application: String(a.application).toLowerCase() } : {}), ...(a.unattended !== undefined ? { unattended: a.unattended === true } : {}), ...(a.business !== undefined ? { business: a.business === true } : {}), ...(a.no_extra_spend !== undefined ? { noExtraSpend: a.no_extra_spend === true } : {}),
  have: (a.conditions_met ?? []) as string[], haveNot: (a.conditions_not_met ?? []) as string[], mine: minded(r, a), onlyMine: a.only_owned === true, ...(unclear(r, a).length ? { unclear: unclear(r, a) } : {}) });

/** Plans as people name them, with or without the size: "ChatGPT" is a plan even though its size wasn't said. Those found on this machine come as "plan:<id>". */
const heldBy = (r: Routes, a: Args) => {
  const x = owned(r, a), plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, ""), lost = (x.extra as { not_recognised?: string[] }).not_recognised ?? [], as = (s: string) => r.registry.plans.find((p) => s === `plan:${p.id}` || [p.id, p.name, nameOf(p)].some((n) => plain(n) === plain(s))), still = lost.filter((s) => !as(s));
  return { plans: heldPlans(r, [...x.ids, ...lost.flatMap((s) => { const p = as(s); return p ? [`plan:${p.id}`] : []; })]), extra: still.length ? { not_recognised: still, not_recognised_say: "These weren't matched to a plan held here, so they were NOT counted." } : {} };
};

/** What stands in the way, each once: first what the app can find out for itself, then what only the person knows. */
function toSettle(all: Answer[], who: "app" | "person"): ToConfirm[] {
  const seen = new Map<string, ToConfirm>();
  for (const a of all) if (a.status === "requires_configuration") for (const c of a.to_confirm) if (c.who === who && c.known !== "wrong") seen.set(c.code, c);
  return [...seen.values()];
}
/** The questions worth putting to a person in a form: only theirs to answer, and only about plans in play. */
export function personQuestions(r: Routes, a: Args): ToConfirm[] {
  const all = r.evaluate(needOf(r, a)), mine = all.filter((x) => x.tiers.some((t) => t.mine)), about = toSettle(mine.length ? mine : all, "person");
  return about.filter((c) => c.kind !== "plan").slice(0, 6);
}

function routesAnswer(r: Routes, a: Args, all: Answer[], lead: string) {
  const live = all.filter((x) => x.status !== "incompatible"), of = (s: Answer["status"]) => live.filter((x) => x.status === s), mine = live.filter((x) => x.tiers.some((t) => t.mine));
  const inPlay = mine.length ? mine : live, codes = [...toSettle(inPlay, "app").filter((c) => c.kind !== "connection" && c.kind !== "unasked"), ...toSettle(inPlay, "person")].slice(0, 6);
  const order = { ready: 0, requires_configuration: 1, uncertain: 2, incompatible: 3 }, sorted = [...live].sort((x, y) => order[x.status] - order[y.status] || Number(y.tiers.some((t) => t.mine)) - Number(x.tiers.some((t) => t.mine)) || x.route.localeCompare(y.route));
  const left = [...new Set(live.flatMap((x) => x.not_asked))], twice = [...new Set(live.flatMap((x) => x.to_confirm.filter((c) => c.known === "contradicted").map((c) => c.code)))];
  const next: Next[] = left.length ? [{ who: "app", do: `Say the whole job first. Left out: ${left.join(", ")}. Nothing can be ready until then.` }] : [];
  if (twice.length) next.push({ who: "app", do: `These were said to be both true and false, or don't agree with the job: ${twice.join(", ")}. Find out which, and send each once.` });
  next.push(...codes.map((c) => ({ who: c.who, do: c.known === "wrong" && c.setting ? `Set ${c.setting.setting} to ${c.setting.value}, in ${c.setting.where}.` : c.ask, code: c.code })));
  const vague = unclear(r, a); if (vague.length) next.unshift(...vague.map((v): Next => ({ who: "app", do: v.ask, code: v.code })));
  if (codes.length) next.push(call("check_use", { ...a, conditions_met: [...((a.conditions_met ?? []) as string[]), "<codes found true>"] }, "Ask again with what you found out. Put codes found false in conditions_not_met."));
  if (of("uncertain").length) next.push(call("get_evidence", { route: of("uncertain")[0]!.route }, "For an uncertain route: see what isn't known, then read the company's page. Nobody can settle these by saying yes."));
  if (sorted.length) next.push(call("get_connection", { route: "<the route chosen>" }, "Once a route is chosen: how to connect it. Then confirm connected:<route>."));
  const go = of("ready").length, set = of("requires_configuration").length, un = of("uncertain").length;
  const spent = !live.length && all.some((x) => x.no.some((n) => n.why === "used_up"));
  const said = unclear(r, a).length && !left.length ? `Nothing can be ready: ${unclear(r, a)[0]!.ask}` : left.length ? `The job isn't fully described, so nothing can be ready. Left out: ${left.join(", ")}.` : spent ? "Nothing is left on the plans given. Ask again without only_owned to see other ways." : [go ? `${plural(go, "route")} ready now.` : live.length ? "Nothing is ready yet." : "No route held allows this.", set ? `${set} ${set === 1 ? "is" : "are"} allowed once something is confirmed or set.` : "", un ? `${un} ${un === 1 ? "isn't" : "aren't"} certain.` : "", twice.length ? "Some things were said both ways." : ""].filter(Boolean).join(" ");
  return { answer: lead.endsWith(":") ? `${lead} ${said[0]!.toLowerCase()}${said.slice(1)}` : `${lead ? `${lead} ` : ""}${said}`, ...oldWords(live.map((x) => x.standing)), routes: sorted.map(brief),
    meaning: { ready: "The whole job was described, and everything it needs has been established.", requires_configuration: "Not ruled out. Settle to_confirm first.", uncertain: "The evidence is missing, old or disputed. Not a yes." }, ...(left.length ? { left_out: left } : {}), ...(twice.length ? { said_both_ways: twice } : {}), next, note: NOTE };
}

/** Which models two plans share. Short names, as people say them. */
function overlap(a: Plan, b: Plan) {
  const of = (p: Plan) => [...new Set(p.routes.flatMap((x) => Object.keys(x.models)))], A = of(a), B = of(b), full = (p: Plan, m: string[]) => p.models.complete !== false && m.length > 0;
  return { shared: A.filter((m) => B.includes(m)).length, ...(full(b, B) ? { only_a: A.filter((m) => !B.includes(m)).length } : {}), ...(full(a, A) ? { only_b: B.filter((m) => !A.includes(m)).length } : {}), ...(full(a, A) && full(b, B) ? {} : { say: "One of the lists isn't held in full." }) };
}

/** My AI, with what this machine has seen where there is a machine. The one answer behind the screen, the page, the library and the AI's question. */
export function mine(r: Routes, a: Args, seen: Seen = {}): Record<string, unknown> {
  const held = heldBy(r, a), ids = held.plans.flatMap((h) => h.tiers ?? [`plan:${h.plan}`]), x = myAi(r, ids, seen);
  if (!x.plans.length) return { ...x, ...held.extra, plans_held: r.registry.plans.map((p) => ({ plan: nameOf(p), tiers: p.tiers.map((t) => t.name) })), next: [{ who: "person", do: "Which AI subscriptions do you pay for now?" }, call("my_ai", { owned_tiers: ["<what they said>"] }, "Ask again with their answer.")] satisfies Next[] };
  const end = TOOLS.find((t) => t.name === "whats_ending")!.run(r, { owned_tiers: x.plans.map((p) => r.registry.plans.find((y) => y.id === p.plan)!.tiers[0]!.id) }) as { ending: { name: string }[] }, shut = new Set(x.plans.flatMap((p) => r.registry.plans.find((y) => y.id === p.plan)!.routes.filter((w) => w.tiers && held.plans.some((h) => h.plan === p.plan && h.tiers && !h.tiers.some((t) => w.tiers!.includes(t)))).map((w) => w.name)));
  return { ...x, ...held.extra, ...oldWords(x.plans.map((p) => r.standing(p.plan)!)), twice: x.twice.map((t) => ({ ...t, models: t.models.slice(0, 8) })), ending: end.ending.filter((e) => !shut.has(e.name)).slice(0, 12),
    meaning: { yes: "The company's words allow it.", once_set: "Allowed once `settle` is true. Ask the person only the 'person' ones.", not_known: "The company doesn't say, or nobody has checked. Not a yes.", ready: "Whether it could start this minute: signed in, something left, nothing to check." },
    next: [...x.settle.filter((s) => s.who === "person").slice(0, 4).map((s): Next => ({ who: "person", do: s.where ? `${s.say} (${s.where})` : s.say, ...(s.code ? { code: s.code } : {}) })), call("can_i_use", { model: "<the model>" }, "If they name a model.")], note: "Worked out for the person's own use. Work is a question of its own, in `can`. Facts, not advice on what to keep or drop." };
}

export const TOOLS: readonly Tool[] = [
  { name: "can_i_use", title: "Answer now", description: "Use FIRST for any question like 'which of my plans can run this model', 'can I use X for this' or 'can this run overnight'. Call it at once with only what the person said, and ask them nothing beforehand: whatever is left out is worked through, and the answer says if it matters. It finds the plans signed in to on this machine by itself. Gives a short answer to pass on.",
    inputSchema: input({ model: text("The model, as the person said it."), application: text("The program, only if they said one: 'opencode', 'claude-code', 'codex', 'grok-build', or 'custom' for their own."), unattended: yes("true for overnight, scheduled or nobody there; false if a person is there. Leave out if not said."), business: yes("true for work, false for personal. Leave out if not said."), no_extra_spend: yes("true only if they said it must never cost extra."), owned_tiers: list("Plans the person named, in their words. Leave out if they named none: don't ask.") }, ["model"]),
    run(r, a) {
      const said = String(a.model), hits = modelSaid(r, said), model = hits[0]; if (hits.length > 1) return none(`That could be: ${hits.slice(0, 8).map((m) => hits.filter((h) => h.endsWith(`/${m.split("/").pop()}`)).length > 1 ? m : m.split("/").pop()).join(", ")}${hits.length > 8 ? `, and ${hits.length - 8} more` : ""}.`, [call("can_i_use", { ...a, model: "<one of those>" }, "Ask again with the one they mean. If their words make it plain, don't ask them.")]);
      if (!model) return none("That model isn't known.", [call("find_models", { search: said.split(/[-/ ]/)[0]! }, "Look for the name, then ask again.")]);
      const held = heldBy(r, a), need = needOf(r, { ...a, owned_tiers: [] }), x = short(r, { ...need, model }, held.plans), known = x.others.filter((o) => o.answer === "yes" || mayDo(o)), rest = x.others.filter((o) => !known.includes(o)), pick = [...x.yours, ...known].find((o) => o.route && o.answer !== "not_known");
      const { model: _m, owned_tiers: _o, ...job } = a;
      const odd = (held.extra as { not_recognised?: string[] }).not_recognised ?? [];
      const paid = x.can !== "yes" && !x.instead && a.no_extra_spend !== true ? priceLine(offers(r.credits, model)) : undefined;
      return { answer: `${x.answer}${paid ? ` Without a plan it can be paid by use. ${paid}.` : ""}${odd.length ? ` Not held here, so not counted: ${odd.join(", ")}.` : ""}`, can: x.can, ...(x.instead ? { instead: x.instead } : {}), your_plans: x.yours.filter((o) => o.answer !== "no_model"), ...(x.yours.some((o) => o.answer === "no_model") ? { your_plans_without_it: x.yours.filter((o) => o.answer === "no_model").map((o) => o.name) } : {}), ...(x.assumed ? { left_out: x.assumed } : {}), ...held.extra, others_that_can: known, ...(rest.length ? { others_no_help: `${plural(rest.length, "other plan")} held with this model: none known to allow it. Only if they ask: find_routes.` } : {}), ...oldWords(r.registry.plans.filter((p) => [...x.yours, ...known].some((o) => o.plan === p.id)).map((p) => r.standing(p.id)!)),
        next: [{ who: "app", do: "Pass on `answer` now, in two to four short sentences: which of their plans can, or that none is known to; then what could, first what they already pay for (`instead`). Link the page behind each. No table, no list of plans that don't have the model, no form, no questions first." }, ...(x.ask ? [{ who: "person" as const, do: `Only if it helps them, and after the answer: ${x.ask}` }] : []), ...(pick ? [call("check_use", { ...job, model, application: a.application ?? "<the program>", unattended: a.unattended ?? "<true or false>", business: a.business ?? "<true or false>", no_extra_spend: true }, `Not now. Only before something is really run on ${pick.name}.`)] : [])], note: NOTE };
    } },
  { name: "my_ai", title: "What you have, and what you can do", description: "Everything about the AI plans a person pays for, in one answer: what they have and what it costs, and for each use (a coding agent, one left running alone, their own program, work, never paying extra, sharing, training) which plan allows it. Also the models they pay for twice, what has changed, and what is ending. Use for 'what can I do with my subscriptions', 'am I paying twice' or 'can I run an agent overnight', when no model is named. On the person's own machine it finds the plans by itself. Four things are kept apart: allowed by the company, signed in, what is left, and ready now.",
    inputSchema: input({ owned_tiers: list("Plans the person named, in their words. Leave out if they named none.") }), run: (r, a) => mine(r, a) },
  { name: "who_can_work", title: "Who can take work now", description: "Which AI program on this machine can take work this minute: yes, likely, check, unknown or no for each, with why, and which to pick by the owner's rules or results. Use before handing work to another agent, starting one, or at a limit. It puts together what the company allows, the sign-in, the company's own word on whether it may be used now, and what is left. It starts nothing and uses up none of a plan. Check means something in `settle` has to be checked first. Unknown is never a yes.",
    inputSchema: input({ unattended: yes("Nobody will be there. Left out: somebody is."), business: yes("It is for a business. Left out: what the owner's rules say, or else their own use."), may_spend_more: yes("It may cost more than the plan. Left out: it may not."), program: text("Only this one, such as 'codex'.") }),
    run: () => ({ answer: "Which AI can take work now can only be told on the person's own machine, where Routes runs. For what their plans allow, ask my_ai.", next: [call("my_ai", { owned_tiers: ["<the plans they pay for>"] }, "What their plans allow, without the machine.")] }) },
  { name: "check_use", title: "Check a job before it runs", description: "The full check, for the moment before something is really set up or run on a plan. For a question, use can_i_use instead: it needs no details. Give all five parts of the job: model, application, unattended, business, no_extra_spend. With any left out, nothing is ever ready. Only status 'ready' means go. At a limit, ask again with used_up. Never tell the person 'yes' for the others.",
    inputSchema: input({ ...USE, owned_tiers: OWNED, used_up: USED, only_owned: yes("Only routes on what they pay for."), conditions_met: MET, conditions_not_met: NOT_MET, ask_person: yes("Put the questions only the person can answer to them in a short form, if this program can show one. Leave out when nobody is there, or when you already know the answers.") }),
    run(r, a) {
      if (a.model !== undefined && !r.model(String(a.model))) return none("That model isn't known.", [call("find_models", { search: String(a.model).split(/[-/ ]/)[0]! }, "Look for the name.")]);
      const known = codesHeld(r), vague = unclear(r, a), odd = [...((a.conditions_met ?? []) as string[]), ...((a.conditions_not_met ?? []) as string[])].filter((c) => !known.has(c));
      const mine = owned(r, a), { ask_person: _a, ...rest } = a, all = r.evaluate(needOf(r, a)), out = all.filter((x) => x.status === "incompatible");
      if (a.only_owned === true && !mine.ids.length) return { ...none("only_owned was asked for, but no owned tier was recognised."), ...mine.extra };
      return { ...routesAnswer(r, rest, all, a.model !== undefined ? `For ${r.model(String(a.model))!.split("/").pop()}:` : ""), ...mine.extra, ...(vague.length ? { not_understood: vague.map((v) => v.ask), not_understood_say: "This was said against a use, so nothing is ready until it is settled." } : {}), ...(odd.length ? { unknown_codes: odd, unknown_codes_say: "These codes mean nothing to Routes and were ignored." } : {}), ruled_out: out.filter((x) => !x.no.some((n) => n.about === "model")).map((x) => ({ route: x.route, name: x.name, ...(x.tiers.some((t) => t.mine) ? { owned: true } : {}), because: x.no.map(why) })) };
    } },
  { name: "whats_left", title: "What is left", description: "How much is left of the plans on this machine, and when a plan that ran out opens again. Use at a limit, before long work, or when asked 'how much have I left'. It reads what Codex says of itself and what earlier jobs here met. It sees no key.",
    inputSchema: input({ owned_tiers: list("Only to say where to look for these plans. Leave out to read this machine.") }),
    run(r, a) {
      const held = heldBy(r, a), rows = held.plans.map(({ plan, name }) => { const p = r.registry.plans.find((x) => x.id === plan)!, u = p.routes.find((x) => x.usage?.text)?.usage, at = p.routes.find((x) => x.connect.usage_url)?.connect.usage_url; return { plan, name, starts_again: p.resets?.text ?? "not held", where_to_look: u?.text ?? "The company's pages don't say.", ...(at ? { address: at } : {}), ...(u?.source ? { source: u.source, read: u.read } : {}) }; });
      return { answer: rows.length ? rows.map((x) => `${x.name}: ${x.where_to_look}`).join(" ") : "What is left can only be read on the person's own machine, where Routes runs.", ...held.extra, ...oldWords(held.plans.map((h) => r.standing(h.plan)!)), ...(rows.length ? { plans: rows } : {}), next: [call("can_i_use", { model: "<the model>" }, "If one is out: see which other plan of theirs can carry on.")] };
    } },
  { name: "pay_by_use", title: "What it costs by use", description: "Who sells a model by use, with credits or a key and no subscription, and the price for a million tokens in and out. Use when no plan fits, when plans have run out and spending is allowed, or when asked what a model costs without a subscription. Second-hand prices from models.dev, with the day. Routes hasn't checked the sellers.",
    inputSchema: input({ model: text("The model."), seller: text("Only this seller, by its short name, such as 'openrouter'."), tokens_in: { type: "number", description: "To reckon a cost: tokens sent." }, tokens_out: { type: "number", description: "To reckon a cost: tokens given back." } }, ["model"]),
    run(r, a) {
      const hits = modelSaid(r, String(a.model)), model = hits[0]; if (!model || hits.length > 1) return none(model ? `That could be: ${hits.slice(0, 8).join(", ")}.` : "That model isn't known.", [call("find_models", { search: String(a.model).split(/[-/ ]/)[0]! }, "Look for the name.")]);
      const c = r.credits; if (!c) return none("No prices by use are held here."); const all = offers(c, model), l = a.seller === undefined ? all : all.filter((o) => o.seller === String(a.seller).toLowerCase()), n = { input: Number(a.tokens_in ?? 0), output: Number(a.tokens_out ?? 0) }, sum = n.input > 0 || n.output > 0, name = model.split("/").pop(); if (!l.length) return none(all.length ? `That seller isn't known to have ${name}.` : `Nobody is known to sell ${name} by use.`);
      return { answer: `${name} is sold by use by ${plural(all.length, "seller")}. ${priceLine(l)}.`, model, sellers: some(c, l, 24).map((o) => ({ seller: o.seller, name: o.name, ...(o.maker ? { is_the_maker: true } : {}), ask_for: o.ask_for, usd_a_million_in: o.input, usd_a_million_out: o.output, ...(o.cached !== undefined ? { usd_a_million_cached: o.cached } : {}), ...(sum ? { usd_for_that_much: Math.round(costOf([o.ask_for, o.input, o.output, ...(o.cached !== undefined ? [o.cached] : [])] as Row, n) * 1e4) / 1e4 } : {}), page: o.page })), ...(l.length > 24 ? { and_more: l.length - 24, shown: "The maker, and those who sell the most of the models held here. Name any other in `seller`." } : {}), trust: { second_hand: true, source: c.source, read: c.read }, ...(r.today() - Date.parse(c.read) > 14 * 864e5 ? { warning: `These prices were last read ${c.read}. Look at the seller's own page.` } : {}),
        next: [{ who: "person", do: "Before paying: read the seller's own page, and set a limit on the key there. Spending needs their yes." }, { who: "app", do: `Only with that yes: routes do "<the task>" --models ${name} --for me --credits ${l[0]!.seller}:<most US dollars a month>. Their plans are used first.` }], note: "By name, the maker first. Facts, not a recommendation. Routes hasn't checked these sellers." };
    } },
  { name: "find_alternatives", title: "What else is like this?", description: "What else is like a plan, or can stand in for a route or a model that has run out, gone or got dearer. Compares by stated traits: what is the same, different, gained, lost and not known. Use for 'what other subscriptions are like X'. It gives no winner.",
    inputSchema: input({ to: text("A tier or plan ('OpenCode Go Plus'), a route id, or a model."), keep: list(`Traits it must keep. ${Object.entries(TRAITS).map(([k, v]) => `${k}: ${v}`).join(". ")}.`, Object.keys(TRAITS)), most_usd_a_month: { type: "number", description: "The most it may cost, before tax, in US dollars." }, owned_tiers: OWNED, ...USE, conditions_met: MET, conditions_not_met: NOT_MET }, ["to"]),
    run(r, a) {
      const to = String(a.to), { to: _t, keep: _k, most_usd_a_month: most, ...use } = a, need = needOf(r, use), route = r.route(to), model = r.model(to);
      if (route || (model && !findTier(r, to))) {
        const all = r.evaluate(model ? { ...need, model } : need).filter((x) => x.route !== to), args = model ? { ...use, model } : use;
        return { ...routesAnswer(r, args, all, model ? `Ways to reach ${model}.` : `Other ways than ${to}${need.model ? ` to reach ${need.model}` : ""}.`), ...owned(r, a).extra, ...(model ? { on_other_models: "Routes doesn't judge which models are alike. It holds no evidence on how well any model performs." } : need.model ? {} : { on_model: "No model was given, so these may not carry the one in use." }) };
      }
      const plans = r.registry.plans.filter((p) => [p.id, p.name, p.company, nameOf(p)].some((n) => n.toLowerCase() === to.toLowerCase())), tier = findTier(r, to)?.tier ?? plans[0]?.tiers[0];
      if (!tier) return none("That isn't a tier, plan, route or model held here.", [call("list_plans", {}, "See the names.")]);
      const x = alternatives(r, { reference: tier.id, keep: (a.keep ?? []) as Trait[], ...(most !== undefined ? { mostUsd: Number(most) } : {}), need, owned: owned(r, a).ids })!, by = new Map<string, typeof x.alternatives>();
      for (const y of x.alternatives) by.set(y.plan, [...(by.get(y.plan) ?? []), y]);
      const rows = [...by.values()].map((g) => { const f = g[0]!, p = r.registry.plans.find((q) => q.id === f.plan)!; return { plan: f.plan, name: nameOf(p), ...(f.plan === x.reference.plan ? { same_plan: true } : {}),
        tiers: g.map((y) => ({ tier: y.tier, name: y.name, price: price(y), ...(y.price_difference !== undefined ? { price_difference: y.price_difference } : {}), ...(y.owned ? { owned: true } : {}), ...(y.allowance ? { allowance_against_reference: y.allowance } : { allowance_say: "Allowances by model aren't held for both, so which gives more can't be said." }), ...(y.amounts.some((m) => m.here) ? { allowance_by_shared_model: y.amounts.filter((m) => m.here).slice(0, 4).map((m) => ({ model: m.model, reference: m.reference?.amount, here: m.here?.amount, unit: (m.here ?? m.reference)!.unit })) } : {}) })),
        same: f.same, differs: Object.fromEntries(f.differs.map((k) => [k, { here: f.traits[k], reference: x.reference.traits[k] }])), ...(f.not_known.length ? { not_known: f.not_known } : {}), ...(f.kept_but_unknown.length ? { asked_to_keep_but_not_certain: f.kept_but_unknown } : {}),
        models: { shared: f.models.shared.length, ...(f.models.complete ? { lost: f.models.lost.length } : { say: f.models.say }), gained: f.models.gained_count, gained_such_as: f.models.gained.slice(0, 5) }, routes: f.routes, trust: trust(f.standing) }; });
      return { answer: `${plural(rows.length, "plan")} compared with ${x.reference.name} (${price(x.reference)}).${tier.name && !findTier(r, to) ? " No tier was named, so its first was used." : ""}`, ...oldWords([r.standing(x.reference.plan)!, ...x.alternatives.map((y) => y.standing)]), ...owned(r, a).extra, reference: { tier: x.reference.tier, traits: x.reference.traits, models: x.reference.models }, traits_mean: TRAITS, alternatives: rows, ruled_out: x.ruled_out.map((o) => ({ tier: o.tier, because: o.because })), order: x.order, performance: x.performance,
        next: [...(a.application === undefined ? [{ who: "app" as const, do: "Say what it would be used for (application, unattended, business), so what isn't allowed is ruled out." }] : []), ...(a.keep === undefined ? [{ who: "person" as const, do: `What do you like about ${x.reference.name}? Use it to choose what to keep.` }] : []), call("compare_tiers", { a: x.reference.tier, b: "<a tier above>" }, "To set two side by side, with what each allows of each model.")], note: NOTE };
    } },
  { name: "find_routes", title: "Find routes to a model", description: "Every held way to reach one model: which plan, which kind of key or sign-in, tiers, prices and what each allows of that model. It doesn't weigh a use: follow with check_use.",
    inputSchema: input({ model: text("A model name such as 'glm-5.4' or 'zhipuai/glm-5.4'.") }, ["model"]),
    run(r, a) {
      const x = r.to(String(a.model)); if (!x.model) return none("That model isn't known, or two makers use the name.", [call("find_models", { search: String(a.model) }, "Look for the name.")]);
      const rows = x.routes.map((q) => ({ route: q.route, name: q.name, ...(q.model_id ? { ask_for_model: q.model_id } : {}), tiers: tiers(q), may_spend_more: q.may_spend_more, ...(q.unsure.length ? { not_certain: q.unsure.map(why) } : {}), ...(q.offers.length ? { offers: q.offers.map((o) => ({ say: o.text, until: o.until })) } : {}), ...(q.evidence.length ? { evidence: cites(q) } : {}), trust: trust(q.standing) }));
      return { answer: `${plural(rows.length, "held route")} to ${x.model}. Whether a use is allowed wasn't asked.`, ...oldWords(x.routes.map((q) => q.standing)), model: x.model, routes: rows, might_also: x.might, coverage: x.coverage.say, next: [call("check_use", { model: x.model, application: "<tool, or custom>", unattended: false, business: false }, "Check the real use before recommending any of these.")], note: NOTE };
    } },
  { name: "find_models", title: "Find models", description: "Model names Routes knows, by part of a name or by maker, and which of the held plans carry each. For context size, abilities and token prices, use models.dev.",
    inputSchema: input({ search: text("Part of a name or maker, such as 'glm' or 'moonshotai'.") }, ["search"]),
    run(r, a) {
      const q = String(a.search).toLowerCase(), hit = Object.keys(r.registry.carriers).filter((m) => m.toLowerCase().includes(q)), u = r.registry.upstream, old = r.today() - Date.parse(u.read) > r.registry.review_days.models! * 864e5;
      return { answer: hit.length ? `${plural(hit.length, "model")} matched.${hit.length > 40 ? " Only the first 40 are shown." : ""}` : "No model by that name is known. It may be newer than this registry.", ...(old ? { warning: `The list of models was last read ${u.read}.` } : {}), models: hit.slice(0, 40).map((m) => ({ model: m, plans: [...new Set(r.all().filter((x) => Object.hasOwn(x.route.models, m)).map((x) => x.plan.id))] })), trust: { freshness: old ? "old" : "current", oldest_read: u.read, source: u.source }, next: hit[0] ? [call("find_routes", { model: hit[0] }, "See the ways to reach one.")] : [] };
    } },
  { name: "list_plans", title: "List plans and prices", description: "Plans with their tiers, prices, allowances and what they give, optionally only up to a monthly price or carrying a model.",
    inputSchema: input({ most_usd_a_month: { type: "number", description: "Only tiers at or under this price, before tax, in US dollars." }, model: text("Only plans that carry this model.") }),
    run(r, a) {
      const model = a.model === undefined ? undefined : r.model(String(a.model)), most = a.most_usd_a_month as number | undefined;
      if (a.model !== undefined && !model) return none("That model isn't known.", [call("find_models", { search: String(a.model) }, "Look for the name.")]);
      const plans = r.registry.plans.filter((p) => !model || p.routes.some((x) => Object.hasOwn(x.models, model))).map((p) => ({ plan: p.id, name: nameOf(p), allowance: p.allowance.text ?? "Not held.", source: p.allowance.source ?? p.price.source, tiers: p.tiers.filter((t) => most === undefined || (t.price.amount !== null && t.price.currency === "USD" && t.price.per === "month" && t.price.amount <= most)).map((t) => ({ tier: t.id, name: t.name, price: price(t), ...(t.allowance?.note ? { gives: t.allowance.note } : {}) })), trust: trust(r.standing(p.id)!) })).filter((p) => p.tiers.length);
      return { answer: `${plural(plans.length, "plan")}, in order of name. Not a full list of the market.`, ...oldWords(plans.map((p) => r.standing(p.plan)!)), plans, next: [call("check_use", { application: "<tool, or custom>", unattended: false, business: false }, "Check a use before recommending a plan.")], note: NOTE };
    } },
  { name: "compare_tiers", title: "Compare two tiers", description: "What really differs between two price tiers, model by model.",
    inputSchema: input({ a: text("First tier, by id or name, such as 'opencode-go'."), b: text("Second tier, such as 'OpenCode Go Plus'.") }, ["a", "b"]),
    run(r, x) {
      const A = findTier(r, String(x.a)), B = findTier(r, String(x.b)), c = A && B && r.compare(A.tier.id, B.tier.id); if (!c) return none("One of those tiers isn't held.", [call("list_plans", {}, "See the names.")]);
      const st = [r.standing(A.plan.id)!, r.standing(B.plan.id)!];
      return { answer: `${c.b.name} against ${c.a.name}: ${c.price_times ? `${Math.round(c.price_times * 100) / 100} times the price` : "the prices can't be set against each other"}.${c.say ? ` ${c.say}` : ""}`, ...oldWords(st), a: { tier: c.a.id, price: price(c.a), gives: c.a.allowance }, b: { tier: c.b.id, price: price(c.b), gives: c.b.allowance }, price_times: c.price_times, allowance_b_against_a: against(A.tier, B.tier), traits: { a: traits(A.plan), b: traits(B.plan) }, models: overlap(A.plan, B.plan), by_model: c.models.map((m) => ({ model: m.model, a: m.a?.amount, b: m.b?.amount, unit: (m.a ?? m.b)!.unit, times: m.times })), evidence: c.sources.map((s) => ({ source: s.source, read: s.read })), trust: { a: trust(st[0]!), b: trust(st[1]!) }, next: A.plan.id === B.plan.id ? [] : [call("find_alternatives", { to: c.a.id }, "For how the plans differ beyond amounts.")] };
    } },
  { name: "get_connection", title: "How to connect a route", description: "Addresses, sign-in, headers, settings and steps for one route, each step marked person or agent. The person always pays, accepts terms and makes the key. Never ask to see a key.",
    inputSchema: input({ route: text("A route id, such as 'vercel-token-pass/restricted-key'.") }, ["route"]),
    run(r, a) {
      const id = String(a.route), c = r.connection(id); if (!c) return none("That route isn't held.", [call("list_plans", {}, "See the plans.")]);
      const s = r.standing(r.route(id)!.plan.id, id)!;
      return { answer: `How to connect ${r.route(id)!.route.name}.${s.tried_for_real ? "" : " Taken from the company's pages; not yet tried for real by Routes."}`, ...oldWords([s]), ...c, warning_on_keys: "Send a key only to the hosts listed, and only after the person has agreed to them.", trust: trust(s), next: [...c.settings.map((x): Next => ({ who: x.by === "person" ? "person" : "app", do: `Set ${x.setting} to ${x.value}, in ${x.where}. ${x.ask}`, code: x.code })), { who: "person", do: `Agree to a key being sent to ${c.hosts_needing_approval.join(", ") || "no new host"}.` }, { who: "app", do: "Send one small test. If it answers, this is true:", code: `connected:${id}` }] satisfies Next[] };
    } },
  { name: "get_changes", title: "What has changed", description: "New, changed and dropped plans, prices, limits, rules and models since a day, and what is about to end. Routes keeps about 90 days.",
    inputSchema: input({ since: text("A day, as YYYY-MM-DD."), owned_tiers: list("Only changes to these, by id or name.") }, ["since"]),
    run(r, a) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(a.since))) return none("Give the day as YYYY-MM-DD.");
      const mine = owned(r, a), only = new Set(mine.ids.map((i) => findTier(r, i)!.plan.id)), wanted = (id: string) => !only.size || only.has(id.split("/")[0]!);
      const c = r.since(String(a.since)).filter((x) => wanted(x.id)), ends = r.registry.plans.filter((p) => wanted(p.id)).flatMap((p) => [...(p.offers ?? []).map((o) => ({ what: `${p.id}: ${o.text}`, until: o.until, source: o.source })), ...p.routes.filter((x) => x.until).map((x) => ({ what: x.id, until: x.until!, source: x.connect.fact.source }))]).filter((e) => e.until.slice(0, 10) >= new Date(r.today()).toISOString().slice(0, 10)).sort((x, y) => x.until.localeCompare(y.until));
      const big = c.filter((x) => MATERIAL.has(x.kind)), first = [...big, ...c.filter((x) => !MATERIAL.has(x.kind))], old = r.today() - Date.parse(r.registry.built) > 14 * 864e5;
      return { answer: `${plural(c.length, "change")} since ${String(a.since)}, ${big.length} of them to rules, prices, spending or how to connect.`, ...(old ? { warning: `This registry was built ${r.registry.built}. Nothing after that is known.` } : {}), ...mine.extra, count: c.length, changes: first.slice(0, 100).map(({ day, id, kind, path, before, after }) => ({ day, id, kind, material: MATERIAL.has(kind), path, before, after })), ending_soon: ends, trust: { freshness: old ? "old" : "current", registry_built: r.registry.built }, next: big[0] ? [call("check_use", { application: "<tool, or custom>", only_owned: true, owned_tiers: ["<what they pay for>"] }, "Check any use that relied on a changed plan again.")] : [] };
    } },
  { name: "whats_ending", title: "What is ending, and when?", description: "The days models, offers and trials stop, soonest first, each with who says so. Use before building on a model, and now and then for the plans the person pays for. A model can leave a plan long before its maker stops it, so the two are told apart.",
    inputSchema: input({ owned_tiers: OWNED, model: text("One model, to ask only about it."), within_days: { type: "number", description: "How far ahead to look. Default 180." } }),
    run(r, a) {
      const mine = owned(r, a), days = a.within_days === undefined ? 180 : Number(a.within_days), model = a.model === undefined ? undefined : r.model(String(a.model)), now = r.today(), left = (d: string) => Math.ceil((Date.parse(d.length === 10 ? `${d}T23:59:59.999Z` : d) - now) / 864e5) - 1;
      if (a.model !== undefined && !model) return none("That model isn't known.", [call("find_models", { search: String(a.model) }, "Look for the name.")]);
      const plans = mine.ids.length ? r.registry.plans.filter((p) => p.tiers.some((t) => mine.ids.includes(t.id))) : r.registry.plans, carries = (p: Plan, m: string) => p.routes.some((x) => Object.hasOwn(x.models, m)), short = (m: string) => m.split("/").pop()!, where = (at: string) => at === "maker" ? "its maker" : nameOf(r.registry.plans.find((p) => p.id === at)!);
      const all = r.endings(model ? { model } : {}).filter((e) => (e.at === "maker" ? model || plans.some((p) => carries(p, e.model)) : plans.some((p) => p.id === e.at))).map((e) => ({ what: "model", name: e.model, on: e.on, days_left: e.days_left, is: e.is, stops_at: where(e.at), ...(e.at === "maker" ? { carried_by: plans.filter((p) => carries(p, e.model)).map(nameOf) } : {}), ...(e.instead ? { company_suggests: e.instead } : {}), ...(e.but ? { but: e.but } : {}), source: e.source, read: e.read }));
      const other = model ? [] : plans.flatMap((p) => [...(p.offers ?? []).map((o) => ({ what: "offer", name: o.text, on: o.until.slice(0, 10), days_left: left(o.until), is: "set", stops_at: nameOf(p), source: o.source, read: o.read })), ...p.routes.filter((x) => x.until).map((x) => ({ what: x.status ?? "route", name: x.name, on: x.until!.slice(0, 10), days_left: left(x.until!), is: "set", stops_at: nameOf(p), ...(x.connect.fact.source ? { source: x.connect.fact.source, read: x.connect.fact.read } : {}) }))]);
      const sure = [...all, ...other].filter((e) => e.is === "set").sort((x, y) => x.on.localeCompare(y.on) || x.name.localeCompare(y.name)), ahead = sure.filter((e) => e.days_left >= 0 && e.days_left <= days), gone = sure.filter((e) => e.days_left < 0 && e.days_left >= -90), open = all.filter((e) => e.is === "not_before");
      const first = ahead[0], leaving = plans.flatMap((p) => [...new Set(p.routes.flatMap((x) => x.leaving ?? []))].filter((m) => !model || m === model).map((m) => ({ model: m, plan: nameOf(p) })));
      return { answer: `${ahead.length ? `${plural(ahead.length, "thing")} ${ahead.length === 1 ? "ends" : "end"} in the next ${days} days. First: ${first!.what === "model" ? short(first!.name) : first!.what === "offer" ? `an offer on ${first!.stops_at}` : first!.name}, on ${first!.on}${first!.what === "model" ? `, at ${first!.stops_at}` : ""}.` : `Nothing held has an end date in the next ${days} days.`}${model && !all.length && !leaving.length ? " No end date is held for this model. That isn't a promise that it stays." : ""}`,
        ...(now - Math.max(0, ...(r.registry.endings ?? []).map((e) => Date.parse(e.read))) > 30 * 864e5 ? { warning: "The tables of end dates were last read over 30 days ago. A newer date may have been given: check the company's page." } : {}), ...mine.extra, ending: ahead, ended_lately: gone, no_sooner_than: open.map((e) => ({ model: e.name, on: e.on, stops_at: e.stops_at, ...(e.days_left < 0 ? { say: "That day has passed, and no end has been announced." } : {}), source: e.source, read: e.read })), ...(leaving.length ? { leaving_with_no_day: leaving, leaving_say: `${r.registry.upstream.source} marks these as leaving, or gone from, the plan.` } : {}),
        next: [...(first?.what === "model" ? [call("find_alternatives", { to: first.name, ...(mine.ids.length ? { owned_tiers: mine.ids } : {}) }, "See the other ways to reach the first of these while it lasts.")] : []), ...(mine.ids.length ? [] : [{ who: "person" as const, do: "Which AI subscriptions do you pay for? Then only what touches them is told." }])], note: "End dates are held for the makers and plans whose pages give them as a table: Anthropic, OpenAI, Google and GitHub Copilot so far. No date here doesn't mean a model stays." };
    } },
  { name: "get_evidence", title: "Sources and gaps for a route", description: "Where each fact about a route came from and the day it was read, and everything about it that is unknown, old, second-hand or disputed.",
    inputSchema: input({ route: text("A route id.") }, ["route"]),
    run(r, a) {
      const x = r.route(String(a.route)); if (!x) return none("That route isn't held.", [call("list_plans", {}, "See the plans.")]);
      const { plan: p, route: t } = x, f = { price: p.price, allowance: p.allowance, resets: p.resets, models: p.models, data: p.data, ...p.rules, ...t.rules, tools: t.tools, connect: t.connect.fact, at_the_limit: t.spending.fact, usage: t.usage }, gaps = r.unknowns(t.id), s = r.standing(p.id, t.id)!;
      const pages = [...new Set([p.price.source, p.rules.own_software?.source, t.connect.fact.source].filter((u): u is string => !!u?.startsWith("https:")))];
      return { answer: `${plural(gaps.length, "gap")} in what is held on ${t.name}.${s.tried_for_real ? "" : " Nobody has yet tried it for real."}`, ...oldWords([s]), route: t.id, facts: Object.entries(f).filter(([, v]) => v?.source).map(([about, v]) => ({ about, is: v!.is, say: v!.text, source: v!.source, read: v!.read })), gaps: gaps.map(why), trust: trust(s), next: gaps.length && pages.length ? [{ who: "app", do: `Read the company's own page and tell the person what it says: ${pages.join(" ")}` }] satisfies Next[] : [] };
    } },
];

/** Checks the arguments, then runs. Never throws for what a caller sent. */
export function runTool(r: Routes, name: string, args: unknown): { known: boolean; error: boolean; result: Record<string, unknown> } {
  if (name === "start_here") name = "my_ai"; // its name until 0.11
  const t = TOOLS.find((x) => x.name === name);
  if (!t) return { known: false, error: true, result: none(`There is no tool called that. There are: ${TOOLS.map((x) => x.name).join(", ")}.`) };
  const a = args ?? {}, bad = (say: string) => ({ known: true, error: true, result: none(say) });
  if (typeof a !== "object" || Array.isArray(a)) return bad("Arguments must be named.");
  for (const k of t.inputSchema.required ?? []) if (!Object.hasOwn(a, k)) return bad(`"${k}" is needed.`);
  for (const [k, v] of Object.entries(a)) {
    const p = Object.hasOwn(t.inputSchema.properties, k) ? t.inputSchema.properties[k] : undefined;
    if (!p) return bad(`"${k.slice(0, 40)}" isn't one of its arguments: ${Object.keys(t.inputSchema.properties).join(", ")}.`);
    if (p.type === "array" ? !Array.isArray(v) || v.length > 50 || v.some((x) => typeof x !== "string") : typeof v !== p.type || Number.isNaN(v)) return bad(`"${k}" must be ${p.type === "array" ? "a list of words" : `a ${p.type}`}.`);
    if (p.items?.enum) { const x = (v as string[]).find((y) => !p.items!.enum!.includes(y)); if (x !== undefined) return bad(`"${k}" can only hold: ${p.items.enum.join(", ")}.`); }
    if (typeof v === "string" && v.length > 200) return bad(`"${k}" is too long.`);
  }
  return { known: true, error: false, result: { ...t.run(r, a as Args) } };
}
