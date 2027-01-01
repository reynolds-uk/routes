// Going on with work that an AI had to leave: who can take it, the owner's yes, and handing it over. `routes heard` acts on what a program told,
// and `routes resume` does the same when its owner comes back. The next AI gets a page in the project's own folder, and nothing by any other way.
import { spawn } from "./later.ts";
import { chmodSync, existsSync, mkdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ladder, type Job, type Way } from "./carry.ts";
import { listening } from "./connect.ts";
import { usd } from "./credits.ts";
import { changeHandover, folder, handover, handovers, ownFolder, page, recordLeft, TASK, writePage, type Left } from "./handover.ts";
import type { Routes } from "./index.ts";
import { fileLedger, type State } from "./ledger.ts";
import type { Mine } from "./mine.ts";
import { comes, fill, isOurs, OURS, ownServer, plug, SHARED, plugs, has as onPath, speaks, without } from "./plugs.ts";
import { drives, oddModel } from "./programs.ts";
import { nameOf, rulesFor, type Rules } from "./rules.ts";
import { clock, judge, perform, plain, plan, tiersOf, type Ctx } from "./run.ts";
import { quiet } from "./quiet.ts";
import { copy, since, tooWide, type Copy } from "./safe.ts";
import { pen, wrap, type Look } from "./say.ts";
import { askAway, askHere, tell, tellAway, telling } from "./tell.ts";
import { count, event, expect, forget, lastTalk, lately, note, results, talkedIn, times, work, type Work } from "./work.ts";
import { background, caller, close, hold, others, processes, stands } from "./writer.ts";

export interface Option { program: string; name: string; /** The word for the program's own --model. */ model?: string; way?: Way; /** Set when it can't be used now. */ shut?: string; until?: string; /** Allowed, as far as is known, but there is something its owner should know first. */ caution?: string; /** The bill isn't known: the program's own usual model may be on a plan or paid by use. */ unsure?: true }
const has = (cmd: string) => onPath(cmd), CMD = (id: string) => plug(id)?.command ?? id, signedIn = (m: Mine, p: string) => p === "opencode" || !!m.found?.some((f) => f.by === nameOf(p));
/** Of the others that come with Routes, only one that its owner has connected is offered unasked. */
const joined = (cmd: string) => listening({ home: homedir(), path: "", run: [] }, cmd);
/** Programs that could go on when the owner has named none: those here and signed in, by name. The order says nothing of which is better. */
const unnamed = (h: Left, mine: Mine) => plugs().filter((p) => p.id !== h.program && has(p.command) && (isOurs(p.id) ? signedIn(mine, p.id) : !comes(p.id) || joined(p.command))).map((p) => p.id).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
/** The one that has passed its owner's own check more often here goes first, once each has been tried three times. Before that nothing is said of any of them. */
export function ranked(ids: string[]): { ids: string[]; by?: string } {
  const r = results(), share = (id: string) => r[id] ? r[id].passed / r[id].of : 0; if (ids.length < 2 || ids.some((id) => (r[id]?.of ?? 0) < 3)) return { ids }; const l = [...ids].sort((a, b) => share(b) - share(a)); if (share(l[0]!) === share(l[1]!)) return { ids };
  return { ids: l, by: l.map((id) => `${nameOf(id)} passed your check ${r[id]!.passed} times of ${r[id]!.of}`).join(", ") };
}
/** What the rules name, as a job names models. With none named: any other program here that is signed in. */
const models = (rules: Rules, h: Left, mine: Mine) => rules.next.length ? rules.next.map((n) => n.program ? `program:${n.program}${n.model ? `:${n.model}` : ""}` : n.model!) : ranked(unnamed(h, mine)).ids.map((p) => `program:${p}`);
const jobFor = (r: Routes, h: Left, rules: Rules, mine: Mine, alone: boolean): Job => ({ id: "resume", models: models(rules, h, mine).filter((m) => { const p = /^program:([\w-]+)/.exec(m)?.[1]; return !p || isOurs(p); }), unattended: alone, business: rules.business, noExtraSpend: true, programs: OURS.map((p) => p.id), mine: tiersOf(r, mine), have: mine.met, accept: rules.accept, credits: rules.credits });
const modelFor = (r: Routes, x: { route: string; model: string; program: string }) => { const id = r.one(x.route, { model: x.model })?.model_id ?? x.model.split("/").pop()!; return x.program === "opencode" ? `${x.route.split("/")[0]}/${id}` : id; };
/** Who could go on, in the order the owner gave, with what is already paid for first. */
export function options(r: Routes, h: Left, rules: Rules, mine: Mine, s: State, now = Date.now()): Option[] {
  const odd = oddModel(s), job = jobFor(r, h, rules, mine, false), theirs = (m: string): Option | undefined => { const x = /^program:([\w-]+)(?::(.+))?$/.exec(m); if (!x || isOurs(x[1]!)) return undefined; return { program: x[1]!, name: `${nameOf(x[1]!)}${x[2] ? ` with ${x[2]}` : ""}`, ...(x[2] ? { model: x[2] } : {}), unsure: true }; };
  const all = models(rules, h, mine).flatMap((m): Option[] => { const own = theirs(m); return own ? [own] : ladder(r, { ...job, models: [m] }, { read: () => s, change: () => {} }, now).flatMap((g): Option[] => [
    ...g.ways.filter((w) => drives(w) && w.program !== "local").map((w): Option => ({ program: w.program, way: w, name: `${nameOf(w.program)}${w.ask_for ? ` with ${w.model.split("/").pop()}` : ""}${w.pays ? `, by credit at ${w.name.replace(/, by credit$/, "")}` : ""}`, ...(w.ask_for ? { model: w.program === "opencode" ? `${w.pays?.seller ?? w.plan}/${w.ask_for}` : w.ask_for } : {}) })),
    ...g.shut.filter((x) => x.program === "opencode" && !x.route.includes("/") ? has("opencode") : drives(x)).map((x): Option => !x.route.includes("/") ? { program: "opencode", name: "OpenCode with its own usual model", unsure: true } : { program: x.program, name: `${nameOf(x.program)}${/usual model$/.test(x.model) ? "" : ` with ${x.model.split("/").pop()}`}`, ...(/usual model$/.test(x.model) ? {} : { model: modelFor(r, x) }), ...(x.unsure ? { caution: x.settle && r.registry.needs[x.settle]?.say ? `Make sure of this first. ${r.registry.needs[x.settle]!.say}` : x.why } : { shut: x.why, ...(x.until ? { until: x.until } : {}) }) }),
  ]); }).map((o): Option => !has(CMD(o.program)) ? { ...o, shut: "It isn't on this machine." } : odd && o.program === "codex" && !o.model && !o.shut ? { ...o, shut: `It is set to ${odd}, which it doesn't offer on this account. In Codex, type /model and choose another.` } : o);
  const open = all.filter((o) => !o.shut); return [...open.filter((o) => !o.way?.pays), ...open.filter((o) => o.way?.pays), ...all.filter((o) => o.shut)].filter((o, i, l) => l.findIndex((y) => y.name === o.name) === i);
}
const nobody = { program: "", id: "", at: "", cwd: "", why: "limit", state: "waiting" } as Left;
/** What the rules would really use with nobody there, and why the rest is shut: told when they are written, not found out in the night. */
export const outlook = (r: Routes, rules: Rules, mine: Mine, look: Look) => plan(ladder(r, jobFor(r, nobody, rules, mine, true), fileLedger()).map((g) => ({ ...g, ways: g.ways.filter((w) => drives(w) || w.pays), shut: g.shut.filter((x) => drives(x) || !x.route.includes("/")) })).filter((g) => g.ways.length || g.shut.length), look, (w) => drives(w));
/** What only the owner can settle before any of it runs with nobody there: a setting they have made, or a silence they choose to live with. */
export function unsettled(r: Routes, rules: Rules, mine: Mine): { code: string; ask: string; name: string; where?: string }[] {
  const out: { code: string; ask: string; name: string; where?: string }[] = []; for (const x of ladder(r, jobFor(r, nobody, rules, mine, true), { read: () => ({ version: 1, out: {}, left: {}, seen: {}, kinds: {}, spent: {} }), change: () => {} }).flatMap((g) => g.shut)) if (x.settle && drives(x) && !out.some((y) => y.code === x.settle)) { const s = r.route(x.route)?.route.spending.prevent?.find((y) => y.code === x.settle); out.push({ code: x.settle, ask: x.why, name: plain(x.name), ...(s ? { where: s.where } : {}) }); } return out; }
const usable = (o: Option) => !o.shut;
/** Which to offer, and why that one. With more than one open and nothing to go by, nobody is put first: the person picks. */
export function choice(r: Routes, h: Left, rules: Rules, mine: Mine, s: State): { first?: Option; pick: Option[]; all: Option[]; why: string } {
  const all = options(r, h, rules, mine, s), open = all.filter(usable), free = open.filter((o) => !o.way?.pays), pick = free.length ? free : open, by = rules.next.length ? undefined : ranked(unnamed(h, mine)).by;
  return { all, pick, ...(pick[0] && (rules.next.length || by || pick.length === 1) ? { first: pick[0] } : {}), why: rules.next.length ? "It is the first in your rules that is open." : pick.length === 1 ? "It is the only other one open here." : by ? `By your own results: ${by}.` : "Your rules don't say which, and there isn't enough to go by yet, so you pick." };
}
export const why = (h: Left) => ({ limit: "has run out", pay: "asks for payment", no_model: "no longer has the model", sign_in: "needs you to sign in again", busy: "stopped: the service is busy", moved: "hands its work on" } as Record<string, string>)[h.why] ?? "has stopped";
/** What isn't known of the next AI is told, and not put as a question that nobody can answer there. */
const aside = (s: string) => /\?$/.test(s) ? `Not known from here, and nothing waits for it. Look if it matters to you: ${s}` : s;
const cli = () => join(dirname(realpathSync(fileURLToPath(import.meta.url))), `cli.${import.meta.url.endsWith(".ts") ? "ts" : "js"}`), quote = (s: string) => `'${s.replaceAll("'", `'\\''`)}'`;
/** A terminal window of the owner's own, with the next AI in it. On a Mac a .command file opens in whichever terminal they use, and needs no permission to control it. */
export function startNext(h: Left, o: Pick<Option, "program" | "name">): boolean {
  const f = join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "handovers", `${h.id}.command`), line = `${quote(process.execPath)} ${quote(cli())} resume ${h.id} --yes --with ${o.program}`;
  writeFileSync(f, `#!/bin/sh\ncd ${quote(h.cwd)} || exit 1\nclear\n${line}\n`, { mode: 0o700 }); chmodSync(f, 0o700);
  const go = process.env.ROUTES_OPEN ? [process.env.ROUTES_OPEN, f] : process.platform === "darwin" ? ["open", f] : has("x-terminal-emulator") && process.env.DISPLAY ? ["x-terminal-emulator", "-e", f] : undefined; if (!go || !(go[0]!.includes("/") || has(go[0]!))) return false; spawn(go[0]!, go.slice(1), { detached: true, stdio: "ignore" }).on("error", () => {}).unref(); return true;
}
/** Only one question on the screen for each program, however many conversations stopped at once. */
function alone(program: string): (() => void) | undefined { const d = join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "handovers", `.asking-${program}`); try { if (Date.now() - statSync(d).mtimeMs > 65 * 6e4) rmSync(d, { recursive: true, force: true }); } catch { /* nobody is asking */ } try { mkdirSync(d); } catch { return undefined; } return () => rmSync(d, { recursive: true, force: true }); }

/** A program said its turn ended. Tells the owner, asks, or goes on, as their rules say. */
export async function act(id: string, x: Ctx): Promise<void> {
  const h = handover(id); if (!h || h.state !== "waiting") return; const { rules, unagreed } = rulesFor(h.cwd), t = telling(), title = `${nameOf(h.program)} ${why(h)}`, where = `In ${folder(h)}${h.until ? `, until ${clock(h.until)}` : ""}.`, note_ = unagreed ? " This folder has rules you haven't agreed to: routes rules" : "";
  if (["sign_in", "busy", "refused"].includes(h.why) || rules.when === "tell") { await tell(title, `${where} To go on with another: routes resume${note_}`, t); return; }
  if (tooWide(h.cwd)) { await tell(title, `It was in your home folder and not in a project, so nobody is asked to go on there.${h.until ? ` It opens again at ${clock(h.until)}.` : ""} To go on all the same: routes resume`, t); return; }
  const c = choice(x.routes(), h, rules, x.mine, fileLedger().read()), first = c.first ?? c.pick[0];
  if (!first) { const o = c.all[0]; await tell(title, `${where} Nothing else you allow is open${o?.shut ? `. ${o.name}: ${o.shut}` : "."}${note_}`, t); return; }
  // By itself only where it is settled who goes on. Where it isn't, going on by itself would be our choice, not theirs.
  // Nor where the first keeps its work in the background and its own server doesn't say that it has stopped: then only the person can.
  const still = h.proc?.shared ? (await quiet(h.program, h.cwd, h.session)).is !== "idle" : false;
  if (rules.when === "go" && c.first && isOurs(c.first.program) && !still && handovers().filter((y) => y.cwd === h.cwd && y.state === "taken" && Date.now() - Date.parse(y.taken_at ?? y.at) < 36e5).length < 3) { await goAlone(h, rules, x); return; }
  const free = alone(h.program); if (!free) return; began(h, first); event(h.id, "asked", { say: "on the screen" });
  try {
    // On the phone only what could go on with nobody at the computer, within the company's rules, and never what costs more.
    const far = t.away && t.answer ? c.pick.filter((o) => !o.way?.pays && !still && couldAlone(x.routes(), h, rules, x.mine).has(o.program)).slice(0, 2) : [], stop = new AbortController();
    if (t.away && !far.length) void tellAway(t.away, title, `${where} You are asked on your computer ${c.first ? `whether ${first.name} may go on` : "which may go on"}.`);
    const two = c.first ? [first] : c.pick.slice(0, 2), press = two.map((o) => two.length === 1 ? "Go on" : o.name), more = [first.way?.pays ? `That is paid by use, and up to ${usd(first.way.pays.most)} is left of your limit.` : "", c.first && first.caution ? aside(first.caution) : "", c.first ? "" : `${c.why}${c.pick.length > 2 ? ` More: ${c.pick.slice(2).map((o) => o.name).join(", ")}, with routes resume.` : ""}`, still ? `${nameOf(h.program)} keeps its work in the background, so you are asked whether it has stopped. The files are copied so that you can go back.` : !h.proc?.shared && plug(h.program)?.stop === "close" ? `${nameOf(h.program)} is closed first, so that two AIs don't change the same files, and the files are copied so that you can go back.` : "The files are copied first, so that you can go back.", note_.trim()].filter(Boolean);
    const watch = setInterval(() => { if (handover(id)?.state !== "waiting") stop.abort(); }, 1500);
    const here = t.here ? askHere("Routes", `${title}. ${where}\n\n${c.first ? `Go on with ${first.name}?` : "Which should go on?"}\n\n${more.join("\n\n")}`, press as [string], 60, stop.signal).then((y) => y === undefined ? undefined : { y, on: "here" as const }) : Promise.resolve(undefined), away = far.length ? askAway(t.away!, title, `${where} ${far.length > 1 ? "Which should go on" : `Go on with ${far[0]!.name}`}? Nobody need be at the computer. It ${t.answer === "change" ? "may change files, which are copied first" : "may only read"}.`, far.map((o) => o.name), { stop: stop.signal }).then((y) => y === undefined ? undefined : { y, on: "phone" as const }) : Promise.resolve(undefined);
    // The first real answer counts, from wherever it comes. The other question is taken away.
    const got = await new Promise<{ y: string | false; on: "here" | "phone" } | undefined>((done) => { let n = 0; for (const p of [here, away]) void p.catch(() => undefined).then((a) => { if (a) done(a); else if (++n === 2) done(undefined); }); }); clearInterval(watch); stop.abort(); const said = got?.y;
    if (handover(id)?.state !== "waiting") return;
    if (got?.on === "phone" && said) { const o = far.find((y) => y.name === said)!; event(h.id, "yes", { say: "on your phone" }); await goAlone(h, { ...rules, next: [{ program: o.program }], credits: {}, may: t.answer! }, x); return; }
    if (said === false) { event(h.id, "no", got!.on === "phone" ? { say: "on your phone" } : {}); changeHandover(id, (y) => { y.state = "left"; }); return; }
    if (said && startNext(h, two[press.indexOf(said)] ?? first)) return;
    await tell(title, `${where} To go on${c.first ? ` with ${first.name}` : ""}: routes resume`, { here: t.here });
  } finally { free(); }
}
/** The programs that could go on with nobody at the computer, as far as rules and limits are known. */
const couldAlone = (r: Routes, h: Left, rules: Rules, mine: Mine) => new Set(ladder(r, jobFor(r, h, rules, mine, true), fileLedger()).flatMap((g) => g.ways).filter((w) => drives(w) && !w.pays).map((w) => w.program));
/** Begins the record, or finds it. */
const began = (h: Left, o?: Option, alone_ = false, rehearsal = false): Work => note(h.id, (w) => { if (o) { w.to = o.program; if (o.model) w.model = o.model; } w.alone = alone_; if (!w.events.length) w.events.push({ at: h.at, what: h.why === "moved" ? "moved" : "ran_out", who: h.program }); }, { id: h.id, folder: h.cwd, from: h.program, alone: alone_, ...(rehearsal ? { rehearsal: true as const } : {}) })!;
interface Safe { free: () => void; copy: Copy }
/** What must be true before another AI touches the files: the first has stopped, nothing else is at work there, and what is there can be put back.
 *  Each is looked up, not supposed. What can't be shown is put to the person, and with nobody there it doesn't go on. */
async function makeSafe(h: Left, o: Pick<Option, "program" | "name">, x: Ctx, say: (s: string) => void): Promise<Safe | string> {
  const first = nameOf(h.program), ask = async (q: string) => !!x.ask && (await x.ask(`\n  ${wrap(q, x.look.width - 2, "  ")} [y/n] `)).trim().toLowerCase().startsWith("y"), no = (s: string) => { event(h.id, "refused", { say: s }); return s; };
  const s = stands(h.proc), q = s.is === "unknown" && s.background ? await quiet(h.program, h.cwd, h.session, true) : undefined; let told = false, shown = false;
  if (q?.is === "idle") { shown = true; event(h.id, q.stopped ? "told_to_stop" : "found_stopped", { who: h.program }); say(`${first} ${q.stopped ? "was told to stop this task, and did" : "says that nothing of it is at work here"}. If its window is still open, leave it alone until ${o.name} has finished.`); }
  else if (s.is === "gone") event(h.id, "found_stopped", { who: h.program });
  else if (s.is === "open" && plug(h.program)?.stop === "close") {
    const c = await close(s.proc, h.cwd); if (!c.closed) return no(`${first} is still open, and it couldn't be closed from here. Close it yourself, then: routes resume ${h.id}`);
    event(h.id, "closed", { who: h.program }); const back = h.session && plug(h.program)?.come_back && /^[\w-]+$/.test(h.session) ? fill(plug(h.program)!.come_back!, { session: h.session }).join(" ") : undefined; say(`${first} is closed.${back ? " Its conversation is kept. To go back to it later:" : ""}`); if (back) x.note(`    ${back}`);
    if (c.left.length) { const l = `${first} left ${c.left.length === 1 ? "something" : `${c.left.length} things`} running that it had started: ${c.left.map((p) => p.command.slice(0, 80)).join("; ")}.`; if (!await ask(`${l} Is that all right to leave running?`)) return no(`${l} It may still change files here, so nothing went on.`); }
  } else {
    const l = s.is === "unknown" && s.background ? `${first} keeps its work in the background, so closing its window doesn't stop it, and Routes never closes what its other windows share. To stop a task that is still going: ${SHARED[h.program]?.stop ?? "stop it there"}.` : s.is === "open" ? `${first} is still open. Routes doesn't close it, because it may be at work elsewhere too.` : `Whether ${first} has stopped can't be seen from here.`;
    if (!await ask(`${l} Has it stopped working in this folder?`)) return no(`${l} Two AIs must not change the same files, so nothing went on.`); told = true; event(h.id, "said_stopped", { who: h.program });
  }
  // Where its owner has just said that the first has stopped here, a window of its that is still open isn't asked about a second time.
  // Nor one whose work is all in the server that has just been asked. One with a server of its own is still looked at.
  const near = others(h.cwd, plugs().map((p) => p.command).filter((c) => !(told && c === CMD(h.program))), h.proc ? [h.proc] : [], (n, line) => shown && n === CMD(h.program) && !new RegExp(`\\s(?:${SHARED[h.program]?.flag || "(?!)"}|exec|e)\\b`).test(line));
  if (!near || near.length) { const l = near ? `${[...new Set(near.map((p) => plugs().find((y) => y.command === p.command)?.name ?? p.command))].join(" and ")} ${new Set(near.map((p) => p.command)).size > 1 ? "are" : "is"} open in this folder too (process ${near.map((p) => p.pid).join(", ")}).` : "Whether another AI is at work here can't be seen on this machine."; if (!await ask(`${l} It must not change files while ${o.name} does. Go on?`)) return no(`${l} Nothing went on.`); }
  // One that works in the background has no window here to be seen by. What it told of its work in the last few minutes is all there is to go by.
  const late: string[] = []; for (const p of lately(h.cwd)) if (p !== h.program && background([CMD(p)]).length && (await quiet(p, h.cwd)).is !== "idle") late.push(p); const hid = late.map((p) => CMD(p)); if (hid.length) { const l = `${hid.map((c) => plugs().find((y) => y.command === c)?.name ?? c).join(" and ")} worked in this folder in the last few minutes, and may still be at it in the background.`; if (!await ask(`${l} Has it stopped?`)) return no(`${l} Two AIs must not change the same files, so nothing went on.`); }
  const own = hold(h.cwd, o.program, h.id); if ("held" in own) return no(`${own.held.program && own.held.program !== "routes" ? nameOf(own.held.program) : "Another job"} is at work in ${own.held.folder || "this folder"} already. One at a time.`);
  const c = copy(h.cwd, h.id); note(h.id, (w) => { w.copy = c; });
  if (c.kind === "none") { event(h.id, "not_copied", { say: c.why ?? "" }); if (!await ask(`The files couldn't be copied first: ${c.why}. If it goes wrong, Routes can't put them back. Go on all the same?`)) { own.free(); return no(`The files couldn't be copied first: ${c.why}. So nothing went on.`); } }
  else { event(h.id, "copied"); say(!c.files && !c.left_out.length ? "There are no files here yet, so there was nothing to copy." : `${c.files} file${c.files === 1 ? " is" : "s are"} copied, ${c.kind === "git" ? "inside this project's own git" : "to one side"}.${c.left_out.length ? ` Not in the copy: ${c.left_out.slice(0, 6).map((l) => `${l.name} (${l.why})`).join(", ")}${c.left_out.length > 6 ? ` and ${c.left_out.length - 6} more` : ""}.` : ""}`); }
  return { free: own.free, copy: c };
}
/** Afterwards: what is different, and the owner's own check. */
async function lookAfter(h: Left, s: Safe, check: string | undefined, checked?: boolean): Promise<Work> {
  forget(h.cwd); const d = count(since(h.cwd, s.copy)); note(h.id, (w) => { if (d) w.since = d; });
  const passed = check === undefined ? undefined : checked ?? await judge(check, h.cwd, 30 * 6e4) === true; if (check !== undefined && passed !== undefined) { note(h.id, (w) => { w.check = { command: check, passed }; }); event(h.id, "checked", { ok: passed }); } return work(h.id)!;
}
/** With nobody there. The same engine as `routes run`: the same rules, limits and check, and the next way when one shuts. */
async function goAlone(h: Left, rules: Rules, x: Ctx, next?: string): Promise<number> {
  if (tooWide(h.cwd)) { x.note("  This is your home folder or the whole disk, and not a project. With nobody there, nothing goes on here."); return 1; }
  const said: string[] = [], log: string[] = [], where = `In ${folder(h)}.`, c = choice(x.routes(), h, rules, x.mine, fileLedger().read()), to = c.pick.find((o) => isOurs(o.program)); let by = "", with_ = "", why_ = "", good: boolean | undefined;
  if (!to) { await tell("Nothing you allow is open", `${where} ${nameOf(h.program)} ${why(h)}. To go on yourself: routes resume`); return 75; }
  began(h, to, true); const safe = await makeSafe(h, to, { ...x, ask: undefined as any }, (s) => log.push(s));
  if (typeof safe === "string") { x.note(`  ${safe}`); await tell("Nothing went on", `${where} ${safe}`); return 1; }
  try {
    writePage(h, next); changeHandover(h.id, (y) => { y.state = "taken"; y.taken_at = new Date().toISOString(); }); event(h.id, "started", { who: to.program });
    const args: Record<string, string[]> = Object.fromEntries(OURS.map((p) => [p.id, ((rules.may === "change" ? p.start.change : p.start.read) ?? []).flat()]));
    const code = await perform({ id: `resume-${h.id}`, kind: "carry-on", models: models(rules, h, x.mine).filter((m) => { const p = /^program:([\w-]+)/.exec(m)?.[1]; return !p || isOurs(p); }), unattended: true, business: rules.business, no_extra_spend: true, accept: rules.accept, credits: rules.credits, args, ...(rules.check ? { check: rules.check } : {}) }, { ...x, json: false, dry: false, again: false, held: true, look: { colour: false, width: 90 }, ask: undefined as any, say: (s = "") => { said.push(s); }, note: (s) => { log.push(s); x.note(s); }, done: (r) => { by = r.way?.program ?? r.steps.at(-1)?.way.program ?? ""; with_ = r.way?.model ?? ""; good = r.ok ? true : r.steps.some((s) => s.went === "not_good_enough") ? false : undefined; why_ = r.again ? ` The first opens at ${clock(r.again)}.` : ""; } }, h.cwd, TASK);
    writeFileSync(join(ownFolder(h.cwd), "answer.md"), `${said.join("\n")}\n\n---\n\n${log.join("\n")}\n`); changeHandover(h.id, (y) => { if (by) { y.to = by; y.ended_at = new Date().toISOString(); } if (code !== 0) y.state = "waiting"; });
    note(h.id, (w) => { if (by) w.to = by; if (with_ && !with_.startsWith("program:")) w.model = with_; }); event(h.id, "ended", { ok: code === 0 }); const w = await lookAfter(h, safe, good === undefined ? undefined : rules.check, good);
    const who = by ? nameOf(by) : "The next AI"; await tell(code === 0 ? `${who} went on and finished` : code === 75 ? "Nothing you allow is open" : `${who} stopped`, `${where} ${code === 75 ? `${nameOf(h.program)} ${why(h)}.${why_}` : `${short(w)} What it said is in .routes/answer.md.`}${code === 0 ? "" : " To go on yourself: routes resume"}`); return code;
  } finally { safe.free(); }
}
/** The end of a record in a sentence or two. */
export const short = (w: Work) => { const s = w.since, n = (k: number, one: string) => `${k} file${k === 1 ? "" : "s"} ${one}`; return [s ? s.changed + s.added + s.gone.length ? `${[s.changed && n(s.changed, "changed"), s.added && n(s.added, "added"), s.gone.length && n(s.gone.length, "gone")].filter(Boolean).join(", ")}.` : "No file is different." : "", w.check ? `Your check ${w.check.passed ? "passed" : "didn't pass"}.` : ""].filter(Boolean).join(" "); };
/** A folder as it can be typed. */
const shown = (d: string) => { const h = homedir(), t = d === h || d.startsWith(`${h}/`) ? `~${d.slice(h.length)}` : d; return /^[\w~@%+=:,./-]+$/.test(t) ? t : t.startsWith("~/") ? `~/'${t.slice(2).replaceAll("'", "'\\''")}'` : `'${t.replaceAll("'", "'\\''")}'`; };
/** What was typed besides the flags: what the next AI should do now. */
const words = (argv: string[]) => { const i = argv.indexOf("--with"); return argv.filter((a, n) => !a.startsWith("--") && (i < 0 || n !== i + 1)); };
/** A yes, a no, or what to do next, which is a yes too. A word nobody can place is a no. */
export const reply = (a: string): { go: boolean; next?: string } => { const t = a.trim(); if (/^(?:n|no|nope)\b/i.test(t)) return { go: false }; const y = /^(?:y|yes|yep)\b[\s,.:;-]*/i.exec(t), rest = t.slice(y?.[0].length ?? 0).trim(); return y || /\s/.test(rest) ? { go: true, ...(rest ? { next: rest } : {}) } : { go: false }; };
/** `routes resume [id] [--with codex] [--dry] [--alone] ["what to do next"]`, for somebody at a terminal. */
export async function resume(argv: string[], x: Ctx, yes: boolean): Promise<number> {
  const c = pen(x.look), i = argv.indexOf("--with"), wanted = i >= 0 ? argv[i + 1] : undefined, rest = words(argv), id = rest[0] && !/\s/.test(rest[0]) ? rest.shift() : undefined, next = rest.join(" ").trim() || undefined, cwd = realpathSync(process.cwd()), waiting = handovers().filter((h) => h.state !== "taken");
  const h = id ? handover(id) : waiting.find((y) => { try { return realpathSync(y.cwd) === cwd; } catch { return false; } }) ?? (waiting.length === 1 ? waiting[0] : undefined);
  if (!h) { x.note(id ? `  Nothing by the name "${id}" is known.` : waiting.length ? `  Nothing waits in this folder. Elsewhere:\n\n${waiting.slice(0, 8).map((y) => `    ${c.bold(`routes resume ${y.id}`)}  ${folder(y)}, ${nameOf(y.program)} ${why(y)} on ${y.at.slice(0, 10)} at ${clock(y.at)}`).join("\n")}` : "  Nothing waits. When an AI program runs out, what it was doing is noted here, if it is connected: routes connect"); return 1; }
  if (!existsSync(h.cwd)) { x.note(`  The folder ${h.cwd} is gone.`); return 1; }
  const { rules, unagreed, file } = rulesFor(h.cwd); if (unagreed) x.note(`  ${wrap(`There are rules in ${file} that you haven't agreed to, so they aren't followed. To read them: routes rules`, x.look.width - 2, "  ")}`);
  if (x.dry) { x.say(page(h, undefined, next)); x.note(c.dim("  That is the whole of what the next AI would be given. Nothing was started or written.")); return 0; }
  if (argv.includes("--alone")) return goAlone(h, rules, x, next);
  return goOn(h, rules, x, { yes, ...(wanted ? { wanted } : {}), ...(next ? { next } : {}) });
}
/** `routes move [--with codex] [--dry] [--yes] ["what to do next"]`: the work in this folder goes to another AI now, with nothing run out. The same steps, in the same order, as when something has. */
export async function move(argv: string[], x: Ctx, yes: boolean): Promise<number> {
  const i = argv.indexOf("--with"), word = i >= 0 ? argv[i + 1] : undefined, wanted = word && (plugs().find((p) => p.id === word || p.command === word)?.id ?? word), cwd = realpathSync(process.cwd()), t = lastTalk(cwd, wanted), c = pen(x.look), next = words(argv).join(" ").trim() || undefined;
  const waits = handovers().find((y) => y.state === "waiting" && y.why !== "moved" && y.cwd === cwd && (!t || Date.parse(y.at) >= t.at)); if (waits) return resume([waits.id, ...argv.slice(i, i < 0 ? 0 : i + 2), ...argv.filter((a) => a === "--alone"), ...(next ? [next] : [])], x, yes);
  if (!t) { const near = talkedIn().filter((n) => n.program !== wanted).slice(0, 4), W = x.look.width - 2; x.note(`  ${wrap(near.length ? `No AI that can be moved${wanted ? ` to ${nameOf(wanted)}` : ""} has been at work in this folder, so nothing was moved. The newest elsewhere:` : `No AI has told Routes of work in this folder, so there is nothing to move. Claude Code, Codex, GitHub Copilot and Grok Build tell it at each question, once they are connected and started again: ${c.bold("routes connect")}`, W, "  ")}`); if (near.length) x.note(`\n${near.map((n) => `    ${nameOf(n.program).padEnd(16)}${n.folder.replace(homedir(), "~")}`).join("\n")}\n\n  ${wrap(`Go to that folder first, and type it there: ${c.bold(`cd ${shown(near[0]!.folder)}`)}`, W, "  ")}`); return 1; }
  // Which process it is now. The number it gave may be that of a helper which has gone since, so what is open in the folder is looked at too.
  const cmd = CMD(t.program), all = processes(), open = others(t.folder, [cmd]), proc = (t.pid ? caller(t.pid, cmd, all) : undefined) ?? (open?.length === 1 ? open[0] : !all || !open || open.length ? undefined : { pid: t.pid ?? 0, started: "", command: cmd, ...(background([cmd]).length ? { shared: true as const } : {}) });
  const about = { program: t.program, cwd: t.folder, session: t.session, ...(t.transcript ? { transcript: t.transcript } : {}), ...(proc ? { proc } : {}), why: "moved" as const };
  if (x.dry) { x.say(page({ id: "dry", at: new Date().toISOString(), state: "waiting", ...about }, undefined, next)); x.note(c.dim("  That is the whole of what the next AI would be given. Nothing was started or written.")); return 0; }
  const { rules, unagreed, file } = rulesFor(t.folder); if (unagreed) x.note(`  ${wrap(`There are rules in ${file} that you haven't agreed to, so they aren't followed. To read them: routes rules`, x.look.width - 2, "  ")}`);
  const old = handovers().find((y) => y.why === "moved" && y.session === t.session && y.state !== "taken"), h = old ? changeHandover(old.id, (y) => { Object.assign(y, about, { state: "waiting", at: new Date().toISOString() }); if (!proc) delete y.proc; })! : recordLeft(about); if (!h) { x.note("  That work was moved a moment ago. What happened: routes work"); return 1; }
  const code = await goOn(h, rules, x, { yes, ...(wanted ? { wanted } : {}), ...(next ? { next } : {}) }); if (handover(h.id)?.state === "waiting") changeHandover(h.id, (y) => { y.state = "left"; }); return code;
}
export async function goOn(h: Left, rules: Rules, x: Ctx, m: { yes: boolean; wanted?: string; rehearsal?: boolean; /** What its owner says should be done now. */ next?: string }): Promise<number> {
  const c = pen(x.look), W = x.look.width - 2, line = (s: string) => x.note(`  ${wrap(s, W, "  ")}`), wanted = m.wanted && (plugs().find((p) => p.id === m.wanted || p.command === m.wanted)?.id ?? m.wanted);
  const all_ = choice(x.routes(), h, wanted && !rules.next.some((n) => n.program === wanted) && plug(wanted) ? { ...rules, next: [{ program: wanted }] } : rules, x.mine, fileLedger().read()), all = all_.all.filter((o) => !wanted || o.program === wanted), pick = all_.pick.filter((o) => !wanted || o.program === wanted); let o = wanted ? pick[0] : all_.first;
  x.note(""); line(`${m.rehearsal ? "For this rehearsal, " : ""}${nameOf(h.program)} ${why(h)} in ${folder(h)}${h.until && Date.parse(h.until) > Date.now() ? `. It opens again at ${clock(h.until)}` : ""}.`);
  if (!pick.length) { x.note(`\n  Nothing else can go on now.${all.length ? `\n${all.map((y) => `  ${y.name}: ${y.shut ?? ""}${y.until ? ` Opens ${clock(y.until)}.` : ""}`).join("\n")}` : ` Sign in to ${OURS.filter((p) => p.id !== h.program).map((p) => p.name).join(" or ")}, or name what may be used: routes rules new`}${((l) => l.length ? `\n\n  Here too, if you name one: ${l.map((p) => `routes resume --with ${p.command}`).join(", ")}` : "")(wanted ? [] : plugs().filter((p) => speaks(p.id) && p.id !== h.program && has(p.command)))}\n`); return 75; }
  if (!o) { if (!x.ask) { line(`${all_.why} Say which: ${pick.map((y) => `routes resume ${h.id} --with ${CMD(y.program)}`).join(", or ")}`); return 1; } line(all_.why); const a = (await x.ask(`\n${pick.map((y, i) => `  ${i + 1}  ${y.name}`).join("\n")}\n\n  Which should go on? [1-${pick.length}, or n] `)).trim(); o = pick[Number(a) - 1]; if (!o) { x.note(h.why === "moved" ? "  Left as it is." : "  Left as it is. It waits here: routes resume"); return 1; } m = { ...m, yes: true }; }
  if (o.caution) line(aside(o.caution));
  if (o.unsure) line(isOurs(o.program) ? "OpenCode's own usual model may be paid by use. To be sure, name one in your rules: opencode with glm-5.4" : comes(o.program) ? `What ${o.name} uses, and who pays for it, is as you have set it there. Routes can't see that yet.` : `${o.name} was added by you. Routes doesn't know its rules, or who pays for its use.`); if (o.way?.pays) line(`${o.name} is paid by use: ${usd(o.way.pays.row[1])} in and ${usd(o.way.pays.row[2])} out for a million tokens. In a window of its own nothing here can count or stop what it spends, so set a limit on the key at the seller too.`);
  began(h, o, false, m.rehearsal);
  if (!m.yes) { if (!x.ask) { x.note(`  ${o.name} could go on. Nobody is here to say yes: add --yes, or --alone for a job with nobody there.`); return 1; } event(h.id, "asked", { say: "at a terminal" });
    if (!wanted) x.note(`  ${c.dim(wrap(all_.why, W, "  "))}`); line(`${stands(h.proc).is === "open" && plug(h.program)?.stop === "close" ? `${nameOf(h.program)} is closed first, so that two AIs don't change the same files. ` : ""}The files are copied before it begins, so that you can go back.`);
    const a = reply(await x.ask(m.next || m.rehearsal ? `\n  Go on with ${o.name}? [y/n] ` : `\n  Go on with ${o.name}? [y/n, or type what it should do next] `)); if (a.next) m = { ...m, next: m.next ? `${m.next}\n${a.next}` : a.next }; if (!a.go) { event(h.id, "no"); x.note(h.why === "moved" ? "  Left as it is." : "  Left as it is. It waits here: routes resume"); return 1; } }
  event(h.id, "yes"); const safe = await makeSafe(h, o, x, line); if (typeof safe === "string") { line(safe); return 1; }
  try {
    writePage(h, m.next); changeHandover(h.id, (y) => { y.state = "taken"; y.to = o!.program; y.taken_at = new Date().toISOString(); });
    x.note(c.dim(`\n  ${wrap(`It reads .routes/handover.md first. Starting ${o.name}. When it has finished, leave it, and what it did is looked over here.`, W, "  ")}\n`)); const cmd = ownServer(o.program, fill(plug(o.program)!.start.open, { task: TASK, ...(o.model ? { model: o.model } : {}) })), env = without(o.program, process.env, !!o.way?.pays); delete env.ROUTES_HEARD;
    expect(h.cwd, h.id, o.program); event(h.id, "started", { who: o.program });
    const code = await new Promise<number>((done) => { const p = spawn(cmd[0]!, cmd.slice(1), { cwd: h.cwd, env, stdio: "inherit" }), keep = () => {}; process.on("SIGINT", keep); p.on("error", (e) => { process.off("SIGINT", keep); x.note(`  ${o!.name} didn't start: ${e.message}`); done(-1); }); p.on("close", (n) => { process.off("SIGINT", keep); done(n ?? 1); }); });
    if (code === -1) { forget(h.cwd); changeHandover(h.id, (y) => { y.state = "waiting"; }); event(h.id, "ended", { ok: false, say: "it didn't start" }); return 1; }
    changeHandover(h.id, (y) => { y.ended_at = new Date().toISOString(); }); event(h.id, "ended", { ok: code === 0 }); if (rules.check) x.note(c.dim(`\n  Your check: ${rules.check}`)); const w = await lookAfter(h, safe, rules.check), t = times(w);
    x.note(`\n  ${c.bold(`${o.name} went on.`)} ${wrap(`${short(w)}${t.to_start !== undefined ? ` ${t.to_start} seconds from your yes to its start.` : ""}`, W, "  ")}\n  What happened, step by step: ${c.bold(`routes work ${h.id}`)}${safe.copy.kind === "none" ? "" : `\n  To put the files back:       ${c.bold(`routes work back ${h.id}`)}`}\n`); return w.check && !w.check.passed ? 1 : code;
  } finally { safe.free(); }
}
