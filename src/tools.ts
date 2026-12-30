// The questions, once, for every way in: the MCP door and the command line both use these. All read-only.
import type { Answer, Need, Reason, Routes, Tier } from "./index.ts";

type Args = Record<string, unknown>;
interface Prop { type: string; description: string; items?: { type: string } }
export interface Tool { name: string; title: string; description: string; inputSchema: { type: "object"; properties: Record<string, Prop>; required?: string[]; additionalProperties: false }; run(r: Routes, a: Args): unknown }

const text = (description: string): Prop => ({ type: "string", description }), yes = (description: string): Prop => ({ type: "boolean", description });
const list = (description: string): Prop => ({ type: "array", items: { type: "string" }, description });
const input = (properties: Record<string, Prop>, required: string[] = []): Tool["inputSchema"] => ({ type: "object", properties, ...(required.length ? { required } : {}), additionalProperties: false });
const price = (t: Pick<Tier, "price">) => t.price.amount === null ? "price not held" : `${t.price.currency} ${t.price.amount} a ${t.price.per}${t.price.note ? ` (${t.price.note})` : ""}${t.price.secondhand ? " (second-hand)" : ""}`;
const why = (r: Reason) => ({ about: r.about, why: r.why, say: r.say, ...(r.code ? { condition: r.code } : {}), ...(r.source ? { source: r.source, read: r.read } : {}) });
const tiers = (a: Answer) => a.tiers.map((t) => ({ tier: t.id, price: price(t), ...(t.for_model ? { for_this_model: `${t.for_model.amount} ${t.for_model.unit} a ${t.for_model.per}` } : {}), ...(t.mine ? { owned: true, ...t.mine } : {}) }));
const brief = (a: Answer) => ({ route: a.route, name: a.name, ...(a.model_id ? { ask_for_model: a.model_id } : {}), tiers: tiers(a), ...(a.must_do.length ? { settings_to_make: a.must_do } : {}), ...(a.offers.length ? { offers: a.offers.map((o) => ({ say: o.text, until: o.until, source: o.source })) } : {}), ...(a.notes.length ? { notes: a.notes.map((n) => n.say) } : {}), tried_for_real: a.proof.state === "tested" });
const none = (say: string) => ({ found: false, say });
const NOTE = "Routes gives facts, not a choice. 'unsure' is never a yes. Read the company's page before paying.";

export const TOOLS: readonly Tool[] = [
  { name: "find_models", title: "Find models", description: "Model names Routes knows, by part of a name or by maker, and how many of the held plans carry each. For context size, abilities and token prices, use models.dev.",
    inputSchema: input({ search: text("Part of a name or maker, such as 'glm' or 'moonshotai'.") }, ["search"]),
    run(r, a) {
      const q = String(a.search).toLowerCase(), hit = Object.keys(r.registry.carriers).filter((m) => m.toLowerCase().includes(q));
      return { count: hit.length, models: hit.slice(0, 40).map((m) => ({ model: m, plans: [...new Set(r.all().filter((x) => Object.hasOwn(x.route.models, m)).map((x) => x.plan.id))] })), ...(hit.length > 40 ? { say: "Only the first 40. Search for more of the name." } : {}) };
    } },
  { name: "find_routes", title: "Find routes to a model", description: "Every held way to reach one model: which plan, which kind of key or sign-in, tiers, prices and what each allows of that model.",
    inputSchema: input({ model: text("A model name such as 'glm-5.4' or 'zhipuai/glm-5.4'.") }, ["model"]),
    run(r, a) { const x = r.to(String(a.model)); return x.model ? { model: x.model, routes: x.routes.map(brief), might_also: x.might, coverage: x.coverage.say, note: NOTE } : none("That model isn't known, or two makers use the name. Try find_models."); } },
  { name: "list_plans", title: "List plans and prices", description: "Plans with their tiers, prices, allowances and what they give, optionally only up to a monthly price or carrying a model.",
    inputSchema: input({ most_usd_a_month: { type: "number", description: "Only tiers at or under this price, before tax, in US dollars." }, model: text("Only plans that carry this model.") }),
    run(r, a) {
      const model = a.model === undefined ? undefined : r.model(String(a.model)), most = a.most_usd_a_month as number | undefined;
      if (a.model !== undefined && !model) return none("That model isn't known. Try find_models.");
      const plans = r.registry.plans.filter((p) => !model || p.routes.some((x) => Object.hasOwn(x.models, model))).map((p) => ({ plan: p.id, name: `${p.company} ${p.name}`, allowance: p.allowance.text ?? "Not held.", source: p.allowance.source ?? p.price.source, tiers: p.tiers.filter((t) => most === undefined || (t.price.amount !== null && t.price.currency === "USD" && t.price.per === "month" && t.price.amount <= most)).map((t) => ({ tier: t.id, name: t.name, price: price(t), ...(t.allowance?.note ? { gives: t.allowance.note } : {}) })) })).filter((p) => p.tiers.length);
      return { plans, note: `In order of name, not of merit. ${NOTE}` };
    } },
  { name: "check_use", title: "Check a use against the rules", description: "Is this use allowed, and by which route? Says which routes fit, which are unsure and why, and which don't fit, each with its source. Use before recommending or setting up a plan, and to find alternatives.",
    inputSchema: input({ model: text("The model wanted."), application: text("'custom' for the person's own program, or a tool's name such as 'claude-code', 'opencode' or 'codex'."), unattended: yes("It runs with nobody there."), business: yes("It is for a business."), no_extra_spend: yes("It must not be able to spend beyond the plan."), conditions_met: list("Condition codes, from an earlier answer, that the person says are true."), conditions_not_met: list("Condition codes that are not true."), owned_tiers: list("Tier ids the person already pays for, such as 'opencode-go-plus'."), only_owned: yes("Only routes on those tiers.") }),
    run(r, a) {
      if (a.model !== undefined && !r.model(String(a.model))) return none("That model isn't known. Try find_models.");
      const need: Need = { ...(a.model !== undefined ? { model: String(a.model) } : {}), ...(a.application !== undefined ? { application: String(a.application).toLowerCase() } : {}), unattended: a.unattended === true, business: a.business === true, noExtraSpend: a.no_extra_spend === true, have: (a.conditions_met ?? []) as string[], haveNot: (a.conditions_not_met ?? []) as string[], mine: ((a.owned_tiers ?? []) as string[]).map((tier) => ({ tier })), onlyMine: a.only_owned === true };
      const all = r.evaluate(need), of = (v: Answer["verdict"]) => all.filter((x) => x.verdict === v);
      return { fits: of("fits").map(brief), unsure: of("unsure").map((x) => ({ ...brief(x), open_questions: x.unsure.map(why) })), does_not_fit: of("does_not_fit").filter((x) => !x.no.some((n) => n.about === "model")).map((x) => ({ route: x.route, because: x.no.map(why) })), note: NOTE };
    } },
  { name: "compare_tiers", title: "Compare two tiers", description: "What really differs between two price tiers, model by model. Tier ids come from list_plans.",
    inputSchema: input({ a: text("First tier id, such as 'opencode-go'."), b: text("Second tier id, such as 'opencode-go-plus'.") }, ["a", "b"]),
    run(r, x) { const c = r.compare(String(x.a), String(x.b)); return c ? { a: { tier: c.a.id, price: price(c.a), gives: c.a.allowance }, b: { tier: c.b.id, price: price(c.b), gives: c.b.allowance }, price_times: c.price_times, by_model: c.models.map((m) => ({ model: m.model, a: m.a?.amount, b: m.b?.amount, unit: (m.a ?? m.b)!.unit, times: m.times })), ...(c.say ? { say: c.say } : {}), sources: c.sources.map((s) => ({ source: s.source, read: s.read })) } : none("One of those tiers isn't held. Try list_plans."); } },
  { name: "get_connection", title: "How to connect a route", description: "Addresses, sign-in, headers, settings and steps for one route, each step marked person or agent. The person always pays, accepts terms and makes the key. Never ask to see a key.",
    inputSchema: input({ route: text("A route id, such as 'vercel-token-pass/restricted-key'.") }, ["route"]),
    run(r, a) { const c = r.connection(String(a.route)); return c ? { ...c, warning: "Send a key only to the hosts listed, and only after the person has agreed to them." } : none("That route isn't held. Try find_routes."); } },
  { name: "get_changes", title: "What has changed", description: "New, changed and dropped plans, prices, limits, rules and models since a day. Routes keeps about 90 days.",
    inputSchema: input({ since: text("A day, as YYYY-MM-DD.") }, ["since"]),
    run(r, a) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(a.since))) return none("Give the day as YYYY-MM-DD.");
      const c = r.since(String(a.since)), ends = r.registry.plans.flatMap((p) => [...(p.offers ?? []).map((o) => ({ what: `${p.id}: ${o.text}`, until: o.until, source: o.source })), ...p.routes.filter((x) => x.until).map((x) => ({ what: x.id, until: x.until!, source: x.connect.fact.source }))]).filter((e) => e.until.slice(0, 10) >= new Date(r.today()).toISOString().slice(0, 10)).sort((x, y) => x.until.localeCompare(y.until));
      return { registry_built: r.registry.built, count: c.length, changes: c.slice(0, 100).map(({ day, id, kind, path, before, after }) => ({ day, id, kind, path, before, after })), ending_soon: ends };
    } },
  { name: "get_evidence", title: "Sources and gaps for a route", description: "Where each fact about a route came from and the day it was read, and everything about it that is unknown, old, second-hand or disputed.",
    inputSchema: input({ route: text("A route id.") }, ["route"]),
    run(r, a) {
      const x = r.route(String(a.route)); if (!x) return none("That route isn't held. Try find_routes.");
      const { plan: p, route: t } = x, f = { price: p.price, allowance: p.allowance, resets: p.resets, models: p.models, data: p.data, ...p.rules, ...t.rules, tools: t.tools, connect: t.connect.fact, at_the_limit: t.spending.fact, usage: t.usage };
      return { route: t.id, tried_for_real: t.proof.state === "tested", facts: Object.entries(f).filter(([, v]) => v?.source).map(([about, v]) => ({ about, is: v!.is, say: v!.text, source: v!.source, read: v!.read })), gaps: r.unknowns(t.id).map(why) };
    } },
];

/** Checks the arguments, then runs. Never throws for what a caller sent. */
export function runTool(r: Routes, name: string, args: unknown): { known: boolean; error: boolean; result: Record<string, unknown> } {
  const t = TOOLS.find((x) => x.name === name);
  if (!t) return { known: false, error: true, result: none(`There is no tool called that. There are: ${TOOLS.map((x) => x.name).join(", ")}.`) };
  const a = args ?? {}, bad = (say: string) => ({ known: true, error: true, result: none(say) });
  if (typeof a !== "object" || Array.isArray(a)) return bad("Arguments must be named.");
  for (const k of t.inputSchema.required ?? []) if (!Object.hasOwn(a, k)) return bad(`"${k}" is needed.`);
  for (const [k, v] of Object.entries(a)) {
    const p = Object.hasOwn(t.inputSchema.properties, k) ? t.inputSchema.properties[k] : undefined;
    if (!p) return bad(`"${k.slice(0, 40)}" isn't one of its arguments: ${Object.keys(t.inputSchema.properties).join(", ")}.`);
    if (p.type === "array" ? !Array.isArray(v) || v.length > 50 || v.some((x) => typeof x !== "string") : typeof v !== p.type) return bad(`"${k}" must be ${p.type === "array" ? "a list of words" : `a ${p.type}`}.`);
    if (typeof v === "string" && v.length > 200) return bad(`"${k}" is too long.`);
  }
  return { known: true, error: false, result: t.run(r, a as Args) as Record<string, unknown> };
}
