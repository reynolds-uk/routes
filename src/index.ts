// Routes: answers questions about ways to reach AI from a registry held on your own machine.
// It never uses the network, never sees a key or a question, and never picks for you: it says what fits, what doesn't,
// and what isn't known, each with its source.

export interface Fact { is: string; text?: string; source?: string; read?: string; conflict?: boolean; needs?: string[]; via?: string; names?: string[]; names_complete?: boolean }
/** What a plan costs, as a fact. Where every amount is from somebody else's list, that list and its day are what it rests on, not the company's page. */
export function priceOf(p: Plan): Fact {
  const l = p.tiers.filter((t) => t.price.amount !== null), s = l.flatMap((t) => t.price.secondhand ?? []); if (!l.length || s.length < l.length) return p.price;
  const from = [...new Set(s.map((x) => x.source))].sort(), checked = s.flatMap((x) => x.checked ?? []).sort()[0];
  return { is: "secondhand", text: `The amounts are from ${from.join(" and ")}${checked ? `, last checked there on ${checked}` : ""}. The company's page has the last word.${p.price.text ? ` ${p.price.text}` : ""}`, source: from[0]!, read: s.map((x) => x.read).sort()[0]! };
}
export interface Setting { code: string; ask: string; by: "person" | "agent"; where: string; setting: string; value: string }
export interface Amount { unit: string; amount: number; per: string }
export interface Tier { id: string; name: string; price: { amount: number | null; currency: string; per: string; tax: string; note?: string; secondhand?: { source: string; read: string; /** The day its source says it last looked. */ checked?: string } }; allowance?: { unit: string; amount: number | null; amount_is: string; note?: string; windows: Record<string, unknown>[] }; by_model?: Record<string, Amount> }
export interface Route {
  id: string; name: string; /** Only these sizes of the plan have this way in. Left out: all of them. */ tiers?: string[]; status?: string; from?: string; until?: string; models: Record<string, string | null>; leaving?: string[]; rules?: Partial<Record<RuleName, Fact>>; tools: Fact;
  connect: { sign_in: string; fact: Fact; endpoints: { style: string; base: string }[]; scopes?: string[]; headers?: { name: string; value: string }[]; must_send?: Record<string, unknown>; must_not_send?: string[]; list_models?: string; usage_url?: string };
  spending: { at_limit: "stops" | "spends" | "unknown"; fact: Fact; prevent?: Setting[]; needs?: string[] }; usage: Fact; steps: { who: string; do: string }[]; proof: { state: "documented" | "tested"; day?: string; by?: string; what?: string };
}
export interface Offer { id: string; text: string; from?: string; until: string; multiplier?: number; models?: string[]; source: string; read: string }
export interface Plan { id: string; name: string; company: string; kind: string; price: Fact; tiers: Tier[]; allowance: Fact; resets: Fact; models: Fact & { complete?: boolean; makers?: string[] }; rules: Partial<Record<RuleName, Fact>>; data: Fact; privacy: { trains_on_it: string; keeps_it: string }; offers?: Offer[]; routes: Route[]; by_model_source?: Fact }
/** The day a model stops: at its maker, or on one plan. "set": the company gave the day. "not_before": it says no sooner than this. */
export interface Ending { model: string; at: string; on: string; is: "set" | "not_before"; instead?: string[]; but?: string; source: string; read: string }
export interface Registry { version: 2; software?: string; endings?: Ending[]; looks?: Record<string, { same?: string; doubt?: string }>; built: string; review_days: Record<string, number>; needs: Record<string, { say: string; ask: string; who: "app" | "person" }>; carriers: Record<string, number>; upstream: { source: string; licence: string; read: string }; plans: Plan[]; changes: (Change & { day: string })[] }
export type RuleName = "own_software" | "unattended" | "business" | "sharing";

export interface Need {
  /** A models.dev name such as "zhipuai/glm-5.4", or only its last part. */
  model?: string;
  /** "custom" for a program of your own, or the name of a tool, such as "claude-code". */
  application?: string;
  unattended?: boolean;
  business?: boolean;
  /** Only ways that can't spend beyond the plan. */
  noExtraSpend?: boolean;
  /** What you know to be so, or not so, by code: a condition ("plan:vercel-pro"), a setting ("set:opencode-use-balance-off"),
   *  "own:<plan>", or "connected:<route>" once a key or sign-in works. */
  have?: string[];
  haveNot?: string[];
  /** Tiers the owner pays for. This stays on the machine; "left" is a share from 0 to 1. */
  mine?: { tier: string; left?: number }[];
  onlyMine?: boolean;
  /** Something that was said against a use and wasn't understood, such as a misspelt plan that has run out. Until it is settled nothing is ready. */
  unclear?: { code: string; ask: string }[];
}
export interface Reason { about: string; why: "refused" | "ended" | "not_offered" | "spends" | "condition" | "not_said" | "not_checked" | "old" | "conflict" | "secondhand" | "used_up" | "not_owned" | "page_changed" | "ending"; say: string; code?: string; source?: string; read?: string }
/** One thing that stands between a route and use. `who` can settle it: the app by itself, or only a person. */
export interface ToConfirm { code: string; kind: "unasked" | "condition" | "setting" | "plan" | "connection" | "allowance"; ask: string; who: "app" | "person"; known: "not_yet" | "wrong" | "contradicted"; setting?: Setting }
export interface Answer {
  route: string; plan: string; name: string;
  /** Whether the rules allow it, as far as is known. */
  verdict: "fits" | "unsure" | "does_not_fit";
  /** Whether it can be used now. Only "ready" means go: the whole job was described, and every rule, setting, plan and connection
   *  has been established. A job with a part left out, or a code said to be both true and false, is never ready. */
  status: "ready" | "requires_configuration" | "uncertain" | "incompatible";
  to_confirm: ToConfirm[]; standing: Standing;
  /** Can it spend beyond the plan? "unless_set": yes, until the settings in to_confirm are made. Told even when nobody asked. */
  may_spend_more: "no" | "yes" | "unless_set" | "unknown";
  /** Parts of the job the caller left out. While any is left out, the answer is never "ready". */
  not_asked: string[];
  /** Where each "yes" was read. */
  evidence: { about: string; source: string; read: string }[];
  no: Reason[]; unsure: Reason[]; notes: Reason[]; must_do: Setting[]; model_id?: string | null;
  tiers: { id: string; name: string; price: Tier["price"]; for_model?: Amount; mine?: { left?: number } }[]; offers: Offer[]; proof: Route["proof"];
}

/** How far to trust what is held on a route: the same words wherever a route or plan is shown. */
export interface Standing { freshness: "current" | "old"; oldest_read?: string; old: string[]; not_known: string[]; second_hand: string[]; disputed: string[]; tried_for_real: boolean }

const DAY = 864e5, LONGEST = 90;
const UNSAID: Record<string, string> = { own_software: "whether your own software may use it", unattended: "whether it may run with nobody there", business: "whether it may be used for a business", tool: "whether this program may use it" };
const end = (d: string) => Date.parse(d.length === 10 ? `${d}T23:59:59.999Z` : d);
const start = (d: string) => Date.parse(d);
const snapshot = /-\d{4}$/;
/** Cursor became Grok Build in November 2026. Both names mean the one program. */
const program = (n: string) => n === "cursor" ? "grok-build" : n;
const hosts = (r: Route) => [...new Set([...r.connect.endpoints.map((e) => e.base), r.connect.list_models, r.connect.usage_url].filter((u): u is string => !!u).map((u) => new URL(u).host))];

export class Routes {
  /** Prices by use, if they were loaded: `open` does that. */
  get credits(): import("./credits.ts").Credits | undefined { if (typeof this.prices === "function") this.prices = this.prices(); return this.prices; }
  /** The prices, or a way to read them, which is used only once somebody asks: they are more than all the rest together. */
  set credits(c: import("./credits.ts").Credits | undefined | (() => import("./credits.ts").Credits | undefined)) { this.prices = c; }
  private prices: import("./credits.ts").Credits | undefined | (() => import("./credits.ts").Credits | undefined);
  /** Each name of a model in small letters, whole and by its last part, to its full name. A last part that two companies share leads nowhere. */
  private names?: { whole: Map<string, string>; last: Map<string, string | undefined> };
  private byId?: Map<string, { plan: Plan; route: Route }>;
  readonly registry: Registry;
  private readonly clock: () => number;
  constructor(registry: Registry, now?: Date | (() => Date)) {
    if (registry?.version !== 2) throw new Error("routes: this library reads version 2 of the registry");
    this.registry = registry;
    this.clock = typeof now === "function" ? () => now().getTime() : now ? () => now.getTime() : Date.now;
  }

  /** The moment this engine reckons by. */
  today(): number { return this.clock(); }

  /** The full name of a model, from a full name or its last part. Undefined if unknown or if two companies share it. */
  model(name: string): string | undefined {
    if (!this.names) { const whole = new Map<string, string>(), last = new Map<string, string | undefined>(); for (const m of Object.keys(this.registry.carriers)) { const n = m.toLowerCase(), t = n.split("/").pop()!; if (!whole.has(n)) whole.set(n, m); last.set(t, last.has(t) ? undefined : m); } this.names = { whole, last }; }
    const n = name.toLowerCase(); return this.names.whole.get(n) ?? this.names.last.get(n);
  }

  all(): { plan: Plan; route: Route }[] { return this.registry.plans.flatMap((plan) => plan.routes.map((route) => ({ plan, route }))); }
  route(id: string) { return (this.byId ??= new Map([...this.all()].reverse().map((x) => [x.route.id, x]))).get(id); }

  /** Why a fact can't be leaned on for now, or undefined. A page that hasn't changed in any line about money, terms or access
   *  keeps its facts good for longer, but never past 90 days from the day they were really read. */
  private worn(f: Fact | undefined, kind: string): "old" | "page_changed" | undefined {
    if (!f?.read) return undefined;
    const now = this.clock(), l = f.source ? this.registry.looks?.[f.source] : undefined;
    if (l?.doubt && l.doubt >= f.read) return "page_changed";
    const same = l?.same && l.same > f.read && now - start(f.read) <= LONGEST * DAY ? l.same : f.read;
    return now - start(same) > this.registry.review_days[kind]! * DAY ? "old" : undefined;
  }

  /** The days models stop, soonest first. For a plan: what its maker and the plan itself say of the models it carries. */
  endings(o: { plan?: string; model?: string } = {}): (Ending & { days_left: number })[] {
    const model = o.model && this.model(o.model), p = o.plan ? this.registry.plans.find((x) => x.id === o.plan) : undefined, carried = p && new Set(p.routes.flatMap((r) => Object.keys(r.models)));
    return (this.registry.endings ?? []).filter((e) => (!o.model || e.model === model) && (!o.plan || e.at === o.plan || (e.at === "maker" && carried?.has(e.model)))).map((e) => ({ ...e, days_left: Math.ceil((end(e.on) - this.clock()) / DAY) - 1 })).sort((a, b) => a.on.localeCompare(b.on) || a.model.localeCompare(b.model));
  }

  /** Every route we hold to a model, and an honest word on what we don't hold. */
  to(name: string) {
    const model = this.model(name);
    const live = model ? this.evaluate({ model }).filter((a) => a.verdict !== "does_not_fit") : [];
    const routes = live.filter((a) => a.model_id !== undefined), might = live.filter((a) => a.model_id === undefined).map((a) => a.route);
    const carriers = model ? this.registry.carriers[model]! : 0;
    return { model, routes, might, coverage: { plans_held: this.registry.plans.length, other_lists_name: carriers, say: model ? `We hold ${routes.length} routes. ${this.registry.upstream.source} names ${carriers} places that carry this model, most of them pay-as-you-go. Ours is not a full list.` : "We don't know this model." } };
  }

  /** Every route, judged against a need. Fits first, then unsure, then not; by name within each. No order of merit. */
  evaluate(need: Need): Answer[] {
    const rank = { fits: 0, unsure: 1, does_not_fit: 2 };
    return this.all().map(({ plan, route }) => this.judge(plan, route, need)).filter((a) => !need.onlyMine || a.tiers.some((t) => t.mine))
      .sort((a, b) => rank[a.verdict] - rank[b.verdict] || a.route.localeCompare(b.route));
  }
  one(routeId: string, need: Need): Answer | undefined { const x = this.route(routeId); return x && this.judge(x.plan, x.route, need); }

  private judge(plan: Plan, route: Route, asked: Need): Answer {
    // Said to be both so and not so, in codes or by the job itself: neither counts, and it has to be settled again.
    const against: Record<string, boolean> = { "person:present": asked.unattended === true, "use:personal": asked.business === true };
    const both = new Set((asked.have ?? []).filter((c) => asked.haveNot?.includes(c) || against[c]));
    if (asked.haveNot?.includes(`own:${plan.id}`) && plan.tiers.some((t) => asked.mine?.some((m) => m.tier === t.id))) both.add(`own:${plan.id}`);
    const need: Need = both.size ? { ...asked, have: (asked.have ?? []).filter((c) => !both.has(c)), haveNot: (asked.haveNot ?? []).filter((c) => !both.has(c)) } : asked;
    const now = this.clock(), no: Reason[] = [], unsure: Reason[] = [], notes: Reason[] = [], must_do: Setting[] = [], evidence: Answer["evidence"] = [];
    const cite = (f?: Fact) => ({ ...(f?.source ? { source: f.source } : {}), ...(f?.read ? { read: f.read } : {}) });
    const conditions = (about: string, needs: string[] | undefined, f: Fact) => {
      for (const code of needs ?? []) {
        if (need.have?.includes(code)) continue;
        const r = { about, code, say: this.registry.needs[code]?.say ?? code, ...cite(f) };
        if (need.haveNot?.includes(code)) no.push({ ...r, why: "refused" }); else unsure.push({ ...r, why: "condition" });
      }
    };
    const weigh = (about: string, f: Fact, kind: string) => {
      if (f.source && f.read) evidence.push({ about, source: f.source, read: f.read });
      if (f.conflict) unsure.push({ about, why: "conflict", say: f.text ?? "The sources disagree.", ...cite(f) });
      if (f.is === "secondhand" || f.via === "secondhand") unsure.push({ about, why: "secondhand", say: "Not read on the company's own page.", ...cite(f) });
      const w = this.worn(f, kind); if (w) unsure.push({ about, why: w, say: w === "old" ? `Last read ${f.read}.` : `Read ${f.read}. The page has changed since, in lines about money, terms or access.`, ...cite(f) });
    };
    const rule = (about: string, f: Fact | undefined) => {
      if (!f || f.is === "not_checked") return void unsure.push({ about, why: "not_checked", say: `Nobody has checked yet ${UNSAID[about] ?? "what is said on this"}.` });
      if (f.is === "no") return void no.push({ about, why: "refused", say: f.text ?? "Not allowed.", ...cite(f) });
      if (f.is === "not_said") return void unsure.push({ about, why: "not_said", say: f.text ?? `${plan.company}'s pages, as far as we read them, don't say ${UNSAID[about] ?? "this"}.`, ...cite(f) });
      weigh(about, f, "rules");
      if (f.is === "limited") conditions(about, f.needs, f);
    };

    if (route.until && now > end(route.until)) no.push({ about: "route", why: "ended", say: `Ended ${route.until}.`, ...cite(route.connect.fact) });
    if (route.from && now < start(route.from)) no.push({ about: "route", why: "not_offered", say: `Starts ${route.from}.` });
    if (route.status) notes.push({ about: "route", why: "condition", say: `This route is a ${route.status}${route.until ? `, to ${route.until}` : ""}.` });

    let model_id: string | null | undefined, model: string | undefined;
    if (need.model) {
      model = this.model(need.model);
      const names = Object.keys(route.models), hit = model && (Object.hasOwn(route.models, model) ? model : names.find((m) => m.replace(snapshot, "") === model));
      if (hit) { model = hit; model_id = route.models[hit]!; if (model_id === null) notes.push({ about: "model", why: "not_checked", say: "The name to ask for is not held. Read it from the company's list." }); weigh("model", plan.models.is === "not_checked" ? { is: "stated", read: this.registry.upstream.read } : plan.models, "models"); }
      else if (plan.models.complete === false && (!model || !plan.models.makers || plan.models.makers.includes(model.split("/")[0]!))) unsure.push({ about: "model", why: "not_checked", say: "Our list of this plan's models is not complete.", ...cite(plan.models) });
      else no.push({ about: "model", why: "not_offered", say: "Not among this route's models.", ...cite(plan.models) });
    }
    for (const e of model ? this.registry.endings ?? [] : []) {
      if (e.model !== model || (e.at !== "maker" && e.at !== plan.id)) continue;
      const gone = e.is === "set" && now > end(e.on), src = { source: e.source, read: e.read }, or = e.instead?.length ? ` The company suggests ${e.instead.map((m) => m.split("/").pop()).join(" or ")}.` : "";
      if (e.at !== "maker") { if (gone && !e.but) no.push({ about: "model", why: "ended", say: `This plan stopped carrying it on ${e.on}.${or}`, ...src }); else if (gone) unsure.push({ about: "model", why: "ending", say: `This plan stopped carrying it on ${e.on}. ${e.but}`, ...src }); else if (e.is === "set") notes.push({ about: "model", why: "ending", say: `Leaves this plan on ${e.on}.${or}`, ...src }); }
      else if (e.is === "set") notes.push({ about: "model", why: "ending", say: gone ? `Its maker stopped serving it on ${e.on}. Others may still carry it.${or}` : `Its maker stops serving it on ${e.on}. A plan may drop it sooner, or keep it.${or}`, ...src });
    }
    if (model && route.leaving?.includes(model)) unsure.push({ about: "model", why: "ending", say: `${this.registry.upstream.source} marks it as leaving, or gone from, this plan. No day is held.`, source: this.registry.upstream.source, read: this.registry.upstream.read });
    if (need.application === "custom") rule("own_software", route.rules?.own_software ?? plan.rules.own_software);
    else if (need.application) {
      const t = route.tools;
      if (t.names?.some((n) => program(n) === program(need.application!))) weigh("tool", t, "rules");
      else if (t.names_complete) no.push({ about: "tool", why: "refused", say: t.text ?? "Not one of its tools.", ...cite(t) });
      else if (t.is === "limited") unsure.push({ about: "tool", why: "condition", code: "tool:on-list", say: this.registry.needs["tool:on-list"]!.say, ...cite(t) });
      else rule("tool", t);
    }
    if (need.unattended) rule("unattended", route.rules?.unattended ?? plan.rules.unattended);
    if (need.business) rule("business", route.rules?.business ?? plan.rules.business);
    if (need.noExtraSpend) {
      const s = route.spending, f = s.fact;
      if (s.at_limit === "unknown") unsure.push({ about: "spending", why: f.is === "not_checked" ? "not_checked" : "not_said", say: f.text ?? "What happens at the limit is not known.", ...cite(f) });
      else if (s.at_limit === "spends" && !s.prevent?.length) no.push({ about: "spending", why: "spends", say: f.text ?? "Goes on to spend more.", ...cite(f) });
      else { weigh("spending", f, "spending"); must_do.push(...(s.prevent ?? [])); }
      conditions("spending", s.needs, f);
    }
    const sizes = route.tiers ? plan.tiers.filter((t) => route.tiers!.includes(t.id)) : plan.tiers;
    if (sizes.length < plan.tiers.length && plan.tiers.some((t) => need.mine?.some((m) => m.tier === t.id)) && !sizes.some((t) => need.mine?.some((m) => m.tier === t.id))) no.push({ about: "plan", why: "not_owned", say: `Only for ${sizes.map((t) => t.name).join(" and ")}.` });
    const tiers = sizes.map((t) => { const mine = need.mine?.find((m) => m.tier === t.id); return { id: t.id, name: t.name, price: t.price, ...(model && t.by_model?.[model] ? { for_model: t.by_model[model] } : {}), ...(mine ? { mine: mine.left === undefined ? {} : { left: mine.left } } : {}) }; });
    const held = tiers.filter((t) => t.mine);
    if (need.onlyMine && !held.length) no.push({ about: "plan", why: "not_owned", say: "Not among the plans the owner pays for." });
    if (need.onlyMine && held.length && held.every((t) => t.mine!.left !== undefined && t.mine!.left <= 0)) no.push({ about: "allowance", why: "used_up", say: "Nothing is left on the owner's own plan." });
    const offers = (plan.offers ?? []).filter((o) => now <= end(o.until) && (!o.from || now >= start(o.from)) && (!o.models || !model || o.models.includes(model)));
    const to_confirm: ToConfirm[] = [], known = (code: string) => !!need.have?.includes(code), wrong = (code: string) => both.has(code) ? "contradicted" as const : need.haveNot?.includes(code) ? "wrong" as const : "not_yet" as const;
    const ASK = { model: "Which model?", application: "Which program will use it?", unattended: "Will it run with nobody there?", business: "Is it for a business?", no_extra_spend: "Must it never spend beyond the plan?" };
    const not_asked = [need.model === undefined && "model", need.application === undefined && "application", need.unattended === undefined && "unattended", need.business === undefined && "business", need.noExtraSpend === undefined && "no_extra_spend"].filter((x): x is keyof typeof ASK => !!x);
    for (const k of not_asked) to_confirm.push({ code: `say:${k}`, kind: "unasked", ask: ASK[k], who: "app", known: "not_yet" });
    for (const r of unsure) if (r.code && r.why === "condition" && !to_confirm.some((c) => c.code === r.code)) { const n = this.registry.needs[r.code]; to_confirm.push({ code: r.code, kind: "condition", ask: n?.ask ?? r.say, who: n?.who ?? "person", known: wrong(r.code) }); }
    for (const s of must_do) if (!known(s.code)) to_confirm.push({ code: s.code, kind: "setting", ask: s.ask, who: s.by === "person" ? "person" : "app", known: wrong(s.code), setting: s });
    if ((!held.length && !known(`own:${plan.id}`)) || both.has(`own:${plan.id}`)) to_confirm.push({ code: `own:${plan.id}`, kind: "plan", ask: `Do you pay for ${plan.name.includes(plan.company) ? "" : `${plan.company} `}${plan.name}?`, who: "person", known: wrong(`own:${plan.id}`) });
    if (held.length && held.every((t) => t.mine!.left !== undefined && t.mine!.left <= 0)) to_confirm.push({ code: `allowance:${plan.id}`, kind: "allowance", ask: `Has ${plan.name}'s allowance started again?`, who: "app", known: "wrong" });
    // What speaks against a use is never dropped because it was misspelt. It isn't known which plan was meant, so it stands in every way.
    const lost = (need.mine ?? []).filter((m) => m.left !== undefined && m.left <= 0 && !this.registry.plans.some((p) => p.tiers.some((t) => t.id === m.tier))).map((m) => ({ code: `unclear:${m.tier}`, ask: `"${m.tier}" is said to have run out, and isn't a plan held here. Which is meant?` }));
    for (const u of [...need.unclear ?? [], ...lost]) if (!to_confirm.some((c) => c.code === u.code)) to_confirm.push({ code: u.code, kind: "unasked", ask: u.ask, who: "app", known: "not_yet" });
    if (!known(`connected:${route.id}`)) to_confirm.push({ code: `connected:${route.id}`, kind: "connection", ask: "Is this route connected, and has it answered a test?", who: "app", known: wrong(`connected:${route.id}`) });
    const sp = route.spending, settled = (sp.prevent ?? []).every((x) => known(x.code)) && (sp.needs ?? []).every(known), oldSpend = !!this.worn(sp.fact, "spending");
    const may_spend_more = sp.at_limit === "unknown" || oldSpend ? "unknown" as const : sp.prevent?.length || sp.needs?.length ? settled ? "no" as const : "unless_set" as const : sp.at_limit === "spends" ? "yes" as const : "no" as const;
    const status = no.length ? "incompatible" as const : unsure.some((r) => r.why !== "condition") ? "uncertain" as const : to_confirm.length ? "requires_configuration" as const : "ready" as const;
    return { route: route.id, plan: plan.id, name: `${plan.name.includes(plan.company) ? "" : `${plan.company} `}${plan.name}: ${route.name}`, verdict: no.length ? "does_not_fit" : unsure.length ? "unsure" : "fits", status, to_confirm, standing: this.standing(plan.id, route.id)!, may_spend_more, not_asked, evidence, no, unsure, notes, must_do, ...(model_id !== undefined ? { model_id } : {}), tiers, offers, proof: route.proof };
  }

  /** How to connect, as data. The app says which hosts it already trusts with a key; any other needs its owner's yes first. */
  connection(routeId: string, trustedHosts: string[] = []) {
    const x = this.route(routeId);
    if (!x) return undefined;
    const { fact, ...how } = x.route.connect;
    return { ...how, settings: x.route.spending.prevent ?? [], steps: x.route.steps, how_known: fact, proof: x.route.proof, hosts_needing_approval: hosts(x.route).filter((h) => !trustedHosts.includes(h)) };
  }

  /** How far to trust what is held on a plan, or on one route of it. */
  standing(planId: string, routeId?: string): Standing | undefined {
    const p = this.registry.plans.find((x) => x.id === planId), r = routeId ? p?.routes.find((x) => x.id === routeId) : undefined;
    if (!p || (routeId && !r)) return undefined;
    const s: Standing = { freshness: "current", old: [], not_known: [], second_hand: [], disputed: [], tried_for_real: r?.proof.state === "tested" };
    const look = (about: string, f: Fact | undefined, kind: string) => {
      if (!f || f.is === "not_checked" || f.is === "not_said") s.not_known.push(about);
      if (f?.is === "secondhand" || f?.via) s.second_hand.push(about);
      if (f?.conflict) s.disputed.push(about);
      if (!f?.read) return;
      if (!s.oldest_read || f.read < s.oldest_read) s.oldest_read = f.read;
      if (this.worn(f, kind)) s.old.push(about);
    };
    look("price", priceOf(p), "price"); look("allowance", p.allowance, "allowance"); look("models", p.models.is === "not_checked" ? { is: "stated", read: this.registry.upstream.read } : p.models, "models"); look("data use", p.data, "data");
    if (p.tiers.some((t) => t.price.secondhand) && !s.second_hand.includes("price")) s.second_hand.push("price");
    if (r) {
      for (const k of ["own_software", "unattended", "business", "sharing"] as const) look(k.replace("_", " "), r.rules?.[k] ?? p.rules[k], "rules");
      look("tools", r.tools, "rules"); look("connection", r.connect.fact, "connect"); look("what happens at the limit", r.spending.fact, "spending");
    }
    if (s.old.length) s.freshness = "old";
    return s;
  }

  /** What changed on or after a day, newest first. The registry carries about the last 90 days. */
  since(day: string) { return this.registry.changes.filter((c) => c.day >= day).reverse(); }

  /** What differs between two tiers, model by model. */
  compare(a: string, b: string) {
    const find = (id: string) => this.registry.plans.flatMap((p) => p.tiers.map((t) => ({ p, t }))).find((x) => x.t.id === id);
    const A = find(a), B = find(b);
    if (!A || !B) return undefined;
    const names = [...new Set([...Object.keys(A.t.by_model ?? {}), ...Object.keys(B.t.by_model ?? {})])].sort();
    const models = names.map((m) => { const x = A.t.by_model?.[m], y = B.t.by_model?.[m]; return { model: m, a: x, b: y, ...(x && y && x.unit === y.unit && x.per === y.per && x.amount ? { times: y.amount / x.amount } : {}) }; });
    return { a: A.t, b: B.t, price_times: A.t.price.amount && B.t.price.amount && A.t.price.currency === B.t.price.currency ? B.t.price.amount / A.t.price.amount : undefined, models, sources: [A.p.by_model_source, B.p.by_model_source].filter((f): f is Fact => !!f), ...(models.length ? {} : { say: "No figures by model are held for these." }) };
  }

  /** Everything about a route that is not known, not read, second-hand, disputed or old. */
  unknowns(routeId: string): Reason[] {
    const x = this.route(routeId);
    if (!x) return [];
    const out: Reason[] = [];
    const look = (about: string, f: Fact | undefined, kind: string) => {
      const c = { ...(f?.source ? { source: f.source } : {}), ...(f?.read ? { read: f.read } : {}) };
      if (!f || f.is === "not_checked") return void out.push({ about, why: "not_checked", say: f?.text ?? "We have not looked." });
      if (f.is === "not_said") out.push({ about, why: "not_said", say: f.text ?? "The company does not say.", ...c });
      if (f.is === "secondhand" || f.via) out.push({ about, why: "secondhand", say: f.text ?? "", ...c });
      if (f.conflict) out.push({ about, why: "conflict", say: f.text ?? "", ...c });
      const w = this.worn(f, kind); if (w) out.push({ about, why: w, say: w === "old" ? `Last read ${f.read}.` : `The page has changed since ${f.read}.`, ...c });
    };
    const { plan: p, route: r } = x;
    for (const k of ["price", "allowance", "resets", "models", "data"] as const) look(k, k === "price" ? priceOf(p) : p[k], k === "resets" ? "allowance" : k);
    for (const k of ["own_software", "unattended", "business", "sharing"] as const) look(k, r.rules?.[k] ?? p.rules[k], "rules");
    look("tools", r.tools, "rules"); look("connect", r.connect.fact, "connect"); look("spending", r.spending.fact, "spending"); look("usage", r.usage, "connect");
    return out;
  }
}

export interface Change { id: string; kind: "added" | "removed" | "price" | "allowance" | "models" | "rules" | "connect" | "spending" | "offers" | "dates" | "words"; path: string; before?: unknown; after?: unknown }
const KIND: Record<string, Change["kind"]> = { price: "price", tiers: "allowance", allowance: "allowance", resets: "allowance", credit_rates: "allowance", models: "models", rules: "rules", tools: "rules", connect: "connect", spending: "spending", offers: "offers", from: "dates", until: "dates", status: "dates", endings: "dates", leaving: "dates" };
/** Changes to what is allowed, how to sign in, where a key goes, what it costs or whether it can spend. The rest are ordinary. */
export const MATERIAL: ReadonlySet<Change["kind"]> = new Set(["removed", "price", "rules", "connect", "spending", "dates"]);
const QUIET = new Set(["read", "source"]);

/** What changed between two registries. Reading a page again without a change is not a change. */
export function diff(before: Registry, after: Registry): Change[] {
  const out: Change[] = [];
  const walk = (id: string, top: string, path: string, a: any, b: any) => {
    if (a === b) return;
    const both = a && b && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b);
    if (both) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!QUIET.has(k)) walk(id, top, `${path}.${k}`, a[k], b[k]); return; }
    const leaf = path.split(".").pop()!;
    const kind = leaf === "text" || leaf === "note" || leaf === "name" || top === "steps" ? "words" : top === "tiers" && path.includes(".price.") ? "price" : KIND[top] ?? "words";
    out.push({ id, kind, path, before: a, after: b });
  };
  // The first registry to hold end dates begins that record: nothing in the market changed that day.
  // An end that had already passed when it was first read here is not news either.
  const had = new Set((before.endings ?? []).map((e) => `${e.model} ${e.at}`)), late = (e: Ending) => e.on < after.built.slice(0, 10) && !had.has(`${e.model} ${e.at}`);
  const ends = (r: Registry, at: string) => before.endings && after.endings ? Object.fromEntries((r.endings ?? []).filter((e) => e.at === at && !late(e)).map((e) => [e.model, { on: e.on, is: e.is }])) : {}, made = [...new Set([...(before.endings ?? []), ...(after.endings ?? [])].filter((e) => e.at === "maker").map((e) => e.model))];
  const index = (r: Registry) => new Map<string, any>([...made.map((m) => [m, { endings: Object.fromEntries(Object.entries(ends(r, "maker")).filter(([k]) => k === m)) }] as const), ...r.plans.map((p) => { const { routes, ...rest } = p; return [p.id, { ...rest, endings: ends(r, p.id), tiers: Object.fromEntries(p.tiers.map((t) => [t.id, t])), offers: Object.fromEntries((p.offers ?? []).map((o) => [o.id, o])) }] as const; }), ...r.plans.flatMap((p) => p.routes.map((x) => [x.id, x] as const))]);
  const A = index(before), B = index(after);
  for (const id of new Set([...A.keys(), ...B.keys()])) {
    const a = A.get(id), b = B.get(id);
    if (!a) out.push({ id, kind: "added", path: "" }); else if (!b) out.push({ id, kind: "removed", path: "" });
    else for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(id, k, k, a[k], b[k]);
  }
  return out;
}

export interface Workflow { id: string; route: string; need: Need }
/** Which of an app's own jobs a new registry touches. The jobs stay on the machine. */
export function affected(before: Registry, after: Registry, flows: Workflow[], now?: Date) {
  const A = new Routes(before, now), B = new Routes(after, now), changes = diff(before, after).filter((c) => c.kind !== "words");
  return flows.flatMap((f) => {
    const a = A.one(f.route, f.need), b = B.one(f.route, f.need), plan = f.route.split("/")[0];
    const model = f.need.model && (B.model(f.need.model) ?? A.model(f.need.model));
    const touching = changes.filter((c) => (c.id === f.route || c.id === plan || c.id === model) && !(c.path.startsWith("endings.") && c.path !== `endings.${model}` && !c.path.startsWith(`endings.${model}.`)) && !((c.path.startsWith("models.") || c.path.includes(".by_model.")) && model && !c.path.includes(model)));
    if (!touching.length && a?.status === b?.status) return [];
    return [{ flow: f.id, route: f.route, before: a?.status ?? "gone" as const, after: b?.status ?? "gone" as const, because: b ? [...b.no, ...b.unsure] : [], changes: touching, others_that_fit: b?.verdict === "fits" ? [] : B.evaluate(f.need).filter((x) => x.verdict === "fits" && x.route !== f.route).map((x) => x.route) }];
  });
}
