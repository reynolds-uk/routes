// The questions people really ask of AI plans, each answered across every plan held: a page for people and for search, and the same as plain words for an AI.
// Nothing is judged here. Each line is what the company says, where, and the day it was read; a silence is told as a silence.
import type { Plan, Routes } from "../src/index.ts";
import { cite, day, esc } from "../site/view.js";

export type Is = "yes" | "limited" | "no" | "not_said" | "not_checked";
interface Say { way: string; text: string; source?: string; read?: string; changed: boolean }
export interface Entry { plan: Plan; is: Is; says: Say[] }
export interface Rule { id: string; ask: string; title: string; about: (n: number) => string; lead: string; short: string; words: Record<Is, string>; of: (p: Plan, r: Routes) => Entry }

const RANK: Is[] = ["yes", "limited", "no", "not_said", "not_checked"], known = (is: string | undefined): Is => RANK.includes(is as Is) ? is as Is : "not_checked";
const changed = (r: Routes, f: any) => { const l = f?.source ? r.registry.looks?.[f.source] : undefined; return !!l?.doubt && l.doubt >= f.read; };
const say = (r: Routes, way: string, f: any, text = f?.text): Say => ({ way, text: text ?? "", ...(f?.source?.startsWith("https://") ? { source: f.source, read: f.read } : {}), changed: changed(r, f) });
/** One plan's answer. Where its ways in differ, each is told, and the plan as a whole is "with conditions". */
function gather(p: Plan, r: Routes, pick: (x: Plan["routes"][number]) => { is: Is; f: any; text?: string }): Entry {
  const all = p.routes.map((x) => ({ x, ...pick(x) })), same = all.every((a) => a.is === all[0]!.is && a.f === all[0]!.f), kinds = new Set(all.map((a) => a.is));
  return { plan: p, is: kinds.size === 1 ? all[0]!.is : kinds.has("yes") || kinds.has("limited") ? "limited" : "not_said", says: (same ? all.slice(0, 1) : all).map((a) => say(r, same ? "" : `${a.x.name}: ${{ yes: "yes", limited: "with conditions", no: "no", not_said: "they don't say", not_checked: "not checked" }[a.is]}`, a.f, a.text)) };
}
const rule = (k: "own_software" | "unattended" | "business" | "sharing") => (p: Plan, r: Routes) => gather(p, r, (x) => { const f = x.rules?.[k] ?? p.rules[k]; return { is: known(f?.is), f }; });
const ALLOW: Record<Is, string> = { yes: "Yes", limited: "With conditions", no: "No", not_said: "They don't say", not_checked: "We haven't checked" };

export const RULES: Rule[] = [
  { id: "unattended", ask: "Which AI plans can run with nobody there?", title: "Which AI plans can run overnight, with nobody there?", short: "Nobody there", lead: "A nightly job, a script or an agent left alone. Some companies allow it on a monthly plan, some forbid it, and many don't say.", about: (n) => `Unattended and overnight use on ${n} AI subscriptions: what each company allows, with the source and the day it was read.`, words: ALLOW, of: rule("unattended") },
  { id: "own-software", ask: "Which AI plans can your own software use?", title: "Which AI subscriptions can your own software use?", short: "Your own software", lead: "Most monthly plans are meant for the company's own app. A few let a program of yours use them, or some other tools.", about: (n) => `Using a monthly AI plan from your own code instead of an API key: what ${n} plans allow, each with its source and the day it was read.`, words: ALLOW, of: rule("own_software") },
  { id: "business", ask: "Which AI plans can you use for a business?", title: "Which personal AI plans can you use for work or a business?", short: "For a business", lead: "Few personal plans say plainly whether you may use them for work. Where a company is silent, that is what it says here.", about: (n) => `Business and work use on ${n} AI subscriptions: who allows it, who forbids it and who doesn't say, each with its source.`, words: ALLOW, of: rule("business") },
  { id: "sharing", ask: "Which AI plans can you share?", title: "Can you share an AI subscription? What each plan says", short: "Shared with others", lead: "One account, more than one person. Nearly every company that answers says no.", about: (n) => `Sharing one account on ${n} AI plans: what each company says, with the source and the day it was read.`, words: ALLOW, of: rule("sharing") },
  { id: "at-the-limit", ask: "What happens when an AI plan runs out?", title: "What happens at the limit of an AI plan: does it stop, or charge you?", short: "At the limit", lead: "Some plans stop until the limit starts again. Others go on and charge you, unless a setting stops them.", about: (n) => `Which of ${n} AI plans stop at their limit and which can charge more, with the setting that prevents it and the source.`, words: { yes: "It stops", limited: "It depends on a setting", no: "It can charge you more", not_said: "Not known", not_checked: "We haven't checked" },
    of: (p, r) => { const e = gather(p, r, (x) => { const at = r.one(x.id, {})!.may_spend_more, stop = x.spending.prevent?.[0]; return { is: ({ no: "yes", unless_set: "limited", yes: "no" } as Record<string, Is>)[at] ?? "not_said", f: x.spending.fact, text: [x.spending.fact?.text, stop ? `To prevent it, set ${stop.setting} to ${stop.value}.` : ""].filter(Boolean).join(" ") }; }); for (const s of e.says) s.way = s.way.replace(/: yes$/, ": it stops").replace(/: with conditions$/, ": it depends on a setting").replace(/: no$/, ": it can charge you more").replace(/: they don't say$/, ": not known"); return e; } },
  { id: "your-data", ask: "What do AI plans do with what you send?", title: "What AI plans do with your data: training, storage and settings", short: "Your data", lead: "Whether a company keeps what you send, and may train on it. This is what its pages say, and not a judgement.", about: (n) => `Training and storage on ${n} AI subscriptions: what each company says it does with your prompts and code, with the source.`, words: { yes: "What they say", limited: "Told by somebody else", no: "No", not_said: "They don't say", not_checked: "We haven't checked" },
    of: (p, r) => ({ plan: p, is: ({ stated: "yes", yes: "yes", secondhand: "limited", not_said: "not_said" } as Record<string, Is>)[(p.data as any)?.is] ?? "not_checked", says: [say(r, "", p.data)] }) },
];
export const entries = (q: Rule, r: Routes, nameOf: (p: Plan) => string) => r.registry.plans.map((p) => q.of(p, r)).sort((a, b) => RANK.indexOf(a.is) - RANK.indexOf(b.is) || nameOf(a.plan).localeCompare(nameOf(b.plan)));
const groups = (l: Entry[]) => RANK.map((is) => [is, l.filter((e) => e.is === is)] as const).filter(([, x]) => x.length);
/** The count, in a sentence that stands by itself. */
export const count = (q: Rule, l: Entry[]) => `Of the ${l.length} plans held: ${groups(l).map(([is, x]) => `${q.words[is].charAt(0).toLowerCase()}${q.words[is].slice(1)}, ${x.length}`).join("; ")}.`;
const DOUBT = "Their page has changed since we read it, so treat this as uncertain.";
export function ruleHtml(q: Rule, r: Routes, nameOf: (p: Plan) => string): string {
  const l = entries(q, r, nameOf), g = groups(l);
  return `<h1>${esc(q.ask)}</h1><p class="lead">${esc(q.lead)}</p><div class="tally" aria-hidden="true">${g.map(([is, x]) => `<i class="a-${is} n${x.length}"></i>`).join("")}</div><p class="key">${g.map(([is, x]) => `<span class="a-${is}"><b>${x.length}</b> ${esc(q.words[is])}</span>`).join(" ")}</p>
${g.map(([is, x]) => `<section><h2 id="${is.replace("_", "-")}">${esc(q.words[is])}</h2><ul class="told">${x.map((e) => `<li><h3><a href="/plans/${e.plan.id}/">${esc(nameOf(e.plan))}</a></h3><div>${e.says.map((s) => `<p>${s.way ? `<b>${esc(s.way)}.</b> ` : ""}${esc(s.text || (is === "not_checked" ? "Not read yet." : is === "not_said" ? "Nothing about it on the pages we read." : ""))}${s.source ? cite(s) : ""}${s.changed ? ` <span class="old">${DOUBT}</span>` : ""}</p>`).join("")}</div></li>`).join("")}</ul></section>`).join("\n")}`;
}
export function ruleMd(q: Rule, r: Routes, nameOf: (p: Plan) => string): string {
  const l = entries(q, r, nameOf);
  return [`# ${q.ask}`, "", q.lead, "", count(q, l), "", ...groups(l).flatMap(([is, x]) => [`## ${q.words[is]}`, "", ...x.flatMap((e) => e.says.map((s) => `- [${nameOf(e.plan)}](/plans/${e.plan.id}.md)${s.way ? `, ${s.way}` : ""}${s.text ? `. ${s.text.replace(/\s+/g, " ")}` : ""}${s.source ? ` [Source](${s.source}), read ${day(s.read)}.` : ""}${s.changed ? ` ${DOUBT}` : ""}`)), ""]), "Silence is never a yes. For one job, on the plans you have: `curl -fsSL https://routes.sh/try | sh -s -- glm-5.4 overnight`", ""].join("\n");
}
