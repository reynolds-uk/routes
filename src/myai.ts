// My AI: everything held on the plans one person pays for, worked out into what they can do with them.
// The same answer for a screen, a page, a program and an AI. No network, no files, no Node: it runs in a browser too.
// Four things are kept apart, always: what the company's words allow, whether a sign-in was seen, what is left, and whether it is ready now.
import type { Found } from "./found.ts";
import type { Advice, Known } from "./advice.ts";
import { WHAT_CHANGED } from "./labels.ts";
import { and, APPS, best, first, gaps, heldPlans, steps, type Case } from "./short.ts";
import type { Fact, Need, Plan, Route, Routes, ToConfirm } from "./index.ts";

export { BY_USE } from "./labels.ts";
/** An account paid by use, such as the Anthropic API. Routes holds no key and hasn't read its terms. */
export interface Account { id: string; name: string; key_here?: boolean; jobs_may_spend?: number; jobs_spent?: number; page?: string }
/** What this machine has seen. In a web page there is none of it, and the answer says so. */
export interface Seen { /** Its history of use, for the advice. */ known?: Known; met?: string[]; accounts?: Account[]; found?: Found[]; left?: { plan: string; left?: number; window?: string; resets?: string; out_until?: string; why?: string; as_of?: string; how?: string; may?: boolean }[]; /** By plan: whether the account can go on past it for money, as its own program said just now. */ goes_on?: Record<string, boolean>; seen?: Record<string, { answered: number }> }
export interface Settle { say: string; code?: string; who: "app" | "person"; where?: string }
/** Claude Code takes the size of the plan down when somebody signs in, and makers of other tools report that it stays as it was after a change of plan (https://github.com/get-bb/bb/issues/7644). So it is used, said to be from then, and gives way to the owner's word. */
export const fromSignIn = (f: Found): boolean => f.by === "Claude Code" && !f.tier.startsWith("plan:");
export type Says = "yes" | "once_set" | "not_known" | "no";
export interface Way { plan: string; name: string; /** The programs it may be used in. */ in?: string; route?: string; answer: Says; say?: string; settle?: Settle[]; /** Whether it could start this minute, and what that still wants. yes: the company itself says so now. likely: only a meter with something left on it does. */ ready?: { is: "yes" | "likely" | "not_yet" | "no"; missing: string[] }; source?: string; read?: string }
export interface Can { id: "agent" | "overnight" | "own_program" | "no_extra" | "work" | "private" | "share"; ask: string; answer: Says; say: string; ways: Way[] }
export interface MyPlan { plan: string; name: string; size_known: boolean; price?: { amount: number; per: string; at_least?: true }; counted: "you_said" | "signed_in" | "named"; signed_in: { is: "yes" | "not_seen"; by?: string }; left: { is: "reported" | "out" | "not_reported"; left?: number; window?: string; resets?: string; until?: string; as_of?: string; look?: string }; programs: string[]; models: number; list_complete: boolean; freshness: "current" | "old" }
export interface MyAi {
  answer: string; plans: MyPlan[];
  cost: { currency: "USD"; month: number; at_least: boolean; not_counted: string[]; say: string };
  /** Accounts paid by use. They are kept apart from the plans, because each use costs. */ by_use: (Account & { say: string[]; careful?: { say: string; source: string; read: string } })[];
  can: Can[]; models: { count: number; makers: string[] };
  twice: { plans: [string, string]; names: [string, string]; shared: number; of: [number, number]; models: string[]; say: string }[];
  changed: { day: string; name: string; say: string }[]; /** What they could do better with what they have. Each says what it rests on. */ worth_knowing?: Advice[]; settle: (Settle & { for: string[] })[]; not_known: string[];
}

const PROGRAMS: Record<string, string> = { ...APPS, "copilot-cli": "Copilot's command line", vibe: "Mistral Vibe", "qwen-code": "Qwen Code", qoder: "Qoder", openclaw: "OpenClaw", trae: "TRAE", cline: "Cline", kilo: "Kilo", hermes: "Hermes", zcode: "ZCode", autoclaw: "AutoClaw", pi: "Pi", cursor: "Grok Build", another: "any program that supports it" };
const RANK: Record<Says, number> = { yes: 0, once_set: 1, not_known: 2, no: 3 };
const settle = (c: ToConfirm): Settle => ({ say: c.ask, code: c.code, who: c.who, ...(c.setting ? { where: `${c.setting.where}: set ${c.setting.setting} to ${c.setting.value}` } : {}) });
const cite = (f?: { source?: string; read?: string }) => ({ ...(f?.source ? { source: f.source } : {}), ...(f?.read ? { read: f.read } : {}) });
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** "gpt-6.2-sol" before "gpt-5": the newest names first, near enough, for the few that are shown. */
const order = new Intl.Collator("en", { numeric: true }), newest = (a: string, b: string) => order.compare(b.split("/")[1] ?? "", a.split("/")[1] ?? "");

/** @param tiers what is paid for: a size's id, or "plan:<id>" where the size isn't known. The uses are judged for the owner's own ends; work is a question of its own. */
export function myAi(r: Routes, tiers: string[], seen: Seen = {}): MyAi {
  const planOf = (id: string) => r.registry.plans.find((p) => p.id === id)!, plan = (t: string) => t.startsWith("plan:") ? t.slice(5) : r.registry.plans.find((p) => p.tiers.some((x) => x.id === t))?.id, said = new Set(tiers.map(plan));
  const held = heldPlans(r, [...tiers, ...(seen.found ?? []).filter((f) => !said.has(plan(f.tier))).map((f) => f.tier)]);
  /** The owner said one size, and the program that is signed in says another. */
  const differ = (seen.found ?? []).flatMap((f) => { const h = held.find((x) => x.plan === plan(f.tier)); return h?.tiers && !f.tier.startsWith("plan:") && !h.tiers.includes(f.tier) ? [fromSignIn(f) ? `Why ${f.by} says ${heldPlans(r, [f.tier])[0]!.name}, where you said ${h.name}. Yours is used. It took its own down when you signed in to it, so it may be old.` : `Which size is right: you said ${h.name}, and ${f.by} says ${heldPlans(r, [f.tier])[0]!.name}.`] : h?.tiers && fromSignIn(f) && !said.has(h.plan) ? [`Whether it is still ${h.name}. ${f.by} took that down when you signed in to it. If you have changed plan since, say so: routes mine.`] : []; });
  const signed = (id: string) => (seen.found ?? []).find((f) => plan(f.tier) === id)?.by ?? (Object.entries(seen.seen ?? {}).some(([k, v]) => k.startsWith(`${id}/`) && v.answered > 0) ? "a job Routes ran" : undefined);
  const row = (id: string) => seen.left?.find((x) => x.plan === id);
  /** The ways into a plan that come with the size that is held. */
  const open = (p: Plan, own?: string[]): Route[] => p.routes.filter((x) => (!own?.length || !x.tiers || x.tiers.some((t) => own.includes(t))) && (!x.until || Date.parse(x.until.length === 10 ? `${x.until}T23:59:59Z` : x.until) > r.today()));
  const carried = (p: Plan, own?: string[]) => [...new Set(open(p, own).flatMap((x) => Object.keys(x.models)))];
  const programs = (p: Plan, own?: string[]) => [...new Set(open(p, own).flatMap((x) => (x.tools.names ?? []).map((n) => PROGRAMS[n] ?? n)))];

  const plans = held.map((h): MyPlan => {
    const p = planOf(h.plan), t = p.tiers.find((x) => h.tiers?.includes(x.id)), by = signed(p.id), l = row(p.id), found = !said.has(p.id);
    return { plan: p.id, name: h.name, size_known: !!t, ...(t && t.price.amount !== null ? { price: { amount: t.price.amount, per: t.price.per, ...(/^from\b|starting/.test(t.price.note ?? "") ? { at_least: true as const } : {}) } } : {}), counted: found ? "signed_in" : "you_said",
      signed_in: by ? { is: "yes", by } : { is: "not_seen" },
      left: l?.out_until ? { is: "out", until: l.out_until } : l?.left !== undefined ? { is: "reported", left: l.left, ...(l.window ? { window: l.window } : {}), ...(l.resets ? { resets: l.resets } : {}), ...(l.as_of ? { as_of: l.as_of } : {}) } : { is: "not_reported", ...((s) => s ? { look: s.replace("The person looks in", "Look in").replace(/ No address for (?:software|programs) was found.*$/, "") } : {})(open(p, h.tiers).find((x) => x.usage?.text)?.usage?.text) },
      programs: programs(p, h.tiers), models: carried(p, h.tiers).length, list_complete: p.models.complete !== false && carried(p, h.tiers).length > 0, freshness: r.standing(p.id)!.freshness };
  });

  // What stands between an allowed use and starting it now. Anything not seen is named: silence is never taken for a yes.
  const ready = (h: (typeof held)[number], answer: Says, todo: Settle[]): Way["ready"] => {
    if (answer === "no" || answer === "not_known") return undefined;
    const l = row(h.plan), missing = [...(signed(h.plan) ? [] : ["No sign-in to it has been seen"]), ...(l?.out_until ? ["Its allowance is used up"] : l?.may === false ? ["The company says it can't be used just now"] : l?.left === undefined && !l?.may ? ["What is left of it isn't reported"] : []), ...(todo.length ? [`${count(todo.length, "thing")} to check first`] : [])];
    return { is: l?.out_until || l?.may === false ? "no" : missing.length ? "not_yet" : l?.may ? "yes" : "likely", missing };
  };
  const asked = (h: (typeof held)[number], need: Need, apps: (p: Plan) => string[]): Way => {
    const p = planOf(h.plan), list = apps(p), c: Case = best(r, p, { ...need, have: seen.met ?? [], ...(h.tiers ? { mine: h.tiers.map((tier) => ({ tier })) } : {}) }, list), todo = c.can === "yes" ? steps(c.a).map(settle) : [], answer: Says = c.can === "yes" ? todo.length ? "once_set" : "yes" : c.can === "not_known" ? "not_known" : "no";
    const also = c.can === "yes" && !need.application ? list.filter((app) => best(r, p, { ...need, have: seen.met ?? [], ...(h.tiers ? { mine: h.tiers.map((tier) => ({ tier })) } : {}) }, [app]).can === "yes").map((a) => PROGRAMS[a] ?? a) : [], fact = answer === "no" ? c.a.no[0] : answer === "not_known" ? c.a.unsure.find((u) => u.why !== "condition") : c.a.evidence.find((e) => e.about === (need.unattended ? "unattended" : need.application ? "own_software" : "tool")) ?? c.a.evidence[0], rd = ready(h, answer, todo);
    return { plan: h.plan, name: h.name, route: c.a.route, ...(also.length ? { in: and(also.length > 4 ? [...also.slice(0, 3), `${also.length - 3} more`] : [...new Set(also)], also.includes(PROGRAMS.another!) ? "or" : "and") } : {}), answer, ...(answer === "no" ? { say: first(c.a.no[0]!.say) } : answer === "not_known" ? { say: gaps(p, c).replace("that program", "a coding agent") } : {}), ...(todo.length ? { settle: todo } : {}), ...(rd ? { ready: rd } : {}), ...cite(fact) };
  };
  /** From the company's words on one point, with no program in question. */
  const ruled = (h: (typeof held)[number], about: "business" | "sharing"): Way => {
    const p = planOf(h.plan), all = open(p, h.tiers).map((x) => ({ x, f: x.rules?.[about] ?? p.rules[about] })), rank = (f?: Fact) => ["yes", "limited", "not_said"].includes(f?.is ?? "") ? ["yes", "limited", "not_said"].indexOf(f!.is) : f?.is === "no" ? 4 : 3, got = all.sort((a, b) => rank(a.f) - rank(b.f))[0], f = got?.f ?? p.rules[about], old = r.standing(p.id, got?.x.id)?.old.includes(about);
    const todo = f?.is === "limited" ? (f.needs ?? []).filter((c) => !seen.met?.includes(c)).map((c): Settle => ({ say: r.registry.needs[c]?.ask ?? c, code: c, who: r.registry.needs[c]?.who ?? "person" })) : [];
    const answer: Says = old ? "not_known" : f?.is === "yes" ? "yes" : f?.is === "limited" ? todo.length ? "once_set" : "yes" : f?.is === "no" ? "no" : "not_known";
    return { plan: h.plan, name: h.name, answer, say: old ? "What is held is due to be read again." : f?.text ?? (f?.is === "not_said" ? `${p.company}'s pages, as far as we read them, don't say.` : "Nobody has checked this yet."), ...(todo.length ? { settle: todo } : {}), ...cite(f) };
  };
  const learns = (h: (typeof held)[number]): Way => {
    const p = planOf(h.plan), t = p.privacy?.trains_on_it ?? "not_held", answer: Says = t === "no" ? "yes" : t === "can_turn_off" ? "once_set" : t === "yes" ? "no" : "not_known";
    return { plan: h.plan, name: h.name, answer, say: p.data?.text ?? "Nobody has checked this yet.", ...cite(p.data) };
  };
  const spend = (h: (typeof held)[number]): Way => {
    const p = planOf(h.plan), ways = open(p, h.tiers).map((x) => { const a = r.one(x.id, { noExtraSpend: true, have: seen.met ?? [] })!, no = a.no.find((w) => w.about === "spending"), gap = a.unsure.find((w) => w.about === "spending" && w.why !== "condition"), todo = steps(a).filter((c) => c.kind === "setting" || x.spending.needs?.includes(c.code)).map(settle); return { x, no, gap, todo, answer: (no ? "no" : gap ? "not_known" : todo.length ? "once_set" : "yes") as Says }; }).sort((a, b) => RANK[a.answer] - RANK[b.answer]), w = ways[0]!;
    return { plan: h.plan, name: h.name, route: w.x.id, answer: w.answer, say: w.no?.say ?? (w.gap?.why === "page_changed" ? "The company has changed the page this rests on, and it is due to be read again." : w.gap?.why === "old" ? "What is held is due to be read again." : w.gap?.say) ?? (seen.goes_on?.[h.plan] === false && w.answer === "yes" ? "It stops at the limit. Its own program says that nothing more can be charged." : seen.goes_on?.[h.plan] ? "Its own program says that it can go on past the limit, and that costs extra." : undefined) ?? w.x.spending.fact.text ?? "It stops at the limit.", ...(w.todo.length ? { settle: seen.goes_on?.[h.plan] ? w.todo.map((s) => ({ ...s, say: "As it is set now, it goes on past the limit and costs extra. Is that to be turned off?" })) : w.todo } : {}), ...cite(w.x.spending.fact) };
  };

  // The programs each company names. Where it says any program may be used, that is what is said: no program is named for it.
  const agents = (p: Plan) => [...new Set([...p.routes.flatMap((x) => x.tools.names ?? []), ...(p.routes.some((x) => x.tools.is === "yes" || !x.tools.names?.length) ? ["another"] : [])])], custom = () => ["custom"];
  const line = (ways: Way[]): string => {
    const of = (a: Says) => ways.filter((w) => w.answer === a), names = (l: Way[]) => and(l.map((w) => `${w.name}${w.in ? ` in ${w.in}` : ""}`)), parts = [of("yes").length ? `Yes: ${names(of("yes"))}.` : "", of("once_set").length ? `${of("yes").length ? "Also, once" : "Yes, once"} something is checked or set: ${names(of("once_set"))}.` : ""].filter(Boolean);
    if (!parts.length) parts.push(...(of("no").length ? [`No, for ${names(of("no"))}.`] : []), ...(of("not_known").length ? [`It isn't clear${of("no").length ? ` for ${names(of("not_known"))}` : ""}.`] : [])); return parts.join(" ");
  };
  const q = (id: Can["id"], ask: string, ways: Way[]): Can => { const l = [...ways].sort((a, b) => RANK[a.answer] - RANK[b.answer]); return { id, ask, answer: l[0]?.answer ?? "not_known", say: line(l), ways: l }; };
  const can = !held.length ? [] : [
    q("agent", "Run a coding agent, with you there", held.map((h) => asked(h, { unattended: false, business: false }, agents))),
    q("overnight", "Leave an agent running with nobody there", held.map((h) => asked(h, { unattended: true, business: false }, agents))),
    q("own_program", "Use it from your own program", held.map((h) => asked(h, { application: "custom", unattended: false, business: false }, custom))),
    q("no_extra", "Be sure it never costs more than the plan", held.map(spend)),
    q("work", "Use it for work", held.map((h) => ruled(h, "business"))),
    q("private", "Keep what you send out of training", held.map(learns)),
    q("share", "Share it with someone else", held.map((h) => ruled(h, "sharing"))),
  ];

  const twice: MyAi["twice"] = []; const lists = held.map((h) => ({ h, m: carried(planOf(h.plan), h.tiers) }));
  for (const [i, a] of lists.entries()) for (const b of lists.slice(i + 1)) {
    const both = a.m.filter((m) => b.m.includes(m)).sort(newest); if (!both.length) continue;
    const whole = both.length === a.m.length ? [a, b] : both.length === b.m.length ? [b, a] : undefined;
    twice.push({ plans: [a.h.plan, b.h.plan], names: [a.h.name, b.h.name], shared: both.length, of: [a.m.length, b.m.length], models: both, say: whole ? `Every model held for ${whole[0]!.h.name} is also in ${whole[1]!.h.name}. Each plan has its own limits and programs.` : `${count(both.length, "model")} in both ${a.h.name} and ${b.h.name}.` });
  }
  twice.sort((a, b) => b.shared - a.shared);

  const mine = new Set(held.map((h) => h.plan)), all = new Set(lists.flatMap((l) => l.m)), day = new Date(r.today() - 60 * 864e5).toISOString().slice(0, 10);
  const changed = r.since(day).filter((c) => c.kind !== "words" && mine.has(c.id.split("/")[0]!)).map((c) => { const m = c.kind === "models" ? c.path.split("/").pop()! : "", v = (x: unknown) => typeof x === "string" || typeof x === "number" ? String(x).replaceAll("_", " ") : undefined; return { day: c.day, name: held.find((h) => h.plan === c.id.split("/")[0])!.name, say: m ? c.after === undefined || c.after === null && c.before !== undefined ? `No longer has ${m}.` : `Now has ${m}.` : c.kind === "added" ? "A new way in." : c.kind === "removed" ? "Gone." : `${WHAT_CHANGED[c.kind] ?? "Something"} changed${v(c.before) && v(c.after) ? `: was ${v(c.before)}, now ${v(c.after)}` : ""}.` }; }).filter((c, i, l) => l.findIndex((x) => x.day === c.day && x.name === c.name && x.say === c.say) === i).slice(0, 20);

  const priced = plans.filter((p) => p.price), month = Math.round(priced.reduce((n, p) => n + p.price!.amount, 0) * 100) / 100, least = priced.some((p) => p.price!.at_least), out = plans.filter((p) => !p.price).map((p) => p.name);
  const cost = { currency: "USD" as const, month, at_least: least || out.length > 0, not_counted: out, say: !priced.length ? "What they cost can't be added up until their sizes are known." : `${least ? "At least $" : "$"}${month} a month at list price, before tax${out.length ? `, not counting ${and(out)}, whose size isn't known` : ""}.` };
  // Paid by use: what it is, what a plan of theirs already puts in, and what could charge it without their meaning it.
  const by_use: MyAi["by_use"] = (seen.accounts ?? []).map((a) => {
    const gives = held.flatMap((h) => { const p = planOf(h.plan), t = p.tiers.find((x) => h.tiers?.includes(x.id)), g = (p as Plan & { models_dev?: string[] }).models_dev?.includes(a.id) && /\$[\d,]+ of API credit a month/.exec(t?.allowance?.note ?? "")?.[0]; return g ? [`${h.name} comes with ${g}.`] : []; });
    return { ...a, say: [...gives, ...(a.jobs_may_spend ? [`Jobs that Routes runs may spend up to $${a.jobs_may_spend} of it a month${a.jobs_spent ? `, and have spent $${a.jobs_spent}` : ""}.`] : [])],
      ...(a.key_here && a.id === "anthropic" && held.some((h) => h.plan === "anthropic-claude") ? { careful: { say: "Its key is set on this machine. Claude Code uses that key, and charges it, in place of your Claude plan: always when it runs by itself, and otherwise once you have said yes to it. To stay on the plan: unset ANTHROPIC_API_KEY.", source: "https://code.claude.com/docs/en/authentication", read: "2026-12-31" } } : {}) };
  });
  const todo = new Map<string, Settle & { for: string[] }>(); for (const c of can) for (const w of c.ways) for (const s of w.settle ?? []) { const k = s.code ?? s.say, had = todo.get(k); if (had) { if (!had.for.includes(w.name)) had.for.push(w.name); } else todo.set(k, { ...s, for: [w.name] }); }
  const quiet = plans.filter((p) => p.left.is === "not_reported").map((p) => p.name), brief = (id: Can["id"], w: string) => { const c = can.find((x) => x.id === id)!, l = c.ways.filter((x) => x.answer === "yes" || x.answer === "once_set"); const yes = l.filter((x) => x.answer === "yes").map((x) => x.name), after = l.filter((x) => x.answer === "once_set").map((x) => x.name); return l.length ? `${w}: ${yes.length ? and(yes) : and(after)}${!after.length ? "" : yes.length ? `, and once something is checked ${and(after)}` : ", once something is checked"}.` : c.answer === "no" ? `${w}: none of them.` : `${w}: not clear.`; };
  return {
    answer: held.length || by_use.length ? [...(held.length ? [`${count(held.length, "plan")}. ${cost.say}`] : []), ...(by_use.length ? [`Also paid by use, on top: ${and(by_use.map((a) => a.name))}.`, ...by_use.flatMap((a) => a.careful ? [`Careful: ${a.careful.say}`] : [])] : []), ...(!held.length ? [] : [ brief("agent", "A coding agent with you there"), brief("overnight", "With nobody there"), brief("own_program", "Your own program"), ...(twice[0] ? [twice[0].say] : [])])].join(" ") : "Say which AI plans you pay for, and this says what you can do with them.",
    plans, cost, by_use, can, models: { count: all.size, makers: [...new Set([...all].map((m) => m.split("/")[0]!))].sort() }, twice, changed, settle: [...todo.values()],
    not_known: held.length ? [...differ, ...(quiet.length ? [`What is left of ${and(quiet)}: nothing here has reported it.`] : []), "What is left in the chat apps, such as ChatGPT, Claude and Gemini. They show it only to you, inside the app.", ...plans.filter((p) => !p.size_known && planOf(p.plan).tiers.length > 1).map((p) => `Which size of ${p.name} it is.`), ...plans.filter((p) => !p.list_complete).map((p) => `The whole list of ${p.name}'s models.`)] : [],
  };
}
