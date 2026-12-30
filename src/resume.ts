// Going on with work that an AI had to leave: who can take it, the owner's yes, and handing it over. `routes heard` acts on what a program told,
// and `routes resume` does the same when its owner comes back. The next AI gets a page in the project's own folder, and nothing by any other way.
import { spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ladder, type Job, type Way } from "./carry.ts";
import { usd } from "./credits.ts";
import { changeHandover, folder, handover, handovers, ownFolder, page, writePage, type Left } from "./handover.ts";
import type { Routes } from "./index.ts";
import { fileLedger, type State } from "./ledger.ts";
import type { Mine } from "./mine.ts";
import { drives, MONEY } from "./programs.ts";
import { PROGRAMS, rulesFor, type Rules } from "./rules.ts";
import { clock, perform, plain, plan, tiersOf, type Ctx } from "./run.ts";
import { pen, wrap, type Look } from "./say.ts";
import { askHere, tell, tellAway, telling } from "./tell.ts";

export interface Option { program: string; name: string; /** The word for the program's own --model. */ model?: string; way?: Way; /** Set when it can't be used now. */ shut?: string; until?: string; /** Allowed, as far as is known, but there is something its owner should know first. */ caution?: string; /** The bill isn't known: the program's own usual model may be on a plan or paid by use. */ unsure?: true }
const TASK = "Read .routes/handover.md in this folder, and carry the work on as it says.";
const has = (cmd: string) => (process.env.PATH ?? "").split(delimiter).some((d) => d && existsSync(join(d, cmd)));
const CMD: Record<string, string> = { "claude-code": "claude", codex: "codex", opencode: "opencode" }, signedIn = (m: Mine, p: string) => p === "opencode" || !!m.found?.some((f) => f.by === PROGRAMS[p]);
/** What the rules name, as a job names models. With none named: any other program here that is signed in. */
const models = (rules: Rules, h: Left, mine: Mine) => rules.next.length ? rules.next.map((n) => n.program ? `program:${n.program}${n.model ? `:${n.model}` : ""}` : n.model!) : ["codex", "opencode", "claude-code"].filter((p) => p !== h.program && has(CMD[p]!) && signedIn(mine, p)).map((p) => `program:${p}`);
const jobFor = (r: Routes, h: Left, rules: Rules, mine: Mine, alone: boolean): Job => ({ id: "resume", models: models(rules, h, mine), unattended: alone, business: rules.business, noExtraSpend: true, programs: Object.keys(PROGRAMS), mine: tiersOf(r, mine), have: mine.met, accept: rules.accept, credits: rules.credits });
const modelFor = (r: Routes, x: { route: string; model: string; program: string }) => { const id = r.one(x.route, { model: x.model })?.model_id ?? x.model.split("/").pop()!; return x.program === "opencode" ? `${x.route.split("/")[0]}/${id}` : id; };
/** Who could go on, in the order the owner gave, with what is already paid for first. */
export function options(r: Routes, h: Left, rules: Rules, mine: Mine, s: State, now = Date.now()): Option[] {
  const job = jobFor(r, h, rules, mine, false); if (!job.models.length) return [];
  const all = ladder(r, job, { read: () => s, change: () => {} }, now).flatMap((g): Option[] => [
    ...g.ways.filter((w) => drives(w) && w.program !== "local").map((w): Option => ({ program: w.program, way: w, name: `${PROGRAMS[w.program]}${w.ask_for ? ` with ${w.model.split("/").pop()}` : ""}${w.pays ? `, by credit at ${w.name.replace(/, by credit$/, "")}` : ""}`, ...(w.ask_for ? { model: w.program === "opencode" ? `${w.pays?.seller ?? w.plan}/${w.ask_for}` : w.ask_for } : {}) })),
    ...g.shut.filter((x) => x.program === "opencode" && !x.route.includes("/") ? has("opencode") : drives(x)).map((x): Option => !x.route.includes("/") ? { program: "opencode", name: "OpenCode with its own usual model", unsure: true } : { program: x.program, name: `${PROGRAMS[x.program]}${/usual model$/.test(x.model) ? "" : ` with ${x.model.split("/").pop()}`}`, ...(/usual model$/.test(x.model) ? {} : { model: modelFor(r, x) }), ...(x.unsure ? { caution: x.settle && r.registry.needs[x.settle]?.say ? `Make sure of this first. ${r.registry.needs[x.settle]!.say}` : x.why } : { shut: x.why, ...(x.until ? { until: x.until } : {}) }) }),
  ]).map((o): Option => !has(CMD[o.program]!) ? { ...o, shut: "It isn't on this machine." } : o);
  const open = all.filter((o) => !o.shut); return [...open.filter((o) => !o.way?.pays), ...open.filter((o) => o.way?.pays), ...all.filter((o) => o.shut)].filter((o, i, l) => l.findIndex((y) => y.name === o.name) === i);
}
const nobody = { program: "", id: "", at: "", cwd: "", why: "limit", state: "waiting" } as Left;
/** What the rules would really use with nobody there, and why the rest is shut: told when they are written, not found out in the night. */
export const outlook = (r: Routes, rules: Rules, mine: Mine, look: Look) => plan(ladder(r, jobFor(r, nobody, rules, mine, true), fileLedger()).map((g) => ({ ...g, ways: g.ways.filter((w) => drives(w) || w.pays), shut: g.shut.filter((x) => drives(x) || !x.route.includes("/")) })).filter((g) => g.ways.length || g.shut.length), look, (w) => drives(w));
/** What only the owner can settle before any of it runs with nobody there: a setting they have made, or a silence they choose to live with. */
export function unsettled(r: Routes, rules: Rules, mine: Mine): { code: string; ask: string; name: string; where?: string }[] {
  const out: { code: string; ask: string; name: string; where?: string }[] = []; for (const x of ladder(r, jobFor(r, nobody, rules, mine, true), { read: () => ({ version: 1, out: {}, left: {}, seen: {}, kinds: {}, spent: {} }), change: () => {} }).flatMap((g) => g.shut)) if (x.settle && drives(x) && !out.some((y) => y.code === x.settle)) { const s = r.route(x.route)?.route.spending.prevent?.find((y) => y.code === x.settle); out.push({ code: x.settle, ask: x.why, name: plain(x.name), ...(s ? { where: s.where } : {}) }); } return out; }
const usable = (o: Option) => !o.shut;
export const why = (h: Left) => ({ limit: "has run out", pay: "asks for payment", no_model: "no longer has the model", sign_in: "needs you to sign in again", busy: "stopped: the service is busy" } as Record<string, string>)[h.why] ?? "has stopped";
const cli = () => join(dirname(realpathSync(fileURLToPath(import.meta.url))), `cli.${import.meta.url.endsWith(".ts") ? "ts" : "js"}`), quote = (s: string) => `'${s.replaceAll("'", `'\\''`)}'`;
/** A terminal window of the owner's own, with the next AI in it. On a Mac a .command file opens in whichever terminal they use, and needs no permission to control it. */
function openWindow(h: Left): boolean {
  const f = join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "handovers", `${h.id}.command`), line = `${quote(process.execPath)} ${quote(cli())} resume ${h.id} --yes`;
  writeFileSync(f, `#!/bin/sh\ncd ${quote(h.cwd)} || exit 1\nclear\n${line}\n`, { mode: 0o700 }); chmodSync(f, 0o700);
  const go = process.env.ROUTES_OPEN ? [process.env.ROUTES_OPEN, f] : process.platform === "darwin" ? ["open", f] : has("x-terminal-emulator") && process.env.DISPLAY ? ["x-terminal-emulator", "-e", f] : undefined; if (!go || !(go[0]!.includes("/") || has(go[0]!))) return false; spawn(go[0]!, go.slice(1), { detached: true, stdio: "ignore" }).on("error", () => {}).unref(); return true;
}
/** Only one question on the screen for each program, however many conversations stopped at once. */
function alone(program: string): (() => void) | undefined { const d = join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "handovers", `.asking-${program}`); try { if (Date.now() - statSync(d).mtimeMs > 65 * 6e4) rmSync(d, { recursive: true, force: true }); } catch { /* nobody is asking */ } try { mkdirSync(d); } catch { return undefined; } return () => rmSync(d, { recursive: true, force: true }); }

/** A program said its turn ended. Tells the owner, asks, or goes on, as their rules say. */
export async function act(id: string, x: Ctx): Promise<void> {
  const h = handover(id); if (!h || h.state !== "waiting") return; const { rules, unagreed } = rulesFor(h.cwd), t = telling(), title = `${PROGRAMS[h.program]} ${why(h)}`, where = `In ${folder(h)}${h.until ? `, until ${clock(h.until)}` : ""}.`, note = unagreed ? " This folder has rules you haven't agreed to: routes rules" : "";
  if (["sign_in", "busy", "refused"].includes(h.why) || rules.when === "tell") { await tell(title, `${where} To go on with another: routes resume${note}`, t); return; }
  const first = options(x.routes(), h, rules, x.mine, fileLedger().read()).find(usable);
  if (!first) { const o = options(x.routes(), h, rules, x.mine, fileLedger().read())[0]; await tell(title, `${where} Nothing else you allow is open${o?.shut ? `. ${o.name}: ${o.shut}` : "."}${note}`, t); return; }
  if (rules.when === "go" && handovers().filter((y) => y.cwd === h.cwd && y.state === "taken" && Date.now() - Date.parse(y.taken_at ?? y.at) < 36e5).length < 3) { await goAlone(h, rules, x); return; }
  const free = alone(h.program); if (!free) return;
  try {
    if (t.away) void tellAway(t.away, title, `${where} You are asked on your computer whether ${first.name} may go on.`);
    const yes = t.here ? await askHere("Routes", `${title}. ${where}\n\nGo on with ${first.name}?${first.way?.pays ? ` That is paid by use, and up to ${usd(first.way.pays.most)} is left of your limit.` : ""}${first.caution ? `\n\n${first.caution}` : ""}${note ? `\n\n${note.trim()}` : ""}`, "Go on") : undefined;
    if (yes === false) { changeHandover(id, (y) => { y.state = "left"; }); return; }
    if (yes && openWindow(h)) return;
    await tell(title, `${where} To go on with ${first.name}: routes resume`, { here: t.here });
  } finally { free(); }
}
/** With nobody there. The same engine as `routes run`: the same rules, limits and check, and the next way when one shuts. */
async function goAlone(h: Left, rules: Rules, x: Ctx): Promise<number> {
  const said: string[] = [], log: string[] = [], where = `In ${folder(h)}.`; let by = "", why_ = ""; writePage(h); changeHandover(h.id, (y) => { y.state = "taken"; y.taken_at = new Date().toISOString(); });
  const args: Record<string, string[]> = rules.may === "change" ? { "claude-code": ["--permission-mode", "acceptEdits"], codex: ["--sandbox", "workspace-write"] } : { "claude-code": ["--permission-mode", "plan"], codex: ["--sandbox", "read-only"], opencode: ["--agent", "plan"] };
  const code = await perform({ id: `resume-${h.id}`, kind: "carry-on", models: models(rules, h, x.mine), unattended: true, business: rules.business, no_extra_spend: true, accept: rules.accept, credits: rules.credits, args, ...(rules.check ? { check: rules.check } : {}) }, { ...x, json: false, dry: false, again: false, look: { colour: false, width: 90 }, ask: undefined as any, say: (s = "") => { said.push(s); }, note: (s) => { log.push(s); x.note(s); }, done: (r) => { by = r.way?.program ?? r.steps.at(-1)?.way.program ?? ""; why_ = r.again ? ` The first opens at ${clock(r.again)}.` : ""; } }, h.cwd, TASK);
  writeFileSync(join(ownFolder(h.cwd), "answer.md"), `${said.join("\n")}\n\n---\n\n${log.join("\n")}\n`); changeHandover(h.id, (y) => { if (by) { y.to = by; y.ended_at = new Date().toISOString(); } if (code !== 0) y.state = "waiting"; });
  const who = PROGRAMS[by] ?? "The next AI"; await tell(code === 0 ? `${who} went on and finished` : code === 75 ? "Nothing you allow is open" : `${who} stopped`, `${where} ${code === 75 ? `${PROGRAMS[h.program]} ${why(h)}.${why_}` : `What happened is in .routes/answer.md.`}${code === 0 ? "" : " To go on yourself: routes resume"}`); return code;
}
/** `routes resume [id] [--with codex] [--dry] [--alone]`, for somebody at a terminal. */
export async function resume(argv: string[], x: Ctx, yes: boolean): Promise<number> {
  const c = pen(x.look), i = argv.indexOf("--with"), wanted = i >= 0 ? argv[i + 1] : undefined, id = argv.find((a, n) => !a.startsWith("--") && (i < 0 || n !== i + 1)), cwd = realpathSync(process.cwd()), waiting = handovers().filter((h) => h.state !== "taken");
  const h = id ? handover(id) : waiting.find((y) => { try { return realpathSync(y.cwd) === cwd; } catch { return false; } }) ?? (waiting.length === 1 ? waiting[0] : undefined);
  if (!h) { x.note(id ? `  Nothing by the name "${id}" is known.` : waiting.length ? `  Nothing waits in this folder. Elsewhere:\n\n${waiting.slice(0, 8).map((y) => `    ${c.bold(`routes resume ${y.id}`)}  ${folder(y)}, ${PROGRAMS[y.program]} ${why(y)} on ${y.at.slice(0, 10)} at ${clock(y.at)}`).join("\n")}` : "  Nothing waits. When an AI program runs out, what it was doing is noted here, if it is connected: routes connect"); return 1; }
  if (!existsSync(h.cwd)) { x.note(`  The folder ${h.cwd} is gone.`); return 1; }
  const { rules, unagreed, file } = rulesFor(h.cwd); if (unagreed) x.note(`  ${wrap(`There are rules in ${file} that you haven't agreed to, so they aren't followed. To read them: routes rules`, x.look.width - 2, "  ")}`);
  if (x.dry) { x.say(page(h)); x.note(c.dim("  That is the whole of what the next AI would be given. Nothing was started or written.")); return 0; }
  if (argv.includes("--alone")) return goAlone(h, rules, x);
  const pick = (all: Option[]) => all.filter((o) => !wanted || o.program === ({ claude: "claude-code" }[wanted] ?? wanted)); const all = pick(options(x.routes(), h, rules, x.mine, fileLedger().read())), o = all.find(usable);
  x.note(`\n  ${wrap(`${PROGRAMS[h.program]} ${why(h)} in ${folder(h)}${h.until && Date.parse(h.until) > Date.now() ? `. It opens again at ${clock(h.until)}${h.program === "claude-code" ? ", and may then start by itself: close that window, or it is told that another went on" : ""}` : ""}.`, x.look.width - 2, "  ")}`);
  if (!o) { x.note(`\n  Nothing else can go on now.${all.length ? `\n${all.map((y) => `  ${y.name}: ${y.shut ?? ""}${y.until ? ` Opens ${clock(y.until)}.` : ""}`).join("\n")}` : " Sign in to Codex, OpenCode or Claude Code, or name what may be used: routes rules new"}\n`); return 75; }
  if (o.caution) x.note(`  ${c.dim(wrap(o.caution, x.look.width - 2, "  "))}`);
  if (o.unsure) x.note(`  ${wrap("OpenCode's own usual model may be paid by use. To be sure, name one in your rules: opencode with glm-5.4", x.look.width - 2, "  ")}`); if (o.way?.pays) x.note(`  ${wrap(`${o.name} is paid by use: ${usd(o.way.pays.row[1])} in and ${usd(o.way.pays.row[2])} out for a million tokens. In a window of its own nothing here can count or stop what it spends, so set a limit on the key at the seller too.`, x.look.width - 2, "  ")}`);
  if (!yes) { if (!x.ask) { x.note(`  ${o.name} could go on. Nobody is here to say yes: add --yes, or --alone for a job with nobody there.`); return 1; } const a = (await x.ask(`\n  Go on with ${o.name}? [y/n] `)).trim().toLowerCase(); if (!a.startsWith("y")) { x.note("  Left as it is. It waits here: routes resume"); return 1; } }
  writePage(h); changeHandover(h.id, (y) => { y.state = "taken"; y.to = o!.program; y.taken_at = new Date().toISOString(); });
  x.note(c.dim(`\n  It reads .routes/handover.md first. Starting ${o.name}.\n`)); const cmd = o.program === "opencode" ? ["opencode", ...(o.model ? ["--model", o.model] : []), "--prompt", TASK] : [CMD[o.program]!, ...(o.model ? ["--model", o.model] : []), TASK], env = { ...process.env }; for (const k of MONEY[o.program] ?? []) if (!(o.way?.pays && /_API_KEY$/.test(k))) delete env[k]; delete env.ROUTES_HEARD;
  return new Promise((done) => { const p = spawn(cmd[0]!, cmd.slice(1), { cwd: h.cwd, env, stdio: "inherit" }), hold = () => {}; process.on("SIGINT", hold); p.on("error", (e) => { process.off("SIGINT", hold); changeHandover(h.id, (y) => { y.state = "waiting"; }); x.note(`  ${o!.name} didn't start: ${e.message}`); done(1); }); p.on("close", (code) => { process.off("SIGINT", hold); changeHandover(h.id, (y) => { y.ended_at = new Date().toISOString(); }); done(code ?? 1); }); });
}
