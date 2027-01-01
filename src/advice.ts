// What somebody could do better with the AI they already have, worked out from what was seen on their machine and what the companies publish.
// Plain sums, no AI. Each line says what it rests on, and nothing is said where too little was seen. It only speaks of plans they hold, and takes no side between companies.
import { day } from "./labels.ts";
import { and, heldPlans } from "./short.ts";
import type { Plan, Routes, Tier } from "./index.ts";
import { paceOf, span, type Meter } from "./signals.ts";

/** One look at how much of a window was used, from 0 to 1. Times are in milliseconds. */
export interface Reading { t: number; plan: string; window: string; used: number; resets?: number }
/** A moment when a plan stopped the work: out of allowance, or the service was too busy. */
export interface Hit { t: number; plan: string; why: "limit" | "busy" }
export type AdviceKind = "pace" | "unused" | "hours" | "offer" | "runs_out" | "busy" | "smaller" | "hardly_used";
export interface Advice { kind: AdviceKind; plan: string; name: string; say: string; do?: string; rests_on: string; source?: string; read?: string; until?: string }
export interface Known { readings?: Reading[]; hits?: Hit[]; left?: Record<string, { meters: Meter[]; at: string }>; /** Kinds the owner doesn't want to hear. */ off?: string[]; /** Something is set to go on already when one runs out. */ goes_on?: boolean }
/** What each kind is, for the list where they can be turned off. */
export const KINDS: Record<AdviceKind, string> = { pace: "a plan that will run out before it starts again, at the pace so far", unused: "much of a week or a month that is about to end unused", hours: "hours in which a plan counts more, or less", offer: "an offer on a plan you hold, and when it ends", runs_out: "a plan that keeps running out, and when", busy: "hours in which a company is often too busy", smaller: "a smaller size that would have been enough", hardly_used: "a plan you pay for and hardly use" };

const MIN = 6e4, HOUR = 36e5, DAY = 864e5, WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], pct = (n: number) => `${Math.round(n * 100)}%`;
const two = (n: number) => String(n).padStart(2, "0"), hm = (t: number) => { const d = new Date(t); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
/** A moment, in this machine's own time. Rounded where it is only a forecast. */
export const at = (t: number, now: number, about = false): string => { if (about) t = Math.round(t / (30 * MIN)) * 30 * MIN; const d = new Date(t), days = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY), h = `${about ? "about " : ""}${hm(t)}`; return days === 0 ? `at ${h} today` : days === 1 ? `at ${h} tomorrow` : days > 1 && days < 7 ? `on ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getDay()]} at ${h}` : `on ${day(`${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`).replace(/ 20\d\d$/, "")}`; };
const theWindow = (w: string, name: string) => w === "week" ? `this week of ${name}` : w === "month" ? `this month of ${name}` : `these ${w} of ${name}`;

/** The hours a company calls busy, "Mon-Fri 06:00-10:00" in UTC, or several with commas between, as moments: the ones that hold now or come next. */
export function peak(words: string, now: number): { from: number; to: number; now: boolean } | undefined {
  if (words.includes(",")) return words.split(/,\s*/).map((w) => peak(w, now)).filter((x) => x !== undefined).sort((x, y) => x.to - y.to)[0]; const m = /^(\w{3})-(\w{3}) (\d\d):(\d\d)-(\d\d):(\d\d)$/.exec(words); if (!m) return undefined; const a = WEEKDAY.indexOf(m[1]!), b = WEEKDAY.indexOf(m[2]!); if (a < 0 || b < 0) return undefined;
  const mid = new Date(now); mid.setUTCHours(0, 0, 0, 0); for (let i = -1; i < 8; i++) { const d = mid.getTime() + i * DAY, w = new Date(d).getUTCDay(), on = a <= b ? w >= a && w <= b : w >= a || w <= b, from = d + Number(m[3]) * HOUR + Number(m[4]) * MIN; let to = d + Number(m[5]) * HOUR + Number(m[6]) * MIN; if (to <= from) to += DAY; if (on && to > now) return { from, to, now: from <= now }; } return undefined;
}
/** Each window that has ended, with the most that was seen used in it. */
export function whole(readings: Reading[], now: number): { plan: string; window: string; ends: number; most: number; looks: number }[] {
  const by = new Map<string, { plan: string; window: string; ends: number; most: number; looks: number }>();
  for (const x of readings) { if (!x.resets || x.resets > now) continue; const k = `${x.plan} ${x.window} ${Math.round(x.resets / (20 * MIN))}`, near = by.get(k) ?? by.get(`${x.plan} ${x.window} ${Math.round(x.resets / (20 * MIN)) - 1}`), o = near ?? { plan: x.plan, window: x.window, ends: x.resets, most: 0, looks: 0 }; o.most = Math.max(o.most, x.used); o.looks++; if (!near) by.set(k, o); }
  return [...by.values()].sort((a, b) => a.ends - b.ends);
}
/** The hours of the day in which most of some moments fell, if they do gather: at least two thirds within four hours. */
export function gathers(times: number[]): { from: number; to: number; n: number } | undefined {
  if (times.length < 4) return undefined; const h = times.map((t) => new Date(t).getHours()); let best = { from: 0, to: 4, n: 0 }; for (let f = 0; f < 24; f++) { const n = h.filter((x) => (x - f + 24) % 24 < 4).length; if (n > best.n) best = { from: f, to: (f + 4) % 24, n }; }
  const days = new Set(times.map((t) => new Date(t).toDateString())).size; return best.n >= times.length * 2 / 3 && days >= 3 ? best : undefined;
}

export function advise(r: Routes, tiers: string[], k: Known = {}): Advice[] {
  const now = r.today(), out: Advice[] = [], held = heldPlans(r, tiers).map((h) => ({ ...h, p: r.registry.plans.find((x) => x.id === h.plan)!, tier: undefined as Tier | undefined })); for (const h of held) h.tier = h.p.tiers.find((t) => h.tiers?.includes(t.id));
  const fresh = (id: string, m: Meter) => { const l = k.left?.[id]; return !!l && now - Date.parse(l.at) < Math.min(6 * HOUR, (span(m.window) ?? 0) / 4); }, since = (l: { t: number }[]) => { const f = Math.min(...l.map((x) => x.t)); return day(new Date(f).toISOString().slice(0, 10)); };
  /** Others they hold that still have room, for work that can go there. */
  const room = (not: string) => held.filter((h) => h.plan !== not).flatMap((h) => { const l = k.left?.[h.plan]; if (!l || now - Date.parse(l.at) > 6 * HOUR) return []; const live = l.meters.map((m) => m.resets && Date.parse(m.resets) <= now ? 1 : 1 - m.used); return live.length && Math.min(...live) >= 0.3 ? [`${h.name} has ${pct(Math.min(...live))} left`] : []; });

  for (const h of held) {
    const meters = k.left?.[h.plan]?.meters ?? [], mine = (k.readings ?? []).filter((x) => x.plan === h.plan && x.t <= now), ended = whole(mine, now), put = (a: Omit<Advice, "plan" | "name">) => out.push({ plan: h.plan, name: h.name, ...a });
    // 1. The pace. The longest window that won't last is what matters: a new five hours comes soon by itself.
    const paced = paceOf(meters.filter((m) => fresh(h.plan, m)), now);
    if (paced) { const others = room(h.plan); put({ kind: "pace", say: `At the pace so far, ${theWindow(paced.m.window, h.name)} will be used up ${at(paced.out_at, now, true)}. It starts again ${at(paced.end, now)}.`, do: others.length ? `Some of the work could go elsewhere: ${and(others)}. To move it, in its folder: routes move.` : "A smaller model for the lighter work makes it last longer.", rests_on: `${pct(paced.m.used)} used since it began`, until: new Date(paced.end).toISOString() }); }
    // 2. What will go unused.
    const idle = meters.flatMap((m) => { const len = span(m.window), end = m.resets ? Date.parse(m.resets) : NaN; return len && len >= 3 * DAY && end > now && end - now <= len * 0.25 && 1 - m.used >= 0.4 && now - Date.parse(k.left![h.plan]!.at) < DAY ? [{ m, end }] : []; }).sort((a, b) => a.m.used - b.m.used)[0];
    if (idle) put({ kind: "unused", say: `${pct(1 - idle.m.used)} of ${theWindow(idle.m.window, h.name)} is still unused, and it starts again ${at(idle.end, now)}.`, do: "A good moment for the long jobs you have put off.", rests_on: "What its own program last said here", until: new Date(idle.end).toISOString() });
    // 3. Hours in which it counts more, or less.
    const q = (h.p.allowance as Plan["allowance"] & { quiet_hours?: { multiplier: number; peak_utc: string; only?: string[] } }).quiet_hours, busy = q && peak(q.peak_utc, now); if (q && busy) { const what = q.only?.length ? and(q.only.map((m) => m.split("/").pop()!)) : "all use", many = (q.only?.length ?? 0) > 1, less = q.multiplier === 0.5 ? "half" : `${Math.round((1 - q.multiplier) * 100)}% less`; put({ kind: "hours", say: busy.now ? `${h.name} is in its busy hours, until ${hm(busy.to)}. After that, ${what} ${many ? "count" : "counts"} ${less}.` : `On ${h.name}, ${what} ${many ? "count" : "counts"} ${less} now. The next busy hours begin ${at(busy.from, now)}, until ${hm(busy.to)}.`, ...(busy.now ? { do: "A long job that can wait costs less later." } : { do: "This is the time for a long job." }), rests_on: `${h.p.company}'s own page`, ...(h.p.allowance.source ? { source: h.p.allowance.source } : {}), ...(h.p.allowance.read ? { read: h.p.allowance.read } : {}), until: new Date(busy.now ? busy.to : busy.from).toISOString() }); }
    // 4. Offers on what they hold.
    for (const o of h.p.offers ?? []) { const end = Date.parse(o.until.length === 10 ? `${o.until}T23:59:59Z` : o.until); if (end < now || (o.from && Date.parse(o.from) > now)) continue; put({ kind: "offer", say: `${h.name}: ${o.text} It ends ${at(end, now)}.`, rests_on: `${h.p.company}'s own page`, source: o.source, read: o.read, until: new Date(end).toISOString() }); }
    // 5. It keeps running out, or the company is often too busy.
    const month = (why: Hit["why"]) => (k.hits ?? []).filter((x) => x.plan === h.plan && x.why === why && x.t > now - 28 * DAY && x.t <= now), hits = month("limit"), rush = month("busy");
    if (hits.length >= 3) { const g = gathers(hits.map((x) => x.t)); put({ kind: "runs_out", say: `${h.name} ran out ${hits.length} times in the last four weeks${g ? `, mostly between ${two(g.from)}:00 and ${two(g.to)}:00` : ""}.`, ...(k.goes_on ? {} : { do: "Say what should go on when that happens: routes rules new" }), rests_on: `What was seen on this machine since ${since(hits)}` }); }
    if (rush.length >= 6) { const g = gathers(rush.map((x) => x.t)); if (g) put({ kind: "busy", say: `${h.name} was too busy ${rush.length} times in the last four weeks, mostly between ${two(g.from)}:00 and ${two(g.to)}:00.`, do: "Long jobs may run more smoothly outside those hours.", rests_on: `What was seen on this machine since ${since(rush)}` }); }
    // 6. Is the size right? Only from whole weeks or months that were seen, and only where the company says how its sizes compare.
    const half = (h.p.offers ?? []).filter((o) => o.multiplier !== undefined && o.multiplier !== 1), odd = (x: { window: string; ends: number }) => half.some((o) => x.ends > (o.from ? Date.parse(o.from) : 0) && x.ends - span(x.window)! < Date.parse(o.until) + DAY); // Weeks in which use counted for less say nothing of an ordinary one.
    const long = ended.filter((x) => (span(x.window) ?? 0) >= 6 * DAY && !odd(x)), weeks = long.filter((x) => x.window === "week" || x.window === "7 days"), enough = weeks.length >= 3 ? weeks : long.filter((x) => x.window === "month").length >= 2 ? long.filter((x) => x.window === "month") : []; const t = h.tier; if (!enough.length || !t || t.price.amount === null || hits.length) continue; const last = enough.slice(-6), most = Math.max(...last.map((x) => x.most)), unit = enough[0]!.window === "month" ? "month" : "week", rests = `${last.length} whole ${unit}s seen on this machine. Use in its chat app counts too, but is only seen when a program here looks`;
    if (most <= 0.05) { put({ kind: "hardly_used", say: `In ${last.length} ${unit}s, no more than ${pct(most)} of ${h.name} was used. It costs $${t.price.amount} a ${t.price.per}.`, rests_on: rests }); continue; }
    const size = (x: Tier) => x.allowance && typeof x.allowance.amount === "number" && ["relative", "exact"].includes(x.allowance.amount_is) ? x.allowance : undefined, own = size(t); if (!own) continue;
    const fits = h.p.tiers.flatMap((x) => { const a = size(x); if (!a || a.unit !== own.unit || x.price.amount === null || x.price.per !== t.price.per || x.price.currency !== t.price.currency || x.price.amount >= t.price.amount! || a.amount! >= own.amount!) return []; const n = own.amount! / a.amount!, names = a.windows.map((w) => String(w.name)); const seen = names.map((w) => ended.filter((y) => y.window === w || (w === "week" && y.window === "7 days")).slice(-60)); return seen.every((l) => l.length >= 2 && Math.max(...l.map((y) => y.most)) * n <= 0.8) ? [{ x, share: most * n }] : []; }).sort((a, b) => a.x.price.amount! - b.x.price.amount!)[0];
    if (fits) put({ kind: "smaller", say: `${fits.x.name}, at $${fits.x.price.amount} a ${t.price.per} in place of $${t.price.amount}, would have been enough: your fullest ${unit} of ${h.name} comes to ${pct(fits.share)} of it.`, do: "Look first at which models the smaller size has.", rests_on: `${rests}. How the sizes compare is ${h.p.company}'s own word`, ...(h.p.price.source ? { source: h.p.price.source } : {}), ...(h.p.price.read ? { read: h.p.price.read } : {}) });
  }
  const ORDER: AdviceKind[] = ["pace", "hours", "unused", "offer", "runs_out", "busy", "smaller", "hardly_used"]; return out.filter((a) => !k.off?.includes(a.kind)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (a.until ?? "9").localeCompare(b.until ?? "9") || a.name.localeCompare(b.name));
}
