// Answers drawn for a person at a terminal. The same facts as the JSON; nothing is worked out here.
import { COLOURS } from "./colours.ts";
import type { Plan, Routes } from "./index.ts";
import { reach, ruledOut, standing_, type State } from "./labels.ts";
import { rgb, shade, type Depth } from "./screen.ts";

export interface Look { colour: boolean; width: number; /** How many colours; all of them unless said. */ depth?: Depth }
export interface Job { model: string; application?: string; unattended?: boolean; business?: boolean; no_extra_spend?: boolean }
export const APPS: Record<string, string> = { opencode: "OpenCode", "claude-code": "Claude Code", codex: "Codex", "grok-build": "Grok Build", cursor: "Grok Build", antigravity: "Antigravity", custom: "my own program" };
export const HOME = "https://routes.sh", REPO = "https://github.com/reynolds-uk/routes";
/** What Routes is, in one sentence. The program, its package, the skill, the README, the guides and the site all say this, word for word, and a test sees to it. */
export const WHAT = "Routes is an open, neutral layer that keeps AI work going, wherever it runs and whichever AI is doing it.";
/** The promise, and the three things that keep it. Every place that says them takes them from here. */
export const PROMISE = "More from the AI you already have.";
export const DOES: [string, string][] = [
  ["Know what you have", "Your plans and what they cost, which ones you're signed in to, what is left, and which models you pay for twice."],
  ["Know what you can do", "Which plan may run an agent overnight, work in your own program, or be sure never to cost extra. Where a company doesn't say, you are told that."],
  ["Keep your work going", "When one AI runs out, the work goes on in the next, under your rules, and your own check says whether it is good."],
];
export const pen = (o: Look) => ({ bold: (s: string) => o.colour ? `\x1b[1m${s}\x1b[22m` : s, dim: (s: string) => o.colour ? s.split("\n").map((l) => `\x1b[2m${l}\x1b[22m`).join("\n") : s, of: (plan: string, s: string) => { const h = COLOURS[plan]; const on = o.colour && h ? shade(rgb(h), o.depth ?? 24) : ""; return on ? `${on}${s}\x1b[39m` : s; } });
const cut = (s: string, n: number) => s.length > n ? `${s.slice(0, Math.max(1, n - 1)).trimEnd()}…` : s;
export function wrap(s: string, width: number, indent = ""): string { const out: string[] = []; let l = ""; for (const w of s.split(/\s+/)) { if (l && `${l} ${w}`.length + indent.length > width) { out.push(l); l = w; } else l = l ? `${l} ${w}` : w; } out.push(l); return out.join(`\n${indent}`); }
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const day = (d: string) => { const [y, m, n] = d.slice(0, 10).split("-").map(Number) as [number, number, number], th = n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"; return `${n}${th} ${MONTH[m - 1]} ${y}`; };
const usd = (s: string) => s.replace(/USD (?=\d)/g, "$");
const days = (s: string) => s.replace(/\b20\d\d-\d\d-\d\d\b/g, (d) => day(d));

const PLAIN: [RegExp, Partial<Job>][] = [[/\b(?:un-?attended|overnight|at night|all night|alone|(?:with )?(?:nobody|no one) (?:there|here|watching)|while i(?: a|')?m? ?(?:sleep(?:ing)?|away|out|asleep)|on a (?:timer|schedule)|scheduled|in the background)\b/, { unattended: true }], [/\b(?:attended|with me(?: (?:there|here|watching))?|while i(?: a|')?m? ?(?:watch(?:ing)?|there|here|working))\b/, { unattended: false }], [/\b(?:for|at) (?:a |my |our |the )?(?:business|work|company)\b|\b(?:business|commercial|work) (?:use|job|project)\b|\bbusiness\b/, { business: true }], [/\bfor me\b|\b(?:for )?(?:myself|personal(?: use)?)\b/, { business: false }], [/\b(?:may|can) spend(?: extra| more)?\b/, { no_extra_spend: false }], [/\b(?:no|never|without)(?: spending| spend)?(?: extra| more)(?: spending| spend)?\b/, { no_extra_spend: true }]];
const TOOL: [RegExp, string][] = [[/\bmy own (?:program|software|app|code)\b|\bcustom\b|\bmy app\b/, "custom"], [/\bopen ?code\b/, "opencode"], [/\bclaude[ -]code\b/, "claude-code"], [/\bcodex\b/, "codex"], [/\bgrok[ -]build\b|\bcursor\b/, "grok-build"], [/\bantigravity\b/, "antigravity"]];
/** "glm-5.4 in opencode overnight for work" -> a job. Only what was really said is filled in; what wasn't understood is given back. */
const FILL = new Set("in on with for and use used using a an the to can could may might will would should i we you it is are am be do does did my our your me us which what how who whose where of plan plans subscription subscriptions model models ai run runs running work works allow allowed allows have has get if so please tell show that this there from by at any one go job jobs task ok okay possible able still just let make".split(" "));
/** A question in ordinary words that is really one of the commands. Only plain cases: anything else is looked up as a model or a plan. */
export function meant(words: string): string[] | undefined {
  const s = words.toLowerCase().replace(/[?!.]+$/, "").replace(/’/g, "'").trim(), like = /^(?:what(?:'s| is| else is| other plans are)|which (?:plans|subscriptions) are|is there anything|anything)(?: else)?\s*(?:like|similar to|an alternative to)\s+(.+)$/.exec(s); if (like) return ["like", like[1]!];
  if (/^(?:what(?:'s| is| have i got| do i have)|how much (?:do i have|have i got|is))\b.*\bleft\b/.test(s)) return ["left"]; if (/^(?:what|which)\b.*\b(?:ending|retiring|going away|being retired|stopping)\b/.test(s)) return ["ending"];
  if (/^(?:what|which) (?:are )?(?:my plans|plans do i (?:have|pay for)|do i pay for)$/.test(s)) return ["mine"]; if (/^(?:what|which) plans (?:are there|do you (?:have|hold|know))$/.test(s)) return ["plans"];
  const cost = /^(?:how much (?:does|is|would)|what does|what would|what's the price of|what is the price of)\s+(.+?)(?:\s+cost)?(?:\s+(?:by use|without a (?:plan|subscription)|by the token|on credits?))?$/.exec(s); if (cost && /cost|how much|price/.test(s)) return ["credits", cost[1]!]; return undefined;
}
export function readJob(r: Routes, words: string[]): { job?: Job; lost: string[] } {
  words = words.join(" ").replace(/[?!"“”,;]+/g, " ").replace(/\.(?=\s|$)/g, " ").replace(/’/g, "'").trim().split(/\s+/);
  let s = ` ${words.join(" ").toLowerCase()} `; let model: string | undefined, named = "";
  const parts = words.join(" ").split(/\s+/);
  find: for (let n = Math.min(4, parts.length); n; n--) for (let i = 0; i + n <= parts.length; i++) for (const j of ["-", ""]) { const t = parts.slice(i, i + n).join(j), m = r.model(t) ?? r.model(t.replaceAll(".", "-")); if (m) { model = m; named = parts.slice(i, i + n).join(" ").toLowerCase(); break find; } }
  if (!model) return { lost: words };
  s = s.replace(` ${named} `, "  ");
  const job: Job = { model: model.split("/").pop()!.toLowerCase() }; if (r.model(job.model) !== model) job.model = model;
  for (const [re, to] of TOOL) if (re.test(s)) { job.application = to; s = s.replace(re, " "); break; }
  for (const [re, part] of PLAIN) if (re.test(s)) { for (const [k, v] of Object.entries(part)) if (!(k in job)) (job as any)[k] = v; s = s.replace(re, " "); }
  return { job, lost: s.split(/\s+/).filter((w) => w && !FILL.has(w)) };
}
export const jobWords = (j: Job) => [j.model, j.application && `in ${APPS[j.application] ?? j.application}`, j.unattended === undefined ? "" : j.unattended ? "with nobody there" : "with you there", j.business === undefined ? "" : j.business ? "for a business" : "for yourself", j.no_extra_spend === undefined ? "" : j.no_extra_spend ? "never spending extra" : "may spend extra"].filter(Boolean).join(", ");

const short = (s: string) => s.replace(", Personal Edition", "").replace(/^Moonshot AI Kimi Code \(Kimi membership\)/, "Kimi Code");
export interface Way { route: string; plan: string; name: string; mine: boolean; state: State; rank: number; label: string; /** How many of the six questions its line passes. */ stop: number; price: string; r: any }
/** The ways in an answer to check_use: your own first, then those nearest to ready. The way in is named only where a plan has more than one. */
export function waysIn(x: any, app?: string): Way[] {
  const many = new Map<string, number>(); for (const r of [...x.routes ?? [], ...x.ruled_out ?? []]) { const k = r.route.split("/")[0]; many.set(k, (many.get(k) ?? 0) + 1); }
  const one = (r: any, mine: boolean, state: State, rank: number, label: string, why: { about: string }[]): Way => ({ route: r.route, plan: r.route.split("/")[0], name: many.get(r.route.split("/")[0])! > 1 ? short(r.name) : short(r.name).split(": ")[0]!, mine, state, rank, label: days(label), stop: reach(state, why), price: usd((r.tiers?.find((t: any) => t.owned) ?? r.tiers?.[0])?.price ?? "").replace(/ \(.*/, ""), r });
  return [...(x.routes ?? []).map((r: any) => { const { state, label } = standing_(r); return one(r, r.tiers.some((t: any) => t.owned), state, state === "ready" ? 0 : state === "maybe" ? 2 : 1, label, r.not_certain ?? []); }), ...(x.ruled_out ?? []).map((r: any) => one(r, !!r.owned, "no", 3, ruledOut(r.because), r.because))]
    .sort((a, b) => Number(b.mine) - Number(a.mine) || a.rank - b.rank || Number(b.route.endsWith(`/${app}`)) - Number(a.route.endsWith(`/${app}`)) || a.name.localeCompare(b.name));
}
/** The words that would ask for this job again. */
export const asked = (j: Job) => ["routes", j.model, j.application && `in ${{ opencode: "opencode", "claude-code": "claude code", codex: "codex", "grok-build": "grok build", custom: "my own program" }[j.application] ?? j.application}`, j.unattended === undefined ? "" : j.unattended ? "overnight" : "with me there", j.business === undefined ? "" : j.business ? "for work" : "for myself", j.no_extra_spend === undefined ? "" : j.no_extra_spend ? "never spending extra" : "may spend extra"].filter(Boolean).join(" ");
/** Every way in as a line. Where the line ends is the answer. */
export function map(x: any, j: Job, o: Look, all = false): string {
  const p = pen(o), rows: { route: string; name: string; mine: boolean; rank: number; mark: string; say: string }[] = [], who = Math.min(42, Math.floor(o.width * 0.42)), run = Math.max(8, Math.min(18, o.width - who - 34)), vague = !!x.left_out?.length;
  for (const w of waysIn(x, j.application)) rows.push({ route: w.route, name: w.name, mine: w.mine, rank: w.rank, mark: w.state === "ready" ? `${"━".repeat(run)}●` : w.state === "maybe" ? `${"━".repeat(Math.ceil(run / 3))}┄┄` : w.state === "no" ? `${"━".repeat(Math.ceil(run / 3))}┫` : `${"━".repeat(run - 4)}${w.state === "stopped" ? "┫" : "○"}`, say: vague && (w.state === "if" || w.state === "ready" || w.state === "stopped") ? w.price : w.label });
  const shown = all ? rows : rows.filter((r, i) => r.mine || r.rank < 2 || i < 8), body = shown.map((r) => { const plan = r.route.split("/")[0]!, name = cut(r.name, who); return `  ${r.mine ? p.bold(name.padEnd(who)) : name.padEnd(who)} ${p.of(plan, r.mark.padEnd(run + 1))} ${cut(days(r.say), Math.max(12, o.width - who - run - 6))}`; });
  return [`  ${p.bold(jobWords(j))}`, "", ...body, ...(rows.length > shown.length ? [p.dim(`  and ${rows.length - shown.length} more that aren't certain or are ruled out: add --all`)] : []), "", `  ${wrap(vague ? "Say more of the job and it says which of these can be used: in which program, with you there or not, for yourself or for work, and whether it may spend more. Such as:" : days(x.answer.replace(/^For [^:]+: ?/, (m: string) => m.trim() + " ")), o.width, "  ")}`, ...(vague ? [`  ${p.bold(`routes ${j.model} in opencode with me there for myself never spending extra`)}`] : []), ...(x.warning ? ["", `  ${wrap(x.warning, o.width, "  ")}`] : [])].join("\n");
}
export function ending(x: any, o: Look): string {
  const p = pen(o), rows = (l: any[]) => l.map((e) => `  ${day(e.on).padEnd(20)} ${p.bold(cut(e.name.split("/").pop()!, 44))}\n  ${"".padEnd(20)} ${wrap([`${e.what === "model" ? "stops at" : `${e.what} on`} ${e.stops_at}`, e.days_left >= 0 ? `${e.days_left} day${e.days_left === 1 ? "" : "s"} left` : "", e.company_suggests ? `they suggest ${e.company_suggests.map((m: string) => m.split("/").pop()).join(" or ")}` : "", e.but ?? ""].filter(Boolean).join(". "), o.width, " ".repeat(23))}`);
  const soft = (x.leaving_with_no_day ?? []) as any[];
  return [`  ${wrap(days(x.answer), o.width, "  ")}`, "", ...rows(x.ending ?? []), ...(x.ended_lately?.length ? ["", p.dim("  Already gone"), ...rows(x.ended_lately)] : []), ...(soft.length ? ["", p.dim("  Marked as leaving, with no day given"), ...soft.map((e) => `  ${e.model.split("/").pop()}, on ${e.plan}`)] : []), "", `  ${p.dim(wrap(x.note ?? "", o.width, "  "))}`].join("\n");
}
export function alike(x: any, o: Look, all = false): string {
  const p = pen(o), list = (x.alternatives ?? []) as any[], shown = all ? list : list.slice(0, 6); return [`  ${wrap(usd(x.answer), o.width, "  ")}`, "", ...shown.flatMap((a: any) => [`  ${p.of(a.plan, "━━━")} ${p.bold(short(a.name))}`, ...a.tiers.map((t: any) => `      ${short(t.name)}: ${usd(t.price)}${t.owned ? ", yours" : ""}${t.allowance_against_reference ? `. Less of ${t.allowance_against_reference.smaller} models, the same of ${t.allowance_against_reference.same}, more of ${t.allowance_against_reference.larger}` : ""}`), `      ${wrap(`${a.models.shared} models in common${a.models.lost !== undefined ? `, ${a.models.lost} lost` : ""}, ${a.models.gained} gained`, o.width, "      ")}`, ""]), ...(list.length > shown.length ? [p.dim(`  and ${list.length - shown.length} more with fewer models in common: add --all`), ""] : []), `  ${p.dim("In no order of merit. Which gives more isn't said unless both companies publish it by model.")}`].join("\n");
}

export const planName = (p: Plan) => p.name.includes(p.company) ? p.name : `${p.company} ${p.name}`;
const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Plans by what a person calls them: "opencode go", "cursor", "Claude Ultra". Only whole words count. */
export function plansNamed(r: Routes, said: string): Plan[] {
  const q = clean(said); if (!q) return [];
  const all = r.registry.plans, names = (p: Plan) => [p.id, p.name, p.company, planName(p), ...p.tiers.flatMap((t) => [t.id, `${p.name} ${t.name}`, `${p.company} ${t.name}`, ...(t.name.includes(p.name) ? [t.name] : [])])].map(clean);
  const same = all.filter((p) => names(p).includes(q)); return same.length ? same : all.filter((p) => q.split(" ").every((w) => ` ${names(p).join(" ")} ${clean(p.price.text ?? "").includes(w) && w.length > 4 ? w : ""} `.includes(` ${w} `)));
}
/** Models by part of a name, newest first by the number in the name. Those whose maker has stopped them are left out. */
export function modelsNamed(r: Routes, said: string): { model: string; plans: number }[] {
  const words = clean(said).split(" ").filter(Boolean), gone = new Set(r.endings().filter((e) => e.at === "maker" && e.is === "set" && e.days_left < 0).map((e) => e.model)), held = new Map<string, Set<string>>();
  for (const { plan, route } of r.all()) for (const m of Object.keys(route.models)) held.set(m, (held.get(m) ?? new Set()).add(plan.id));
  const number = (m: string) => (m.split("/").pop()!.replace(/(20\d\d-?\d\d-?\d\d|-\d{4})$/, "").replace(/\d+(\.\d+)?b\b/g, "").match(/\d+/g) ?? []).slice(0, 2).map(Number), later = (a: string, b: string) => { const x = number(a), y = number(b); return (y[0] ?? -1) - (x[0] ?? -1) || (y[1] ?? -1) - (x[1] ?? -1) || a.localeCompare(b); };
  return [...held].filter(([m]) => !gone.has(m) && !/(20\d\d-?\d\d-?\d\d|-\d{4})$/.test(m) && words.every((w) => ` ${clean(m)} `.includes(` ${w} `) || (w.length > 2 && clean(m).includes(w)))).map(([model, p]) => ({ model, plans: p.size })).sort((a, b) => later(a.model, b.model));
}
/** One plan on one screen: what it costs, what it allows, what happens at the limit, and where that was read. */
export function card(r: Routes, p: Plan, o: Look): string {
  const c = pen(o), row = (k: string, s: string) => `      ${k.padEnd(17)} ${wrap(days(usd(s)), o.width, " ".repeat(24))}`, SAY: Record<string, string> = { yes: "Yes", no: "No", limited: "Only if", not_said: "The company doesn't say", not_checked: "Not checked yet" };
  const rule = (f: { is: string; text?: string } | undefined) => !f ? SAY.not_checked! : f.is === "limited" || f.is === "no" || f.is === "yes" ? `${SAY[f.is]}${f.text ? `${f.is === "limited" ? ": " : ". "}${f.text}` : ""}` : SAY[f.is] ?? f.text ?? "";
  const own = new Set(p.routes.flatMap((x) => Object.keys(x.models))), models = [...own].length ? [...new Set([...modelsNamed(r, "").map((m) => m.model).filter((m) => own.has(m)), ...own])] : [], s = r.standing(p.id)!, src = [...new Set([p.price.source, p.allowance.source, ...p.routes.map((x) => x.spending.fact.source)].filter((u): u is string => !!u))];
  return [`  ${c.of(p.id, "━━━")} ${c.bold(planName(p))}`, "", ...p.tiers.map((t) => row(t.name, `${t.price.amount === null ? "price not held in dollars" : `$${t.price.amount} a ${t.price.per}`}${t.price.note ? `, ${t.price.note}` : ""}${t.price.secondhand ? " (second-hand)" : ""}`)), "", row("What you get", p.allowance.text ?? "Not held"), row("Starts again", p.resets.text ?? "Not held"), row("Models", models.length ? `${models.length}${p.models.complete === false ? " held, not the full list" : ""}: ${models.slice(0, 4).map((m) => m.split("/").pop()).join(", ")}${models.length > 4 ? " and more" : ""}` : p.models.text ?? "Not held"),
    ...p.routes.flatMap((x) => ["", `    ${c.bold(x.name)}`, row("In your program", rule(x.rules?.own_software ?? p.rules.own_software)), row("Nobody there", rule(x.rules?.unattended ?? p.rules.unattended)), row("For a business", rule(x.rules?.business ?? p.rules.business)), row("At the limit", x.spending.fact.text ?? "Not checked yet")]),
    "", `  ${c.dim(`Read ${s.oldest_read ? day(s.oldest_read) : "never"}${s.freshness === "old" ? ", and due to be read again" : ""}, at:`)}`, ...src.map((u) => `  ${c.dim(u)}`), "", `  All of it, with a source for each line: ${HOME}/plans/${p.id}/`, `  Something wrong? ${REPO}/issues`].join("\n");
}
export const planLine = (p: Plan, o: Look) => { const c = pen(o), a = p.tiers.map((t) => t.price.amount).filter((n): n is number => n !== null); return `  ${c.of(p.id, "━━━")} ${planName(p).padEnd(44)} ${a.length ? `$${Math.min(...a)}${a.length > 1 ? ` to $${Math.max(...a)}` : ""} a month` : "price not held"}`; };
export const modelLines = (l: { model: string; plans: number }[], o: Look, most = 12) => { const c = pen(o); return [...l.slice(0, most).map((m) => `  ${m.model.split("/").pop()!.padEnd(40)} ${m.plans} plan${m.plans === 1 ? "" : "s"}`), ...(l.length > most ? [c.dim(`  and ${l.length - most} more: add --all`)] : [])].join("\n"); };
