// Carries a job on. Given what the owner allows, it picks the way in, and when a plan runs out, a service is busy or a model is gone it
// moves the job to the next way that is allowed. If the owner gave a check, it begins with the smallest model on their list, steps up only when
// the work doesn't pass, and remembers which size each kind of job needs. No AI decides anything here, and nothing is sent to us.
//
// It never does the work itself: the caller's `attempt` does, with the caller's own sign-in or key, which this never sees.
import { nameOf } from "./rules.ts";
import { month, nextMonth, type Row } from "./credits.ts";
import type { Answer, Need, Routes } from "./index.ts";
import { memoryLedger, type Ledger, type State } from "./ledger.ts";
import { left as leastLeft, signal, type Meter, type Signal } from "./signals.ts";

export interface Job {
  id: string;
  /** Models that will do, smallest or cheapest first. It never uses one that isn't here. "program:codex" is Codex with its own usual model; "program:codex:gpt-6-sol" is that model in Codex alone; "openrouter/z-ai/glm-5.4" is that seller alone; "local/qwen3.6:35b" is a model on this machine. */
  models: string[];
  unattended: boolean; business: boolean;
  /** Never spend beyond the plan. True unless it is said to be false. */
  noExtraSpend?: boolean;
  /** Programs that may do it, such as "claude-code". Default: "custom", the caller's own program. */
  programs?: string[];
  /** Tiers the owner pays for, and conditions they have settled, by code. */
  mine: string[]; have?: string[];
  /** Ways in where the company says nothing about a use, and the owner has read that and chosen to go on. By route id. It never opens a way that is refused, or that may spend when it mustn't. */
  accept?: string[];
  /** Sellers of credits that may be used once the plans are out, and the most to spend with each in a month, in US dollars. None unless named here. */
  credits?: Record<string, number>;
  /** Ways in to try first, by route or plan id. */
  prefer?: string[];
  /** What is learnt about model size is kept under this name. Default: the id. */
  kind?: string;
  /** Leave a plan alone once this share or less is left. Default 0.02. */
  keep?: number;
  /** If every way is shut, wait up to this many minutes for the first to open. Default 0. */
  wait?: number;
}
export interface Way { route: string; plan: string; name: string; program: string; model: string; /** The name to ask this route for. */ ask_for: string; /** What the company doesn't say, which the owner accepted. */ accepted?: string[]; left?: number; /** Paid by use: the price, and how much of the owner's own limit is left, in US dollars. */ pays?: { seller: string; row: Row; most: number } }
export interface Shut { route: string; name: string; program: string; model: string; why: string; /** It opens by itself then. */ until?: string; /** Somebody can open it, with this code or by naming the route in `accept`. */ settle?: string; /** Not refused: the company doesn't say, or it isn't certain. */ unsure?: true }
export interface Rung { model: string; /** Left for last, because it failed the check too often on this kind of job. */ skipped?: string; ways: Way[]; shut: Shut[] }
export interface Step { way: Way; went: "passed" | "not_good_enough" | Signal["kind"]; say: string; until?: string; /** The program's own words, when nothing better is known. */ words?: string }
export interface Carried<T> { ok: boolean; why: "done" | "not_good_enough" | "no_way_open" | "nothing_allowed" | "stopped"; say: string; value?: T; way?: Way; steps: Step[]; /** When the first shut way opens again. */ again?: string; shut?: Shut[] }
export interface Hand { try: number; /** Set when an earlier try began the work: what the next one should be told. */ note?: string }
export interface Options<T> {
  ledger?: Ledger; now?: () => number; sleep?: (ms: number) => Promise<void>;
  /** The owner's own judge of the work: true, or what was wrong. Without one, an answer is taken as done. */
  check?: (value: T, way: Way) => Promise<true | string> | true | string;
  /** Stops the job for good. */ signal?: AbortSignal;
  /** Ways the caller can't take are passed over, as if they weren't there. */ only?: (w: Way) => boolean;
  onStep?: (s: Step) => void; onTry?: (w: Way) => void; onWait?: (until: string) => void;
}
const MIN = 6e4, HOUR = 36e5, iso = (n: number) => new Date(n).toISOString();
const tail = (m: string) => m.split("/").pop()!;
const daily = (n: number) => iso(n).slice(0, 10);

/** Why a way can't be used by itself, or what the owner accepted about it. */
export function weigh(a: Answer, job: Pick<Job, "noExtraSpend" | "accept">): { shut: string; settle?: string; unsure?: true } | { accepted: string[] } {
  if (a.no.length) return { shut: a.no[0]!.say };
  const open = a.to_confirm.filter((c) => c.kind !== "connection"); if (open.length) return { shut: open[0]!.ask, settle: open[0]!.code, unsure: true };
  const gaps = a.unsure.filter((u) => u.why !== "condition"); if (!gaps.length) return { accepted: [] };
  const hard = gaps.find((u) => (u.why !== "not_said" && u.why !== "not_checked") || (u.about === "spending" && job.noExtraSpend !== false) || u.about === "model"); if (hard) return { shut: hard.say, unsure: true };
  return job.accept?.includes(a.route) ? { accepted: gaps.map((u) => u.say) } : { shut: gaps[0]!.say, settle: `accept:${a.route}`, unsure: true };
}
/** Which model to begin with: past those that passed fewer than one in three of their last tries, though each gets another go every tenth run. */
function skipped(s: State, kind: string, model: string): string | undefined {
  const k = s.kinds[kind], t = k?.models[model]; if (!k || !t) return undefined; const l = t.last.slice(-6), won = l.reduce((a, b) => a + b, 0);
  return l.length >= 3 && won / l.length < 1 / 3 && k.runs - t.run < 10 ? `It passed ${won} of its last ${l.length} on this kind of job.` : undefined;
}
/** Everything the job could use now, model by model, and why the rest is shut. Nothing is run. */
export function ladder(r: Routes, job: Job, ledger: Ledger = memoryLedger(), now = Date.now()): Rung[] {
  const s = ledger.read(), kind = job.kind ?? job.id, keep = job.keep ?? 0.02, last = job.models.length - 1;
  const isOut = (key: string) => { const o = s.out[key]; return o && Date.parse(o.until) > now ? o : undefined; };
  const rungs = job.models.map((said, i): Rung => {
    const only = /^program:([\w-]+)(?::(.+))?$/.exec(said), wanted = only ? only[2] ?? "" : said, seller = Object.keys(r.credits?.sellers ?? {}).find((x) => wanted.startsWith(`${x}/`) && !r.model(wanted)), asked = seller && wanted.slice(seller.length + 1), named = seller && Object.entries(r.credits!.sellers[seller]!.models).find(([m, row]) => row[0] === asked || m === asked)?.[0];
    const model = wanted ? named ?? r.model(wanted) ?? wanted : `${nameOf(only![1]!)}'s usual model`, ways: Way[] = [], shut: Shut[] = [];
    // A model on the owner's own machine: nothing to run out, no rule to break and nothing to pay.
    if (wanted.startsWith("local/")) { const o = isOut(`local ${wanted}`); return { model: wanted, ways: o ? [] : [{ route: "local", plan: "local", name: "your own machine", program: "local", model: wanted, ask_for: wanted.slice(6) }], shut: o ? [{ route: "local", name: "your own machine", program: "local", model: wanted, why: OUT[o.why] ?? "It is out for now.", until: o.until }] : [] }; }
    if (only && !wanted && only[1] === "opencode") shut.push({ route: "opencode", name: "OpenCode", program: "opencode", model, why: "It needs to know which model, such as: opencode with glm-5.4." });
    else if (!seller) for (const program of only ? [only[1]!] : job.programs ?? ["custom"]) {
      const need: Need = { ...(wanted ? { model } : {}), application: program, unattended: job.unattended, business: job.business, noExtraSpend: job.noExtraSpend !== false, mine: job.mine.map((tier) => ({ tier })), onlyMine: true, have: [...(job.have ?? []), ...(job.unattended ? [] : ["person:present"]), ...(job.business ? [] : ["use:personal"])] };
      for (const a of r.evaluate(need)) {
        const base = { route: a.route, name: a.name, program, model }, w = weigh(wanted ? a : { ...a, to_confirm: a.to_confirm.filter((y) => y.code !== "say:model") }, job); if (a.no.some((n) => n.why === "not_owned" || (n.about === "model" && n.why === "not_offered") || n.about === "tool")) continue;
        if ("shut" in w) { shut.push({ ...base, why: w.shut, ...(w.settle ? { settle: w.settle } : {}), ...(w.unsure ? { unsure: true as const } : {}) }); continue; }
        if (wanted && !a.model_id) { shut.push({ ...base, why: "The name to ask for isn't held." }); continue; }
        const o = isOut(a.plan) ?? isOut(`${a.plan} ${model}`) ?? isOut(a.route) ?? isOut(`${a.route} ${model}`), l = s.left[a.plan] && leastLeft(s.left[a.plan]!.meters, now);
        if (o) { shut.push({ ...base, why: OUT[o.why] ?? "It is out for now.", until: o.until }); continue; }
        if (saysNo(s, a.plan, now)) { shut.push({ ...base, why: "The company says it can't be used just now." }); continue; }
        if (l && l.left <= keep && l.resets && Date.parse(l.resets) > now) { shut.push({ ...base, why: `Only ${Math.round(l.left * 100)}% of its ${l.window} is left.`, until: l.resets }); continue; }
        ways.push({ ...base, plan: a.plan, ask_for: a.model_id ?? "", ...(w.accepted.length ? { accepted: w.accepted } : {}), ...(l ? { left: l.left } : {}) });
      }
    }
    // By credit: only sellers the owner named, only within what they said, and only through a program that can be watched while it spends.
    for (const [id, most] of Object.entries(job.credits ?? {})) { if (!wanted || (seller && seller !== id)) continue; const s_ = r.credits?.sellers[id], row = s_?.models[model], plan = `credits/${id}`, name = `${s_?.name ?? id}, by credit`; if (!row) { if (seller) shut.push({ route: plan, name, program: "opencode", model, why: "It isn't known to sell this model." }); continue; }
      const used = s.spent[id]?.[month(now)] ?? 0, rest = Math.round((most - used) * 1e4) / 1e4; const mayBe = only ? [only[1]!] : job.programs ?? ["custom"]; for (const program of mayBe.includes("custom") ? ["custom"] : (BY_CREDIT[id] ?? ["opencode"]).filter((p) => mayBe.includes(p))) { const base = { route: plan, name, program, model }, o = isOut(plan) ?? isOut(`${plan} ${model}`);
        if (rest < 0.01) shut.push({ ...base, why: `Your limit of $${most} for this month is spent.`, until: nextMonth(now) }); else if (o) shut.push({ ...base, why: OUT[o.why] ?? "It is out for now.", until: o.until }); else ways.push({ ...base, plan, ask_for: row[0], pays: { seller: id, row, most: rest } }); } }
    const pick = (w: Way) => { const n = (job.prefer ?? []).findIndex((p) => p === w.route || p === w.plan); return n < 0 ? 99 : n; }, own = (w: Way) => Number(!w.route.endsWith(`/${w.program}`));
    ways.sort((a, b) => Number(!!a.pays) - Number(!!b.pays) || pick(a) - pick(b) || Number(!!a.accepted) - Number(!!b.accepted) || (b.left ?? 0.5) - (a.left ?? 0.5) || own(a) - own(b) || a.route.localeCompare(b.route));
    const why = i < last ? skipped(s, kind, model) : undefined; return { model, ways, shut, ...(why ? { skipped: why } : {}) };
  });
  return [...rungs.filter((x) => !x.skipped), ...rungs.filter((x) => x.skipped)];
}
/** Sellers whose own program can spend their credit. The rest go through OpenCode, which can sign in to all of them. */
const BY_CREDIT: Record<string, string[]> = { anthropic: ["claude-code", "opencode"], openai: ["codex", "opencode"] };
const OUT: Record<string, string> = { limit: "Its allowance is used up.", busy: "It was busy.", sign_in: "It needs you to sign in again.", pay: "It asks for payment.", no_model: "It no longer has the model.", refused: "It refused.", stalled: "It stopped answering." };
/** How long a way stays shut, and what is shut: the plan, the way in, or only this model on it. */
export function shutFor(w: Pick<Way, "plan" | "route" | "model">, x: Signal, now: number): { key: string; until: string; guessed?: true } {
  const said = x.until && Date.parse(x.until) > now ? x.until : undefined, key = x.kind === "limit" || x.kind === "pay" || x.kind === "busy" ? x.model_only ? `${w.plan} ${w.model}` : w.plan : x.kind === "no_model" ? `${w.route} ${w.model}` : w.route;
  if (w.plan === "local") return { key: `local ${w.model}`, guessed: true, until: iso(now + 10 * MIN) };
  return said ? { key, until: said } : { key, guessed: true, until: iso(now + ({ limit: HOUR, busy: 5 * MIN, stalled: 30 * MIN, no_model: 24 * HOUR } as Record<string, number>)[x.kind]! || now + 6 * HOUR) };
}

const began = (e: unknown, note?: string) => e instanceof Trouble && !e.began ? note : "Another AI began this and had to stop part of the way through. Look at what is already done before you go on, and don't do it twice.";
/** Does the job, moving it on for as long as another allowed way is open. */
export async function carry<T>(r: Routes | (() => Routes), job: Job, attempt: (w: Way, h: Hand) => Promise<T>, o: Options<T> = {}): Promise<Carried<T>> {
  const routes = typeof r === "function" ? r : () => r, ledger = o.ledger ?? memoryLedger(), now = o.now ?? Date.now, sleep = o.sleep ?? ((ms) => new Promise<void>((f) => { const end = () => { clearTimeout(t); o.signal?.removeEventListener("abort", end); f(); }, t = setTimeout(end, Math.min(ms, 2 ** 31 - 1)); o.signal?.addEventListener("abort", end, { once: true }); })), kind = job.kind ?? job.id, steps: Step[] = [], odd = new Set<string>(), failed = new Set<string>(), soon = new Set<string>(), stop = now() + (job.wait ?? 0) * MIN;
  if (!job.models.length) throw new Error(`The job "${job.id}" names no model.`);
  if (o.check) ledger.change((s) => { (s.kinds[kind] ??= { runs: 0, models: {} }).runs++; });
  const seen = (w: Way, what: "answered" | "limits" | "troubles") => (s: State) => { const d = daily(now()), x = s.seen[w.route] ??= { answered: 0, limits: 0, troubles: 0, first: d, last: d }; x[what]++; x.last = d; };
  let note: string | undefined, best: { value: T; way: Way } | undefined;
  const told = (s: Step) => { steps.push(s); o.onStep?.(s); };
  for (let n = 1; n <= 24; n++) {
    if (o.signal?.aborted) return { ok: false, why: "stopped", say: "Stopped, as you asked.", steps };
    const all = ladder(routes(), job, ledger, now()).map((g) => o.only ? { ...g, ways: g.ways.filter(o.only) } : g), can = (paid: boolean) => all.filter((x) => !failed.has(x.model)).flatMap((x) => x.ways).find((w) => !odd.has(w.program) && !!w.pays === paid),
      // What is already paid for comes first, whichever model on the list it has. Credits are for when no plan is open.
      way = can(false) ?? can(true);
    if (!way) {
      const shut = all.filter((x) => !failed.has(x.model)).flatMap((x) => x.shut), again = shut.flatMap((x) => x.until ?? []).sort()[0];
      if (again && Date.parse(again) <= stop) { o.onWait?.(again); await sleep(Math.max(1000, Date.parse(again) - now() + 1000)); continue; }
      if (best) return { ok: false, why: "not_good_enough", say: again ? "What could be used now didn't pass your check, and the rest is shut for now." : "Every model that could be used was tried, and none passed your check.", value: best.value, way: best.way, steps, ...(again ? { again, shut } : {}) };
      if (!again && odd.size) return { ok: false, why: "stopped", say: "It stopped there, and nothing else you allow could take it on.", steps, shut };
      return again ? { ok: false, why: "no_way_open", say: "Every way that is allowed is shut for now.", steps, again, shut } : { ok: false, why: "nothing_allowed", say: "None of the plans named may be used for this job as it is described.", steps, shut };
    }
    o.onTry?.(way);
    let value: T;
    try { value = await attempt(way, { try: n, ...(note ? { note } : {}) }); }
    catch (e) {
      const x: Signal = e instanceof Trouble ? e.signal : signal(e, now()), short = x.kind === "busy" && (!x.until || Date.parse(x.until) - now() <= MIN);
      ledger.change(seen(way, x.kind === "limit" ? "limits" : "troubles"));
      // Its own fault, or one we can't name: another plan would only be spent on the same.
      // A failure we can't name may be one program's own trouble: a different program gets one go, and then it stops.
      if (x.kind === "failed" && !o.signal?.aborted && !odd.size && all.some((g) => !failed.has(g.model) && g.ways.some((w) => w.program !== way.program))) { odd.add(way.program); told({ way, went: "failed", say: x.say, ...(x.words ? { words: x.words } : {}) }); note = began(e, note); continue; }
      if (x.kind === "bad_request" || x.kind === "failed") { told({ way, went: x.kind, say: x.say, ...(x.words ? { words: x.words } : {}) }); return { ok: false, why: "stopped", say: o.signal?.aborted ? "Stopped, as you asked." : x.kind === "failed" ? "It stopped there, so that no more of your plans is used on something that needs a look." : `${x.say}. Another plan would most likely do the same, so none was used up on it.`, way, steps }; }
      // A short rush gets one more go in the same place.
      if (short && !soon.has(way.plan)) { soon.add(way.plan); const ms = x.until ? Math.max(1000, Date.parse(x.until) - now()) : 5000; told({ way, went: "busy", say: "Busy. One more try in a moment." }); await sleep(ms); continue; }
      const s = shutFor(way, x, now()); ledger.change((l) => { l.out[s.key] = { until: s.until, why: x.kind, ...(s.guessed ? { guessed: true as const } : {}) }; });
      note = began(e, note);
      told({ way, went: x.kind, say: x.say, ...(s.guessed ? {} : { until: s.until }) }); continue;
    }
    ledger.change((s) => { seen(way, "answered")(s); for (const k of [way.plan, `${way.plan} ${way.model}`, way.route, `${way.route} ${way.model}`]) delete s.out[k]; });
    const good = o.check ? await o.check(value, way) : true;
    if (o.check) ledger.change((s) => { const k = s.kinds[kind] ??= { runs: 1, models: {} }, t = k.models[way.model] ??= { last: [], run: 0 }; t.last = [...t.last, good === true ? 1 : 0].slice(-10); t.run = k.runs; });
    if (good === true) { told({ way, went: "passed", say: o.check ? "It passed your check." : "Done." }); return { ok: true, why: "done", say: `Done by ${tail(way.model)}, on ${way.name}.`, value, way, steps }; }
    failed.add(way.model); best = { value, way }; note = `An earlier try at this didn't pass its check. Look at what is there and put it right.${good ? ` The check said:\n${good.slice(-4000)}` : ""}`;
    told({ way, went: "not_good_enough", say: "It didn't pass your check." });
  }
  return { ok: false, why: "stopped", say: "It was tried 24 times, which is enough.", steps };
}
/** Thrown by an attempt that already knows what went wrong. `began`: false if no work was done. */
export class Trouble extends Error { signal: Signal; began: boolean; constructor(s: Signal, began = true) { super(s.say); this.signal = s; this.began = began; } }
/** Remembers what is left of a plan, from anything `meters` can read. */
export const noteLeft = (l: Ledger, plan: string, m: Meter[], now = Date.now(), may?: boolean) => { if (m.length || may !== undefined) l.change((s) => { s.left[plan] = { meters: m, at: iso(now), ...(may === undefined ? {} : { may }) }; const x = leastLeft(m, now), o = s.out[plan]; if (o?.why === "limit" && (may === true || (may === undefined && o.guessed && x && x.left > 0.02))) delete s.out[plan]; }); };
/** What a company said within the last ten minutes: that its plan can't be used now. */
const saysNo = (s: State, plan: string, now: number) => s.left[plan]?.may === false && now - Date.parse(s.left[plan]!.at) < 10 * MIN;
