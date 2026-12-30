// What else is like this? Compares by stated traits and says what is shared, gained, lost and not known.
// The order is one plain count, given in the answer. It is not a recommendation, and nobody can pay to move up.
import type { Amount, Answer, Need, Plan, Route, Routes, Tier } from "./index.ts";

export const TRAITS = {
  subscription: "A fixed price with an allowance, not credit bought ahead",
  "many-makers": "Models from more than one maker",
  "coding-tools": "Works in coding tools other than the company's own",
  "own-software": "The rules allow, or may allow, your own program",
  "spending-stop": "Can be set so it can't spend beyond the plan",
  "usage-by-software": "Software can read how much is left",
  "no-training": "What you send isn't used for training",
} as const;
export type Trait = keyof typeof TRAITS;
type Has = "yes" | "no" | "varies" | "not_known";

export interface AlternativesAsk { reference: string; keep?: Trait[]; mostUsd?: number; need?: Need; owned?: string[] }
export interface Alternative {
  tier: string; plan: string; name: string; price: Tier["price"]; price_difference?: number; owned: boolean;
  traits: Record<Trait, Has>; same: Trait[]; differs: Trait[]; not_known: Trait[];
  models: { shared: string[]; lost: string[]; gained_count: number; gained: string[]; complete: boolean; say?: string };
  /** Allowances set side by side, for the shared models where both are held. `times`: here against the reference, lowest and highest. */
  allowance?: { compared: number; smaller: number; same: number; larger: number; times: [number, number] };
  amounts: { model: string; reference?: Amount; here?: Amount }[]; kept_but_unknown: Trait[]; routes: Pick<Answer, "route" | "status">[]; standing: NonNullable<ReturnType<Routes["standing"]>>;
}

/** "OpenCode Go" + "Go Plus" is "OpenCode Go Plus": words shared by the end of one and the start of the other are said once. */
export function tierName(p: { name: string; company: string }, t: { name: string }): string {
  const a = (p.name.includes(p.company) ? p.name : `${p.company} ${p.name}`).split(" "), b = t.name.split(" ");
  for (let n = Math.min(a.length, b.length); n > 0; n--) if (a.slice(-n).join(" ") === b.slice(0, n).join(" ")) return [...a, ...b.slice(n)].join(" ");
  return `${a.join(" ")}${p.name.includes(",") ? "," : ""} ${t.name}`;
}
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9+]/g, "");
/** A tier from its id or the words people use: "OpenCode Go Plus", "Claude Ultra", "opencode-go-plus". */
export function findTier(r: Routes, name: string): { plan: Plan; tier: Tier } | undefined {
  const n = plain(name), all = r.registry.plans.flatMap((plan) => plan.tiers.map((tier) => ({ plan, tier })));
  const names = ({ plan: p, tier: t }: (typeof all)[number]) => [t.id, tierName(p, t), t.name.length > 5 ? t.name : "", `${p.name} ${t.name}`, `${p.company} ${t.name}`, `${p.company} ${p.name} ${t.name}`, ...(p.tiers.length === 1 ? [p.id, p.name] : [])].map(plain);
  const hit = all.filter((x) => names(x).includes(n));
  return hit.length === 1 ? hit[0] : hit.find((x) => plain(x.tier.id) === n);
}
const modelsOf = (p: Plan) => new Set(p.routes.flatMap((x) => Object.keys(x.models)));
const base = (m: string) => m.replace(/-\d{4}$/, "");

export function traits(p: Plan): Record<Trait, Has> {
  const best = (f: (r: Route) => Has): Has => { const all = p.routes.map(f); return all.includes("yes") ? "yes" : all.includes("varies") ? "varies" : all.includes("not_known") ? "not_known" : "no"; };
  const makers = new Set([...modelsOf(p)].map((m) => m.split("/")[0]));
  return {
    subscription: p.kind === "allowance" ? "yes" : "no",
    "many-makers": makers.size > 1 ? "yes" : p.models.complete === false && !p.models.makers ? "not_known" : makers.size || p.models.makers ? "no" : "not_known",
    "coding-tools": best((r) => r.tools.is === "yes" || (r.tools.is === "limited" && !r.tools.names_complete) ? "yes" : r.tools.names_complete ? "no" : "not_known"),
    "own-software": best((r) => ({ yes: "yes", limited: "varies", no: "no" } as Record<string, Has>)[(r.rules?.own_software ?? p.rules.own_software)?.is ?? ""] ?? "not_known"),
    "spending-stop": best((r) => r.spending.at_limit === "stops" || r.spending.prevent?.length ? "yes" : r.spending.at_limit === "spends" ? "no" : "not_known"),
    "usage-by-software": best((r) => r.connect.usage_url ? "yes" : r.usage.is === "not_checked" ? "not_known" : "no"),
    "no-training": ({ no: "yes", yes: "no", can_turn_off: "varies", varies: "varies" } as Record<string, Has>)[p.privacy.trains_on_it] ?? "not_known",
  };
}

/** How two tiers' allowances stand against each other, model by model. Undefined where nothing can be compared. */
export function against(ref: Tier, here: Tier, sameName: (a: string, b: string) => boolean = (a, b) => a === b): Alternative["allowance"] {
  const t = Object.entries(ref.by_model ?? {}).flatMap(([m, x]) => { const k = Object.keys(here.by_model ?? {}).find((n) => sameName(m, n)), y = k && here.by_model![k]; return y && y.unit === x.unit && y.per === x.per && x.amount ? [y.amount / x.amount] : []; });
  return t.length ? { compared: t.length, smaller: t.filter((n) => n < 1).length, same: t.filter((n) => n === 1).length, larger: t.filter((n) => n > 1).length, times: [Math.min(...t), Math.max(...t)] } : undefined;
}

export function alternatives(r: Routes, ask: AlternativesAsk) {
  const ref = findTier(r, ask.reference), order = "By how many of the reference's models they also carry, then by name. Not an order of merit.";
  if (!ref) return undefined;
  const mine = traits(ref.plan), have = modelsOf(ref.plan), haveBase = new Set([...have].map(base)), names = Object.keys(TRAITS) as Trait[];
  const owned = new Set((ask.owned ?? []).map((o) => findTier(r, o)?.tier.id)), out: Alternative[] = [], ruled_out: { tier: string; name: string; because: string }[] = [];
  for (const p of r.registry.plans) {
    const t = traits(p), its = modelsOf(p), itsBase = new Set([...its].map(base)), complete = p.models.complete !== false && its.size > 0;
    for (const tier of p.tiers) {
      if (tier.id === ref.tier.id) continue;
      const name = tierName(p, tier), amount = tier.price.amount;
      const missing = (ask.keep ?? []).filter((k) => t[k] === "no");
      if (missing.length) { ruled_out.push({ tier: tier.id, name, because: missing.map((k) => `Not so: ${TRAITS[k].toLowerCase()}.`).join(" ") }); continue; }
      if (ask.mostUsd !== undefined && (amount === null || tier.price.currency !== "USD" || amount > ask.mostUsd)) { ruled_out.push({ tier: tier.id, name, because: amount === null ? "Its price isn't held." : `${tier.price.currency} ${amount} a ${tier.price.per} is over the most given.` }); continue; }
      const routes = p.routes.map((x) => r.one(x.id, { ...ask.need, mine: [...owned].filter((o): o is string => !!o).map((o) => ({ tier: o })) })!);
      if (routes.every((x) => x.status === "incompatible")) { ruled_out.push({ tier: tier.id, name, because: routes.map((x) => x.no.map((n) => n.say).join(" ")).join(" ") }); continue; }
      const shared = [...have].filter((m) => itsBase.has(base(m))), gained = [...its].filter((m) => !haveBase.has(base(m)));
      const allowance = against(ref.tier, tier, (a, b) => base(a) === base(b));
      out.push({ tier: tier.id, plan: p.id, name, price: tier.price, owned: owned.has(tier.id),
        ...(amount !== null && ref.tier.price.amount !== null && tier.price.currency === ref.tier.price.currency ? { price_difference: Math.round((amount - ref.tier.price.amount) * 100) / 100 } : {}),
        traits: t, same: names.filter((k) => t[k] === mine[k] && t[k] !== "not_known"), differs: names.filter((k) => t[k] !== mine[k] && t[k] !== "not_known" && mine[k] !== "not_known"), not_known: names.filter((k) => t[k] === "not_known"),
        models: { shared, lost: complete ? [...have].filter((m) => !itsBase.has(base(m))) : [], gained_count: gained.length, gained, complete, ...(complete ? {} : { say: "This plan's model list isn't held in full, so what is lost can't be said." }) },
        ...(allowance ? { allowance } : {}),
        amounts: shared.filter((m) => ref.tier.by_model?.[m] || tier.by_model?.[m]).map((m) => ({ model: m, ...(ref.tier.by_model?.[m] ? { reference: ref.tier.by_model[m] } : {}), ...(tier.by_model?.[m] ? { here: tier.by_model[m] } : {}) })),
        kept_but_unknown: (ask.keep ?? []).filter((k) => t[k] !== "yes" && t[k] !== "no"), routes: routes.map((x) => ({ route: x.route, status: x.status })), standing: r.standing(p.id)! });
    }
  }
  out.sort((a, b) => b.models.shared.length - a.models.shared.length || a.name.localeCompare(b.name));
  return { reference: { tier: ref.tier.id, plan: ref.plan.id, name: tierName(ref.plan, ref.tier), price: ref.tier.price, traits: mine, models: have.size }, alternatives: out, ruled_out, order, performance: "No performance evidence is held for any plan, so none is compared." };
}
