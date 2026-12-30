// The commands that do things: `routes run` carries a job on, `routes left` says what is left, `routes proof` says what really worked,
// `routes read` reads a company's own file, and `routes demo` shows a job being carried, with made-up limits.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { carry, ladder, noteLeft, Trouble, type Carried, type Job, type Rung, type Step, type Way } from "./carry.ts";
import type { Found } from "./found.ts";
import type { Routes } from "./index.ts";
import { fileLedger, memoryLedger, stateFile, type State } from "./ledger.ts";
import { codexLeft, drives, inProgram, type Runner } from "./programs.ts";
import { day, HOME, pen, REPO, wrap, type Look } from "./say.ts";
import { and, heldPlans } from "./short.ts";
import { left as leastLeft, meters } from "./signals.ts";
import type { Mine } from "./mine.ts";

export interface RunJob { id: string; models: string[]; task?: string; check?: string; kind?: string; unattended: boolean; business: boolean; no_extra_spend?: boolean; programs?: string[]; accept?: string[]; prefer?: string[]; conditions_met?: string[]; keep?: number; wait_minutes?: number; quiet_minutes?: number; args?: Record<string, string[]>; with?: Record<string, string[]> }
const KEYS: Record<string, string> = { id: "string", models: "strings", task: "string", check: "string", kind: "string", unattended: "boolean", business: "boolean", no_extra_spend: "boolean", programs: "strings", accept: "strings", prefer: "strings", conditions_met: "strings", keep: "number", wait_minutes: "number", quiet_minutes: "number", args: "object", with: "object" };
/** What is wrong with a job in the file, in words that say how to put it right. A mistyped name is told, never ignored: it might be the one that forbids spending. */
export function wrongWith(j: any): string | undefined {
  if (!j || typeof j !== "object" || typeof j.id !== "string" || !/^[\w .-]{1,60}$/.test(j.id)) return 'Each job needs an "id" of letters, numbers, spaces, dots or dashes.';
  for (const [k, v] of Object.entries(j)) { const t = KEYS[k], ok = t === "strings" ? Array.isArray(v) && v.every((x) => typeof x === "string") : t === "object" ? !!v && typeof v === "object" && Object.values(v).every((x) => Array.isArray(x) && x.every((y) => typeof y === "string")) : typeof v === t; if (!t) return `"${j.id}": "${k}" isn't something a job has. It may have: ${Object.keys(KEYS).join(", ")}.`; if (!ok) return `"${j.id}": "${k}" must be ${{ strings: "a list of words", object: "lists of words by name", string: "words", boolean: "true or false", number: "a number" }[t]}.`; }
  if (!j.models?.length) return `"${j.id}" needs "models": the ones that will do, smallest first.`;
  for (const k of ["unattended", "business"]) if (typeof j[k] !== "boolean") return `"${j.id}" needs "${k}": true or false. Plans allow some uses and not others.`;
  return undefined;
}
export const isRun = (j: any) => !!j && typeof j === "object" && "models" in j;
export const toJob = (r: Routes, j: RunJob, mine: Mine): Job => ({ id: j.id, models: j.models, unattended: j.unattended, business: j.business, noExtraSpend: j.no_extra_spend !== false, programs: j.programs ?? ["claude-code", "codex", "opencode"], mine: tiersOf(r, mine), have: [...mine.met, ...(j.conditions_met ?? [])], ...(j.accept ? { accept: j.accept } : {}), ...(j.prefer ? { prefer: j.prefer } : {}), kind: j.kind ?? j.id, ...(j.keep !== undefined ? { keep: j.keep } : {}), ...(j.wait_minutes ? { wait: j.wait_minutes } : {}) });
/** The plans saved, and those a program here is signed in to. Where a program doesn't say the size, any size of the plan has the same rules. */
const tiersOf = (r: Routes, m: Mine) => [...new Set([...m.tiers, ...(m.found ?? []).map((f: Found) => f.tier.startsWith("plan:") ? r.registry.plans.find((p) => `plan:${p.id}` === f.tier)?.tiers[0]?.id : f.tier)].filter((x): x is string => !!x))];

const short = (m: string) => m.split("/").pop()!, clock = (t: string, now = Date.now()) => { const d = new Date(t), h = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`, days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5); return days === 0 ? h : days === 1 ? `${h} tomorrow` : `${h} on ${day(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`).replace(/ 20\d\d$/, "")}`; };
const plain = (n: string) => n.replace(/^Anthropic |^OpenAI /, "").replace(/: (?:Anthropic's own Claude Code|OpenCode itself)$/, "");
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
    for (const w of open) { out.push(`    ${c.of(w.plan, "━━━━●")} ${plain(w.name)}${w.left !== undefined ? `, ${Math.round(w.left * 100)}% left` : ""}${first ? c.dim("  begins here") : ""}${w.accepted ? c.dim("  you accepted what isn't said") : ""}`); first = false; }
    for (const w of new Map(g.ways.filter((x) => !drive(x)).map((y) => [y.route, y])).values()) out.push(`    ${c.of(w.plan, "━━○  ")} ${plain(w.name)}: Routes can't start this one by itself. Give it a command in "with".`);
    for (const x of [...new Map(g.shut.map((y) => [y.route + y.why, y])).values()]) out.push(`    ${c.of(x.route.split("/")[0]!, "━━┫  ")} ${plain(x.name)}: ${x.why}${x.until ? x.why.startsWith("It needs you") || x.why.startsWith("It asks for pay") ? " Put that right, then add --again." : ` Opens ${clock(x.until)}.` : ""}${x.settle ? c.dim(x.settle.startsWith("accept:") ? `  To go on all the same: "accept": ["${x.settle.slice(7)}"]` : `  If so: "conditions_met": ["${x.settle}"]`) : ""}`);
    if (!g.ways.length && !g.shut.length) out.push(c.dim("    None of your plans has it."));
  }
  return out.join("\n");
}

export interface Ctx { routes: () => Routes; mine: Mine; look: Look; json: boolean; say: (s?: string) => void; note: (s: string) => void; file: string; dry: boolean; again: boolean }
const EXAMPLE = (models: string[]) => JSON.stringify({ jobs: [{ id: "tidy-tests", models, task: "task.md", check: "npm test", unattended: false, business: false, no_extra_spend: true }] }, null, 2);
/** `routes run [id]`. 0: done. 75: nothing is open now, try later. 1: anything else. */
export async function run(id: string | undefined, x: Ctx): Promise<number> {
  const c = pen(x.look); let list: any[];
  if (!existsSync(x.file)) { x.note(`  There is no ${x.file} here. It lists the jobs, with the models that will do, smallest first:\n\n${EXAMPLE(["glm-5.4", "claude-opus-5-6"])}\n\n  "check" is any command that ends well only if the work is good. Leave it out and the first answer is taken.\n  Guide: ${HOME}/docs/carry-on/`); return 1; }
  try { list = JSON.parse(readFileSync(x.file, "utf8")).jobs; if (!Array.isArray(list)) throw new Error('It needs "jobs": a list.'); } catch (e) { x.note(`  ${x.file}: ${(e as Error).message}`); return 1; }
  const runs = list.filter(isRun), j = (id === undefined ? runs.length === 1 ? runs[0] : undefined : runs.find((y) => y.id === id)) as RunJob | undefined;
  if (!j) { x.note(id === undefined ? runs.length ? `  Which one? ${runs.map((y) => `routes run ${/\s/.test(y.id) ? `"${y.id}"` : y.id}`).join(", ")}` : `  No job in ${x.file} has "models", so there is none to run.` : `  No job called "${id}" with "models" in ${x.file}.`); return 1; }
  const bad = wrongWith(j); if (bad) { x.note(`  ${bad}`); return 1; }
  const at = dirname(resolve(x.file)), job = toJob(x.routes(), j, x.mine), ledger = fileLedger(), runner: Runner = { cwd: at, ...(j.args ? { args: j.args } : {}), ...(j.with ? { with: j.with } : {}), ...(j.quiet_minutes ? { quiet: j.quiet_minutes } : {}), onLeft: (p, m) => noteLeft(ledger, p, m) };
  // The owner says something was put right: forget what was only guessed, and keep the times a company gave.
  if (x.again) ledger.change((s) => { for (const [k, o] of Object.entries(s.out)) if (o.guessed) delete s.out[k]; });
  const lost = j.models.filter((m) => !x.routes().model(m)); if (lost.length) { x.note(`  Routes doesn't know ${and(lost.map((m) => `"${m}"`))}. See the names: routes models`); return 1; }
  if (job.programs!.includes("codex") && x.mine.found?.some((f) => f.by === "Codex")) noteLeft(ledger, "openai-chatgpt", await codexLeft());
  if (x.dry) { const l = ladder(x.routes(), job, ledger); if (x.json) x.say(JSON.stringify(l, null, 2)); else x.say(`\n  ${c.bold(j.id)}${c.dim("  Nothing was run.")}\n\n${plan(l, x.look, (w) => drives(w, runner))}\n`); return l.some((g) => g.ways.some((w) => drives(w, runner))) ? 0 : 75; }
  const task = j.task ? (existsSync(join(at, j.task)) ? readFileSync(join(at, j.task), "utf8") : undefined) : process.stdin.isTTY ? undefined : await text(process.stdin);
  if (!task?.trim()) { x.note(j.task ? `  There is no ${j.task}, or nothing in it.` : `  Say what to do: put it in a file and name it in "task", or send it in: routes run ${j.id} < task.md`); return 1; }
  const lock = join(dirname(stateFile()), `run-${j.id.replace(/[^\w.-]/g, "_")}.lock`); if (!take(lock)) { x.note(`  "${j.id}" is already running.`); return 75; }
  const halt = new AbortController(), leave = () => halt.abort(); process.once("SIGINT", leave); process.once("SIGTERM", leave);
  try {
    const go = inProgram(task, { ...runner, stop: halt.signal }), started = Date.now();
    const r: Carried<string> = await carry(x.routes, job, (w, h) => { if (!drives(w, runner)) throw new Trouble({ kind: "refused", say: "Routes can't start this one by itself" }, false); return go(w, h); }, {
      ledger, ...(j.check ? { check: () => judge(j.check!, at) } : {}), onStep: (s) => x.note(stepLine(s, x.look)), onWait: (u) => x.note(c.dim(`  Everything is shut. Waiting until ${clock(u)}.`)), onTry: (w) => x.note(c.dim(`  ${short(w.model)} on ${plain(w.name)}, in ${w.program}`)),
    });
    if (halt.signal.aborted) { x.note("  Stopped."); return 130; }
    if (x.json) x.say(JSON.stringify({ job: j.id, ...r, minutes: Math.round((Date.now() - started) / 6000) / 10 }, null, 2)); else { if (r.value !== undefined && r.ok) x.say(r.value); x.note(`\n  ${r.ok ? c.bold(r.say) : r.say}${r.again ? ` The first opens at ${clock(r.again)}.` : ""}${r.why === "nothing_allowed" ? ` See why: routes run ${j.id} --dry` : ""}`); }
    return r.ok ? 0 : r.why === "no_way_open" ? 75 : 1;
  } finally { rmSync(lock, { recursive: true, force: true }); process.off("SIGINT", leave); process.off("SIGTERM", leave); }
}
const text = async (s: NodeJS.ReadableStream) => { let t = ""; for await (const d of s) t += d; return t; };
/** One run of a job at a time. A lock whose owner is gone is taken over. */
function take(lock: string): boolean {
  mkdirSync(dirname(lock), { recursive: true, mode: 0o700 });
  for (let i = 0; i < 2; i++) { try { mkdirSync(lock); writeFileSync(join(lock, "pid"), String(process.pid)); return true; } catch { const pid = Number(existsSync(join(lock, "pid")) ? readFileSync(join(lock, "pid"), "utf8") : 0); let alive = false; try { if (pid) { process.kill(pid, 0); alive = true; } else alive = Date.now() - statSync(lock).mtimeMs < 5000; } catch (e) { alive = (e as NodeJS.ErrnoException).code === "EPERM"; } if (alive) return false; rmSync(lock, { recursive: true, force: true }); } }
  return false;
}
/** The owner's own check: a command that ends well only when the work is good. */
const judge = (cmd: string, cwd: string) => new Promise<true | string>((done) => { let out = ""; const p = spawn(cmd, { shell: true, cwd, stdio: ["ignore", "pipe", "pipe"] }); for (const s of [p.stdout, p.stderr]) s.on("data", (d) => { out = (out + d).slice(-8000); }); p.on("error", (e) => done(e.message)); p.on("close", (code) => done(code === 0 ? true : out.trim() || `It ended with ${code}.`)); });

export interface LeftRow { plan: string; name: string; left?: number; window?: string; resets?: string; out_until?: string; why?: string; as_of?: string; how?: string }
/** What is left of the owner's plans, as far as this machine knows. */
export function leftRows(r: Routes, mine: Mine, s: State, now = Date.now()): LeftRow[] {
  return heldPlans(r, [...mine.tiers, ...(mine.found ?? []).map((f) => f.tier)]).map(({ plan: id, name }) => {
    const m = s.left[id], l = m && leastLeft(m.meters, now), o = Object.entries(s.out).find(([k, v]) => (k === id || k.startsWith(`${id}/`)) && Date.parse(v.until) > now)?.[1], p = r.registry.plans.find((x) => x.id === id)!;
    return { plan: id, name, ...(l ? { left: Math.round(l.left * 100) / 100, window: l.window, ...(l.resets ? { resets: l.resets } : {}), as_of: m!.at } : {}), ...(o ? { out_until: o.until, why: o.why } : {}), ...(l || o ? {} : { how: p.routes.find((x) => x.usage?.text)?.usage?.text ?? "The company's pages don't say where to look." }) };
  });
}
export function leftLines(rows: LeftRow[], o: Look): string {
  const c = pen(o), w = Math.max(...rows.map((r) => r.name.length), 8);
  return rows.map((r) => { const n = r.out_until && r.why === "limit" ? 0 : r.left, bar = n === undefined ? "┄".repeat(20) : `${"━".repeat(Math.round(n * 20))}${"┄".repeat(20 - Math.round(n * 20))}`; return `  ${r.name.padEnd(w)}  ${c.of(r.plan, bar)}  ${r.out_until ? `${r.why === "limit" ? `used up, opens ${clock(r.out_until)}` : r.why === "sign_in" ? "needs you to sign in again" : r.why === "pay" ? "asks for payment" : `shut, tried again from ${clock(r.out_until)}`}` : r.left !== undefined ? `${Math.round(r.left * 100)}% left of the ${r.window}${r.resets ? `, starts again ${clock(r.resets)}` : ""}` : `not known here. ${r.how}`}`; }).join("\n");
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
  if (x.mine.found?.some((f) => f.by === "Codex")) noteLeft(ledger, "openai-chatgpt", await codexLeft());
  const rows = leftRows(r, x.mine, ledger.read()); if (x.json) x.say(JSON.stringify(rows, null, 2)); else x.say(rows.length ? `\n${leftLines(rows, x.look)}\n` : `  No plans are known here yet. Say what you pay for: routes mine`); return 0;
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

/** A job carried in front of you. The plans, rules and engine are the real ones; the limits and the check are made up, and nothing is sent to any AI. */
export async function demo(r: Routes, o: Look, say: (s?: string) => void, quick = false, now = Date.now): Promise<void> {
  const c = pen(o), nap = (ms: number) => new Promise((f) => setTimeout(f, quick ? 0 : ms)), codes = [...Object.keys(r.registry.needs), ...r.all().flatMap((x) => (x.route.spending.prevent ?? []).map((s) => s.code))], ledger = memoryLedger();
  const job: Job = { id: "demo", models: ["glm-5.3-flash", "glm-5.4", "claude-opus-5-6"].filter((m) => r.model(m)), unattended: false, business: false, programs: ["opencode", "claude-code"], mine: ["opencode-go-plus", "vercel-token-pass-plus", "anthropic-claude-ultra"], have: codes, prefer: ["opencode-go"] };
  let used = 0; const at = (h: number) => new Date(now() + h * 36e5).toISOString();
  const once = async (run: number) => { say(`\n  ${c.bold(run === 1 ? "A coding job. Models that will do, smallest first:" : "The same kind of job, the next day:")} ${job.models.join(", ")}\n`); await nap(900);
    const x = await carry(r, job, async (w) => { await nap(1100); if (w.plan === "opencode-go" && ++used === 2) throw new Trouble({ kind: "limit", until: at(2.5), say: "The allowance is used up" }); return w.model; }, { ledger, now, check: (m) => m.endsWith("glm-5.3-flash") ? "2 tests failed" : true, onStep: (s) => say(stepLine(s, o, now())) }); await nap(500); say(`\n  ${c.bold(x.say)}`); };
  const small = (t: string) => c.dim(wrap(t, Math.min(o.width, 88), "  "));
  say(`\n  ${small("A demonstration. The plans, rules and engine are real. The limits and the check are made up, and no AI is asked.")}`);
  await once(1); say(`  ${small("The small model didn't pass, so it stepped up. The plan ran out, so the same model carried on elsewhere. Nobody was asked.")}`);
  ledger.change((s) => { s.out = {}; const k = s.kinds.demo!; k.models[r.model("glm-5.3-flash")!]!.last = [0, 0, 0]; }); await nap(1500);
  await once(2); say(`  ${small("After three misses by the small model, this kind of job begins with the one that passes. The small one gets another go every tenth time.")}`); say(`\n  For your own jobs: ${c.bold("routes run")}. Guide: ${HOME}/docs/carry-on/\n`);
}
