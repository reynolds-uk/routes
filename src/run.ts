// The commands that do things: `routes run` carries a job on, `routes left` says what is left, `routes proof` says what really worked,
// `routes read` reads a company's own file, and `routes demo` shows a job being carried, with made-up limits.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawn } from "./later.ts";
import { carry, ladder, noteLeft, Trouble, type Carried, type Job, type Rung, type Step, type Way } from "./carry.ts";
import type { Found } from "./found.ts";
import { Routes } from "./index.ts";
import { month, usd } from "./credits.ts";
import { fileLedger, memoryLedger, stateFile, type State } from "./ledger.ts";
import { claudeSays, codexSays, openCodeSays, drives, inProgram, plugsLeft, type Runner, type Told, says, SAYS_LEFT } from "./programs.ts";
import { day, HOME, pen, REPO, wrap, type Look } from "./say.ts";
import { and, heldPlans } from "./short.ts";
import { left as leastLeft, meters } from "./signals.ts";
import { adviceHere, known, type Mine } from "./mine.ts";
import { worthLines } from "./mylines.ts";
import { nameOf } from "./rules.ts";
import { did } from "./evidence.ts";
import { hold } from "./writer.ts";

export interface RunJob { id: string; models: string[]; task?: string; check?: string; kind?: string; unattended: boolean; business: boolean; no_extra_spend?: boolean; programs?: string[]; accept?: string[]; prefer?: string[]; conditions_met?: string[]; credits?: Record<string, number>; keep?: number; wait_minutes?: number; quiet_minutes?: number; check_minutes?: number; args?: Record<string, string[]>; with?: Record<string, string[]> }
const KEYS: Record<string, string> = { id: "string", models: "strings", task: "string", check: "string", kind: "string", unattended: "boolean", business: "boolean", no_extra_spend: "boolean", programs: "strings", accept: "strings", prefer: "strings", conditions_met: "strings", credits: "money", keep: "number", wait_minutes: "number", quiet_minutes: "number", check_minutes: "number", args: "object", with: "object" };
/** What is wrong with a job in the file, in words that say how to put it right. A mistyped name is told, never ignored: it might be the one that forbids spending. */
export function wrongWith(j: any): string | undefined {
  if (!j || typeof j !== "object" || typeof j.id !== "string" || !/^[\w .-]{1,60}$/.test(j.id)) return 'Each job needs an "id" of letters, numbers, spaces, dots or dashes.';
  for (const [k, v] of Object.entries(j)) { const t = KEYS[k], ok = t === "money" ? !!v && typeof v === "object" && Object.values(v).every((x) => typeof x === "number" && x > 0) : t === "strings" ? Array.isArray(v) && v.every((x) => typeof x === "string") : t === "object" ? !!v && typeof v === "object" && Object.values(v).every((x) => Array.isArray(x) && x.every((y) => typeof y === "string")) : typeof v === t; if (!t) return `"${j.id}": "${k}" isn't something a job has. It may have: ${Object.keys(KEYS).join(", ")}.`; if (!ok) return `"${j.id}": "${k}" must be ${{ strings: "a list of words", object: "lists of words by name", money: "sellers by name, each with the most to spend in a month in US dollars", string: "words", boolean: "true or false", number: "a number" }[t]}.`; }
  if (!j.models?.length) return `"${j.id}" needs "models": the ones that will do, smallest first.`;
  for (const k of ["unattended", "business"]) if (typeof j[k] !== "boolean") return `"${j.id}" needs "${k}": true or false. Plans allow some uses and not others.`;
  return undefined;
}
export const isRun = (j: any) => !!j && typeof j === "object" && "models" in j;
export const toJob = (r: Routes, j: RunJob, mine: Mine): Job => ({ id: j.id, models: j.models, unattended: j.unattended, business: j.business, noExtraSpend: j.no_extra_spend !== false, programs: j.programs ?? ["claude-code", "codex", "opencode"], mine: tiersOf(r, mine), have: [...mine.met, ...(j.conditions_met ?? [])], ...(j.accept ? { accept: j.accept } : {}), ...(j.credits ? { credits: j.credits } : {}), ...(j.prefer ? { prefer: j.prefer } : {}), kind: j.kind ?? j.id, ...(j.keep !== undefined ? { keep: j.keep } : {}), ...(j.wait_minutes ? { wait: j.wait_minutes } : {}) });
/** The plans saved, and those a program here is signed in to. Where a program doesn't say the size, any size of the plan has the same rules. */
export const tiersOf = (r: Routes, m: Mine) => [...new Set([...m.tiers, ...(m.found ?? []).map((f: Found) => f.tier.startsWith("plan:") ? r.registry.plans.find((p) => `plan:${p.id}` === f.tier)?.tiers[0]?.id : f.tier)].filter((x): x is string => !!x))];

const short = (m: string) => m.split("/").pop()!;
/** A time as its owner would read it off their own clock. */
export const clock = (t: string, now = Date.now()) => { const d = new Date(t), h = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`, days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5); return days === 0 ? h : days === 1 ? `${h} tomorrow` : `${h} on ${day(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`).replace(/ 20\d\d$/, "")}`; };
export const plain = (n: string) => n.replace(/^Anthropic |^OpenAI /, "").replace(/: (?:Anthropic's own Claude Code|OpenCode itself)$/, "");
/** One step as one line. */
export function stepLine(s: Step, o: Look, now = Date.now()): string {
  const c = pen(o), line = (mark: string) => `  ${c.of(s.way.plan, `━━━━━━${mark}`)}  ${c.bold(short(s.way.model))} on ${plain(s.way.name)}`;
  if (s.went === "passed") return `${line("━━●")}. ${s.say}`;
  return `${line(s.went === "not_good_enough" ? "┄┄╴" : "┫  ")}. ${s.say.replace(/\.$/, "")}${s.until ? `, until ${clock(s.until, now)}` : ""}.`;
}
/** What a job could use now, without running it. */
export function plan(all: Rung[], o: Look, drive: (w: Pick<Way, "route" | "program">) => boolean): string {
  const c = pen(o), out: string[] = []; let first = true;
  for (const g of all) {
    out.push(`  ${c.bold(short(g.model))}${g.skipped ? c.dim(`  kept for last. ${g.skipped}`) : ""}`); const open = g.ways.filter(drive);
    for (const w of open) { out.push(`    ${c.of(w.plan, "━━━━●")} ${plain(w.name)}${w.pays ? c.dim(`  ${usd(w.pays.row[1])} in, ${usd(w.pays.row[2])} out a million. ${usd(w.pays.most)} left of your limit`) : ""}${w.left !== undefined ? `, ${Math.round(w.left * 100)}% left` : ""}${first ? c.dim("  begins here") : ""}${w.accepted ? c.dim("  you accepted what isn't said") : ""}`); first = false; }
    const say = (plan_: string, sign: string, t: string, dim = "") => { const l = wrap(t, o.width - 10, "          ").split("\n"); out.push(`    ${c.of(plan_, sign)} ${l.join("\n")}`); if (dim) out.push(c.dim(`          ${wrap(dim, o.width - 10, "          ")}`)); };
    for (const w of new Map(g.ways.filter((x) => !drive(x) && !(x.pays && open.some((y) => y.route === x.route))).map((y) => [y.route, y])).values()) say(w.plan, "━━○  ", `${plain(w.name)}: ${w.pays ? `${w.program === "codex" ? "Codex needs CODEX_API_KEY" : "Claude Code needs ANTHROPIC_API_KEY"} in your settings for this.` : w.program === "local" ? 'Ollama isn\'t on this machine. Give the command that runs it in "with", under "local".' : `Routes can't start this one by itself. Give it a command in "with".`}`);
    // A plan with a program Routes can start is spoken of through that program, so that nothing is asked twice.
    const can = g.shut.filter(drive), seen = new Set<string>(); for (const x of [...can, ...g.shut.filter((y) => !can.some((z) => z.route.split("/")[0] === y.route.split("/")[0]))]) {
      const plan_ = x.route.split("/")[0]!; // Nothing is asked about a way that Routes couldn't start whatever the answer was.
      if (x.settle && !drive(x)) { if (!seen.has(plan_)) say(plan_, "━━○  ", `${plain(x.name)}: Routes can't start this one by itself. Give it a command in "with".`); seen.add(plan_); continue; }
      if (seen.has(plan_ + x.why)) continue; seen.add(plan_ + x.why);
      say(plan_, "━━┫  ", `${plain(x.name)}: ${x.why}${x.until ? x.why.startsWith("It needs you") || x.why.startsWith("It asks for pay") ? " Put that right, then add --again." : ` Opens ${clock(x.until)}.` : ""}`, x.settle ? x.settle.startsWith("accept:") ? `To go on all the same: --accept ${x.settle.slice(7)}, or "accept" in a job file` : `If so, say yes when it asks, or --met ${x.settle}, or "conditions_met" in a job file` : "");
    }
    if (!g.ways.length && !g.shut.length) out.push(c.dim("    None of your plans has it."));
  }
  return out.join("\n");
}

export interface Ctx { routes: () => Routes; mine: Mine; look: Look; json: boolean; say: (s?: string) => void; note: (s: string) => void; file: string; dry: boolean; again: boolean; /** Asks the person at the terminal one thing. Not there when nobody is. */ ask?: (q: string) => Promise<string>; save?: (met: string[]) => void; /** Told what came of the job, for whoever began it. */ done?: (r: Carried<string>) => void; /** Whoever began it already holds the folder. */ held?: true }
const EXAMPLE = (models: string[]) => JSON.stringify({ jobs: [{ id: "tidy-tests", models, task: "task.md", check: "npm test", unattended: false, business: false, no_extra_spend: true }] }, null, 2);
/** `routes run [id]`. 0: done. 75: nothing is open now, try later. 1: anything else. */
export async function run(id: string | undefined, x: Ctx): Promise<number> {
  const c = pen(x.look); let list: any[];
  if (!existsSync(x.file)) { x.note(`  There is no ${x.file} here. It lists the jobs, with the models that will do, smallest first:\n\n${EXAMPLE(["glm-5.4", "claude-opus-5-6"])}\n\n  "check" is any command that ends well only if the work is good. Leave it out and the first answer is taken.\n  Guide: ${HOME}/docs/carry-on/`); return 1; }
  try { list = JSON.parse(readFileSync(x.file, "utf8")).jobs; if (!Array.isArray(list)) throw new Error('It needs "jobs": a list.'); } catch (e) { x.note(`  ${x.file}: ${(e as Error).message}`); return 1; }
  const runs = list.filter(isRun), j = (id === undefined ? runs.length === 1 ? runs[0] : undefined : runs.find((y) => y.id === id)) as RunJob | undefined;
  if (!j) { x.note(id === undefined ? runs.length ? `  Which one? ${runs.map((y) => `routes run ${/\s/.test(y.id) ? `"${y.id}"` : y.id}`).join(", ")}` : `  No job in ${x.file} has "models", so there is none to run.` : `  No job called "${id}" with "models" in ${x.file}.`); return 1; }
  const bad = wrongWith(j); if (bad) { x.note(`  ${bad}`); return 1; }
  return perform(j, x, dirname(resolve(x.file)));
}
/** Asks Codex what is left and whether it may be used now, and keeps the answer. */
export const noteCodex = async (l: ReturnType<typeof fileLedger>) => note_(l, "openai-chatgpt", await codexSays());
const note_ = (l: ReturnType<typeof fileLedger>, plan: string, x: Told) => { const now = Date.now(); noteLeft(l, plan, x.meters, now, x.may); if (x.on !== undefined || x.size || x.odd_model !== undefined) l.change((s) => { (s.told ??= {})[plan] = { ...(x.on === undefined ? {} : { on: x.on }), ...(x.size ? { size: x.size } : {}), ...(x.odd_model ? { odd_model: x.odd_model } : {}), at: new Date(now).toISOString() }; }); };
/** Asks the programs that are signed in here what they know of their own accounts, so that their owner needn't be asked. */
export const askPrograms = async (l: ReturnType<typeof fileLedger>, found: Found[] = [], only?: string[]) => { const on = (by: string, id: string) => found.some((f) => f.by === by) && (!only || only.includes(id)), [codex, claude, open, ...rest] = await Promise.all([on("Codex", "codex") ? codexSays() : undefined, on("Claude Code", "claude-code") ? claudeSays() : undefined, on("OpenCode", "opencode") ? openCodeSays() : undefined, ...Object.entries(SAYS_LEFT).map(async ([id, x]) => on(x.by, id) ? await says(id) : undefined)]); if (codex) note_(l, "openai-chatgpt", codex); if (claude) note_(l, "anthropic-claude", claude); if (open?.meters.length) note_(l, "opencode-go", open); for (const x of rest) if (x?.plans?.length) { const plan = PLAN(x.plans[0]!); if (plan && !(plan === "openai-chatgpt" && codex?.meters.length) && !(plan === "anthropic-claude" && claude?.meters.length)) note_(l, plan, x); } };
/** What one of the three says, put down while it is at work. */
export const noteSaid = async (l: ReturnType<typeof fileLedger>, id: string) => { const x = SAYS_LEFT[id] ? await says(id) : undefined, plan = x?.plans?.[0] ? PLAN(x.plans[0]) : undefined; if (x && plan) note_(l, plan, x); };
const PLAN = (t: string) => t.startsWith("plan:") ? t.slice(5) : /^x-/.test(t) ? "x-subscription" : undefined;
const named = (m: string) => m.startsWith("program:") ? {} : { model: m };
/** One job, and what to do if the file doesn't say. */
export async function perform(j: RunJob, x: Ctx, at: string, given?: string): Promise<number> {
  let asked = 0; if (x.ask) { const real = x.ask; x = { ...x, ask: (q) => { asked++; return real(q); } }; }
  const c = pen(x.look), ledger = fileLedger(), runner: Runner = { cwd: at, ...(j.args ? { args: j.args } : {}), ...(j.with ? { with: j.with } : {}), ...(j.quiet_minutes ? { quiet: j.quiet_minutes } : {}), onLeft: (p, m) => noteLeft(ledger, p, m), onSpend: (s, n) => { if (Number.isNaN(n)) { silent.add(s); return; } bill += n; ledger.change((l) => { const m = l.spent[s] ??= {}, k = month(Date.now()); m[k] = Math.round(((m[k] ?? 0) + n) * 1e6) / 1e6; }); } };
  let bill = 0; const silent = new Set<string>();
  // The owner says something was put right: forget what was only guessed, and keep the times a company gave.
  if (x.again) ledger.change((s) => { for (const [k, o] of Object.entries(s.out)) if (o.guessed) delete s.out[k]; });
  let job = toJob(x.routes(), j, x.mine);
  const sellers = x.routes().credits?.sellers ?? {}, lost = j.models.filter((m) => { const n = m.replace(/^program:[\w-]+:?/, ""); return n && !n.startsWith("local/") && !x.routes().model(n) && !sellers[n.split("/")[0]!]; }), odd = Object.keys(j.credits ?? {}).filter((s) => !sellers[s]); if (odd.length) { x.note(`  Routes knows no seller called ${and(odd.map((s) => `"${s}"`))}. See the names: routes credits`); return 1; } if (lost.length) { x.note(`  Routes doesn't know ${and(lost.map((m) => `"${m}"`))}. See the names: routes models`); return 1; }
  await askPrograms(ledger, x.mine.found, job.programs); x = { ...x, mine: known(x.mine, ledger.read()) }; job = toJob(x.routes(), j, x.mine);
  if (!x.dry && x.ask) job = await settle(job, x, ledger, (w) => drives(w, runner));
  if (x.dry) { const l = ladder(x.routes(), job, ledger); if (x.json) x.say(JSON.stringify(l, null, 2)); else x.say(`\n  ${c.bold(j.id)}${c.dim("  Nothing was run.")}\n\n${plan(l, x.look, (w) => drives(w, runner))}\n`); return l.some((g) => g.ways.some((w) => drives(w, runner))) ? 0 : 75; }
  const task = given ?? (j.task ? (existsSync(join(at, j.task)) ? readFileSync(join(at, j.task), "utf8") : undefined) : process.stdin.isTTY ? undefined : await text(process.stdin));
  if (!task?.trim()) { x.note(j.task ? `  There is no ${j.task}, or nothing in it.` : `  Say what to do: put it in a file and name it in "task", or send it in: routes run ${j.id} < task.md`); return 1; }
  const lock = join(dirname(stateFile()), `run-${j.id.replace(/[^\w.-]/g, "_")}.lock`); if (!take(lock)) { x.note(`  "${j.id}" is already running.`); return 75; }
  const own = x.held ? undefined : hold(at, "routes", j.id); if (own && "held" in own) { rmSync(lock, { recursive: true, force: true }); x.note(`  ${wrap(`${own.held.program && own.held.program !== "routes" ? `${nameOf(own.held.program)} is` : "Another job is"} at work in ${own.held.folder || "this folder"}. One at a time there, so that two AIs don't change the same files. Try again when it has ended.`, x.look.width - 2, "  ")}`); return 75; }
  const halt = new AbortController(), leave = () => halt.abort(); process.once("SIGINT", leave); process.once("SIGTERM", leave);
  try {
    const go = inProgram(task, { ...runner, stop: halt.signal }), started = Date.now();
    const r: Carried<string> = await carry(x.routes, job, go, {
      only: (w) => drives(w, runner),
      ledger, signal: halt.signal, ...(j.check ? { check: () => judge(j.check!, at, (j.check_minutes ?? 30) * 6e4) } : {}), onStep: (s) => { x.note(stepLine(s, x.look)); if (s.words) x.note(c.dim(`             It said: ${wrap(s.words, x.look.width, " ".repeat(13))}`)); }, onWait: (u) => x.note(c.dim(`  Everything is shut. Waiting until ${clock(u)}.`)), onTry: (w) => x.note(c.dim(`  ${short(w.model)} on ${plain(w.name)}, in ${w.program}`)),
    });
    // Kept for this machine alone: what did it, how long it took, and what the check said. A handover keeps its own record.
    if (!x.held) did({ id: j.id, at: new Date(started).toISOString(), tries: r.steps.map((s) => ({ program: s.way.program, ...named(s.way.model), ended: s.went })), ...(r.ok && r.way ? { program: r.way.program, ...named(r.way.model) } : {}), minutes: Math.round((Date.now() - started) / 6000) / 10, check: !j.check ? "none" : r.ok ? "passed" : r.steps.some((s) => s.went === "not_good_enough") ? "not_passed" : "none", asked, ended: r.why });
    if (halt.signal.aborted) { x.note("  Stopped."); return 130; }
    x.done?.(r);
    // Nothing said what it cost, so the limit can't be kept: that seller waits until its owner has looked.
    for (const s of silent) ledger.change((l) => { l.out[`credits/${s}`] = { until: new Date(Date.now() + 30 * 864e5).toISOString(), why: "pay", guessed: true }; }); if (silent.size) x.note(`  ${wrap(`What ${and([...silent])} took wasn't said, so your limit can't be kept there. It isn't used again until you look at your account and add --again.`, x.look.width - 2, "  ")}`);
    if (bill) x.note(c.dim(`  Spent by credit: ${usd(bill)}, as reckoned here. The seller's own figure is the true one.`));
    // Shut until its owner does something is not the same as shut until a time.
    const later = (r.shut ?? []).filter((y) => y.until), hands = later.filter((y) => /^It (needs you|asks for pay)/.test(y.why)), wait = hands.length < later.length;
    if (x.json) x.say(JSON.stringify({ job: j.id, ...r, minutes: Math.round((Date.now() - started) / 6000) / 10 }, null, 2)); else { if (r.value !== undefined && r.ok) x.say(r.value); x.note(`\n  ${r.ok ? c.bold(`Done by ${short(r.way!.model)}, on ${plain(r.way!.name)}.`) : r.why === "no_way_open" && !wait ? "Nothing can go on without you." : r.why !== "nothing_allowed" ? r.say : !job.mine.length ? "No plan of yours is known on this machine." : r.shut?.some((y) => y.settle && drives(y, runner)) ? "It can't begin until this is settled." : r.say}${r.again && wait ? ` The first opens at ${clock(later.filter((y) => !hands.includes(y)).map((y) => y.until!).sort()[0]!)}.` : ""}${wait ? `\n${[...new Map(later.filter((y) => !hands.includes(y)).map((y) => [y.name + y.why, y])).values()].slice(0, 6).map((y) => `  ${plain(y.name)}: ${y.why}${y.until !== r.again ? ` Opens ${clock(y.until!)}.` : ""}`).join("\n")}` : ""}${hands.length ? `\n${[...new Map(hands.map((y) => [y.why + y.name, y])).values()].map((y) => `  ${plain(y.name)}: ${y.why}`).join("\n")}\n  Put that right, then ask again with --again.` : ""}`); if (r.why === "nothing_allowed") x.note(!job.mine.length ? `  Sign in to its program, or say what you pay for: ${c.bold("routes mine")}` : `\n${plan(ladder(x.routes(), job, ledger), x.look, (w) => drives(w, runner))}`); }
    return r.ok ? 0 : r.why === "no_way_open" ? 75 : 1;
  } finally { if (own && "free" in own) own.free(); rmSync(lock, { recursive: true, force: true }); process.off("SIGINT", leave); process.off("SIGTERM", leave); }
}
/** If nothing is open only because the owner hasn't said yes to something, and they are here, they are asked. Their yes is kept with their plans; a no is respected. */
async function settle(job: Job, x: Ctx, ledger: ReturnType<typeof fileLedger>, drive: (w: Pick<Way, "route" | "program">) => boolean): Promise<Job> {
  const no = new Set<string>(); let told = false; for (;;) {
    const q = ladder(x.routes(), job, ledger).flatMap((g) => g.shut).find((y) => y.settle && !y.settle.startsWith("accept:") && !no.has(y.settle) && drive(y)); if (!q) { if (told) x.note(""); return job; }
    const s = x.routes().route(q.route)?.route.spending.prevent?.find((y) => y.code === q.settle); if (!told) x.note(`\n  ${wrap(x.save ? "Before it begins. A yes is remembered, so you are asked once." : "Before it begins:", x.look.width - 2, "  ")}`); told = true;
    const said = (await x.ask!(`  ${wrap(`${q.why}${s ? ` It's in ${s.where}.` : ""} [y/n]`, x.look.width - 2, "  ")} `)).trim().toLowerCase();
    if (said.startsWith("y")) { x.save?.([q.settle!]); job = { ...job, have: [...(job.have ?? []), q.settle!] }; } else { no.add(q.settle!); x.note(`  ${wrap(`Then ${plain(q.name)} is left out.${s ? ` To use it, set ${s.setting} to ${s.value}, and ask again.` : ""}`, x.look.width - 2, "  ")}`); }
  }
}
/** `routes do "..."`: one job, said in one line. What isn't said is asked, if somebody is there. */
export async function once(argv: string[], x: Ctx): Promise<number> {
  const says: string[] = [], o: Record<string, string | true> = {}, TAKES = ["models", "for", "check", "kind", "programs", "accept", "met", "credits"], SWITCH = ["alone", "may-spend", "dry", "again", "json", "plain"];
  for (let i = 0; i < argv.length; i++) { const m = /^--([\w-]+)(?:=([\s\S]*))?$/.exec(argv[i]!); if (!m) { says.push(argv[i]!); continue; } const k = m[1]!; if (SWITCH.includes(k)) o[k] = true; else if (TAKES.includes(k)) { const v = m[2] ?? argv[++i]; if (v === undefined) { x.note(`  --${k} needs a word after it.`); return 1; } o[k] = v; } else { x.note(`  --${k} isn't known here. There are: ${[...TAKES, ...SWITCH].map((y) => `--${y}`).join(", ")}.`); return 1; } }
  const list = (v: unknown) => String(v ?? "").split(/[,\s]+/).filter(Boolean), task = says.join(" ") || (process.stdin.isTTY ? "" : await text(process.stdin)); if (!task.trim()) { x.note(`  Say what to do: routes do "Tidy the tests" --models glm-5.4,claude-opus-5-6 --for me --check "npm test"`); return 1; }
  if (!o.models && x.ask) o.models = await x.ask("  Which models will do? Smallest first, such as glm-5.4, claude-opus-5-6: "); if (!list(o.models).length) { x.note("  Say which models will do, smallest first: --models glm-5.4,claude-opus-5-6"); return 1; }
  if (!o.for && x.ask) o.for = /^w/i.test((await x.ask("  Is it for yourself, or for work? [me/work] ")).trim()) ? "work" : "me"; if (o.for !== "me" && o.for !== "work") { x.note("  Say who it is for, because plans allow some uses and not others: --for me, or --for work"); return 1; }
  const credits = typeof o.credits === "string" ? Object.fromEntries(o.credits.split(",").map((y) => /^\s*([\w.-]+)\s*(?::|\s+up to\s+)\s*\$?(\d+(?:\.\d+)?)(?:\s+a month)?\s*$/i.exec(y)).map((m) => m ? [m[1]!.toLowerCase(), Number(m[2])] : ["", 0])) : undefined; if (credits && ("" in credits || Object.values(credits).some((n) => !(n > 0)))) { x.note("  Say whose credit and how much a month, in US dollars: --credits openrouter:5"); return 1; }
  const j: RunJob = { id: `do-${process.pid}`, kind: typeof o.kind === "string" ? o.kind : "one-off", models: list(o.models), business: o.for === "work", unattended: !!o.alone || !x.ask, no_extra_spend: !o["may-spend"], ...(typeof o.check === "string" ? { check: o.check } : {}), ...(o.programs ? { programs: list(o.programs) } : {}), ...(o.accept ? { accept: list(o.accept) } : {}), ...(o.met ? { conditions_met: list(o.met) } : {}), ...(credits ? { credits } : {}) };
  return perform(j, { ...x, dry: x.dry || !!o.dry }, process.cwd(), task);
}
const text = async (s: NodeJS.ReadableStream) => { let t = ""; for await (const d of s) t += d; return t; };
/** The jobs in a file, for the screens: what each would begin with, and the whole of it as lines. */
export function jobRows(x: Pick<Ctx, "routes" | "mine" | "look" | "file">): { id: string; side: string; lines: string[]; open: boolean }[] {
  let l: any[]; try { l = JSON.parse(readFileSync(x.file, "utf8")).jobs.filter(isRun); } catch { return []; }
  return l.map((j) => { const bad = wrongWith(j); if (bad) return { id: String(j?.id ?? "?"), side: "needs putting right", lines: [`  ${bad}`], open: false }; const g = ladder(x.routes(), toJob(x.routes(), j, x.mine), fileLedger()), drive = (w: Pick<Way, "route" | "program">) => drives(w, { ...(j.with ? { with: j.with } : {}) }), w = g.flatMap((y) => y.ways).find(drive), asks = g.flatMap((y) => y.shut).some((y) => !!y.settle && !y.settle.startsWith("accept:") && drive(y)); return { id: j.id, side: w ? `begins with ${short(w.model)} on ${plain(w.name)}` : asks ? "asks you something first" : "nothing is open now", lines: plan(g, x.look, drive).split("\n"), open: !!w || asks }; });
}
/** One run of a job at a time. A lock whose owner is gone is taken over. */
function take(lock: string): boolean {
  mkdirSync(dirname(lock), { recursive: true, mode: 0o700 });
  for (let i = 0; i < 2; i++) { try { mkdirSync(lock); writeFileSync(join(lock, "pid"), String(process.pid)); return true; } catch { const pid = Number(existsSync(join(lock, "pid")) ? readFileSync(join(lock, "pid"), "utf8") : 0); let alive = false; try { if (pid) { process.kill(pid, 0); alive = true; } else alive = Date.now() - statSync(lock).mtimeMs < 5000; } catch (e) { alive = (e as NodeJS.ErrnoException).code === "EPERM"; } if (alive) return false; rmSync(lock, { recursive: true, force: true }); } }
  return false;
}
/** The owner's own check: a command that ends well only when the work is good. */
export const judge = (cmd: string, cwd: string, ms: number) => new Promise<true | string>((done) => { let out = ""; const p = spawn(cmd, { shell: true, cwd, stdio: ["ignore", "pipe", "pipe"], detached: process.platform !== "win32" }), t = setTimeout(() => { try { process.kill(-p.pid!, "SIGKILL"); } catch { p.kill("SIGKILL"); } done(`The check itself didn't end within ${Math.round(ms / 6e4)} minutes.`); }, ms); for (const s of [p.stdout, p.stderr]) s.on("data", (d) => { out = (out + d).slice(-8000); }); p.on("error", (e) => { clearTimeout(t); done(e.message); }); p.on("close", (code) => { clearTimeout(t); done(code === 0 ? true : out.trim() || `It ended with ${code}.`); }); });

export interface LeftRow { plan: string; name: string; left?: number; window?: string; resets?: string; out_until?: string; why?: string; as_of?: string; how?: string; /** The company's own yes or no to using it now. */ may?: boolean }
/** What is left of the owner's plans, as far as this machine knows. */
export function leftRows(r: Routes, mine: Mine, s: State, now = Date.now()): LeftRow[] {
  return heldPlans(r, [...mine.tiers, ...(mine.found ?? []).map((f) => f.tier)]).map(({ plan: id, name }) => {
    const m = s.left[id], l = m && leastLeft(m.meters, now), o = Object.entries(s.out).find(([k, v]) => (k === id || k.startsWith(`${id}/`)) && Date.parse(v.until) > now)?.[1], p = r.registry.plans.find((x) => x.id === id)!;
    return { plan: id, name, ...(l ? { left: Math.round(l.left * 100) / 100, window: l.window, ...(l.resets ? { resets: l.resets } : {}), as_of: m!.at } : {}), ...(o ? { out_until: o.until, why: o.why } : {}), ...(m?.may !== undefined && now - Date.parse(m.at) < 6e5 ? { may: m.may } : {}), ...(l || o ? {} : { how: p.routes.find((x) => x.usage?.text)?.usage?.text ?? "The company's pages don't say where to look." }) };
  });
}
export function leftLines(rows: LeftRow[], o: Look): string {
  const c = pen(o), w = Math.max(...rows.map((r) => r.name.length), 8);
  return rows.map((r) => { const n = r.out_until && r.why === "limit" ? 0 : r.left, bar = n === undefined ? "┄".repeat(20) : `${"━".repeat(Math.round(n * 20))}${"┄".repeat(20 - Math.round(n * 20))}`; return `  ${r.name.padEnd(w)}  ${c.of(r.plan, bar)}  ${r.out_until ? `${r.why === "limit" ? `used up, opens ${clock(r.out_until)}` : r.why === "sign_in" ? "needs you to sign in again" : r.why === "pay" ? "asks for payment" : `shut, tried again from ${clock(r.out_until)}`}` : r.may === false ? "the company says it can't be used just now" : r.left !== undefined ? `${Math.round(r.left * 100)}% left of the ${r.window}${r.resets ? `, starts again ${clock(r.resets)}` : ""}` : wrap(`not known here. ${r.how}`.replace("The person looks in", "Look in").replace(/ (?:No address for (?:software|programs) was found.*|A limit error doesn't say.*?(?= Look in))/, ""), o.width - 2, " ".repeat(w + 26))}`; }).join("\n");
}
/** `routes left [plan]`: reads Codex by itself, and anything a company answers when it is sent in. */
export async function left(x: Omit<Ctx, "file" | "dry">, plan_?: string): Promise<number> {
  const r = x.routes(), ledger = fileLedger();
  if (plan_) {
    const p = heldPlans(r, [plan_, `plan:${plan_}`])[0] ?? { claude: { plan: "anthropic-claude" }, codex: { plan: "openai-chatgpt" } }[plan_]; if (!p) { x.note(`  Routes doesn't know the plan "${plan_}". Names: ${r.registry.plans.map((y) => y.id).join(", ")}`); return 1; }
    if (process.stdin.isTTY) { x.note(`  Send in what the company or its program said, such as:\n  curl -s <its usage address> -H "Authorization: Bearer $KEY" | routes left ${plan_}`); return 1; }
    let said: unknown; try { said = JSON.parse(await text(process.stdin)); } catch { x.note("  That isn't JSON, so nothing was read from it."); return 1; }
    const m = meters(said); if (!m.length) { x.note("  Nothing about what is left was found in that."); return 1; } noteLeft(ledger, p.plan, m);
    // As a status line in Claude Code: one short line, whatever else was asked.
    const l = leastLeft(m)!; x.say(`${Math.round(l.left * 100)}% left of the ${l.window}${l.resets ? `, starts again ${clock(l.resets)}` : ""}`); return 0;
  }
  await askPrograms(ledger, x.mine.found); x = { ...x, mine: known(x.mine, ledger.read()) }; for (const l of plugsLeft()) noteLeft(ledger, l.plan, l.meters);
  const rows = leftRows(r, x.mine, ledger.read()); if (x.json) x.say(JSON.stringify(rows, null, 2)); else x.say(rows.length ? `\n${leftLines(rows, x.look)}\n${((w) => w.length ? `\n${worthLines(w, x.look).join("\n")}\n` : "")(adviceHere(r, x.mine).filter((a) => ["pace", "unused", "hours", "runs_out"].includes(a.kind)))}` : `  No plans are known here yet. Say what you pay for: routes mine`); return 0;
}

/** What may be shared: which ways in really answered here, and how often. No task, model size, plan size, name or machine. */
export const proof = (r: Routes, s: State, software: string) => ({ routes_proof: 1, software, ways: Object.entries(s.seen).filter(([id]) => r.route(id)).map(([route, v]) => ({ route, answered: v.answered, limits: v.limits, troubles: v.troubles, first: v.first, last: v.last })) });
export function showProof(x: Omit<Ctx, "file" | "dry">, software: string, share: boolean): number {
  const p = proof(x.routes(), fileLedger().read(), software); if (x.json) { x.say(JSON.stringify(p, null, 2)); return 0; }
  if (!p.ways.length) { x.say("  Nothing has been run here yet. Each way in that answers in `routes run` is counted, on this machine only."); return 0; }
  x.say(`\n${p.ways.map((w) => `  ${plain(x.routes().route(w.route)!.plan.name)}, ${w.route.split("/")[1]}: answered ${w.answered}, at its limit ${w.limits}, other trouble ${w.troubles}. Last on ${day(w.last)}.`).join("\n")}\n`);
  if (!share) { x.say("  This is only on your machine. To help others know what works: routes proof --share"); return 0; }
  x.say(`  This is everything that would be shared, and nothing goes until you press Submit on GitHub.\n  It is public there, under your GitHub name.\n\n  ${JSON.stringify(p)}\n\n  ${REPO}/issues/new?template=proof.yml&report=${encodeURIComponent(JSON.stringify(p))}\n`); return 0;
}

/** The same plans and rules, each fact taken as it was last read, however old it is and whatever its page has done since. Only for showing how something works, never for what may be used today. */
export const asLastRead = (live: Routes, now: number = live.today()): Routes => { const day = new Date(now).toISOString().slice(0, 10); return new Routes({ ...JSON.parse(JSON.stringify(live.registry), (k, v) => k === "read" && typeof v === "string" ? day : v), looks: {} }, new Date(now)); };
/** A job carried in front of you. The plans, rules and engine are the real ones; the limits and the check are made up, and nothing is sent to any AI.
 *  It shows how work is carried, not what may be used today, so the facts are taken as they were last read: one that is due to be read again can't stop it. */
export async function demo(live: Routes, o: Look, say: (s?: string) => void, quick = false, now = Date.now): Promise<void> {
  const r = asLastRead(live, now());
  const c = pen(o), nap = (ms: number) => new Promise((f) => setTimeout(f, quick ? 0 : ms)), codes = [...Object.keys(r.registry.needs), ...r.all().flatMap((x) => (x.route.spending.prevent ?? []).map((s) => s.code))], ledger = memoryLedger();
  const job: Job = { id: "demo", models: ["glm-5.3-flash", "glm-5.4", "claude-opus-5-6"].filter((m) => r.model(m)), unattended: false, business: false, programs: ["opencode", "claude-code"], mine: ["opencode-go-plus", "vercel-token-pass-plus", "anthropic-claude-ultra"], have: codes, prefer: ["opencode-go"] };
  let used = 0; const at = (h: number) => new Date(now() + h * 36e5).toISOString();
  const once = async (run: number) => { say(`\n  ${c.bold(run === 1 ? "A coding job. Models that will do, smallest first:" : "The same kind of job, the next day:")} ${job.models.join(", ")}\n`); await nap(900);
    const x = await carry(r, job, async (w) => { await nap(1100); if (w.plan === "opencode-go" && ++used === 2) throw new Trouble({ kind: "limit", until: at(2.5), say: "The allowance is used up" }); return w.model; }, { ledger, now, check: (m) => m.endsWith("glm-5.3-flash") ? "2 tests failed" : true, onStep: (s) => say(stepLine(s, o, now())) }); await nap(500); say(`\n  ${c.bold(x.say)}`); };
  const small = (t: string) => c.dim(wrap(t, Math.min(o.width, 88), "  "));
  say(`\n  ${small("A demonstration. The plans, rules and engine are real, as last read. The limits and the check are made up, and no AI is asked.")}`);
  await once(1); say(`  ${small("The small model didn't pass, so it stepped up. The plan ran out, so the same model carried on elsewhere. Nobody was asked.")}`);
  ledger.change((s) => { s.out = {}; const k = s.kinds.demo!; k.models[r.model("glm-5.3-flash")!]!.last = [0, 0, 0]; }); await nap(1500);
  await once(2); say(`  ${small("After three misses by the small model, this kind of job begins with the one that passes. The small one gets another go every tenth time.")}`); say(`\n  Now one of your own: ${c.bold('routes do "..."')}. Guide: ${HOME}/docs/carry-on/\n`);
}
