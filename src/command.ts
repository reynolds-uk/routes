// For a person: plain words, and a map. For software: any question by its name gives JSON, as does --json.
import { existsSync, readFileSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { spawn, spawnSync } from "./later.ts";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { app, type Start } from "./app.ts";
import { findTier, tierName } from "./alternatives.ts";
import { CAN, connect, disconnect, found, listening, wanted, type Place, type Step } from "./connect.ts";
import { add as notSaid, look as lookHere } from "./found.ts";
import type { Need, Routes, Workflow } from "./index.ts";
import { session } from "./mcp.ts";
import { adviceHere, known, askWith, mineFile, readMine, writeMine, type Mine } from "./mine.ts";
import { open } from "./open.ts";
import { alike, asked, card, day, ending, HOME, map, meant, modelLines, modelsNamed, pen, planLine, planName, plansNamed, readJob, REPO, wrap, PROMISE, WHAT, type Job } from "./say.ts";
import { clock, demo, isRun, jobRows, left, leftLines, leftRows, askPrograms, noteCodex, noteSaid, once as doOnce, run, showProof, toJob, wrongWith, type Ctx } from "./run.ts";
import { ladder } from "./carry.ts";
import { fileLedger } from "./ledger.ts";
import { plugsLeft } from "./programs.ts";
import { recall } from "./recall.ts";
import { KINDS } from "./advice.ts";
import { forgetHistory, quiet, setQuiet } from "./history.ts";
import { nowJob, nowLines, whoCan } from "./now.ts";
import { named, plugs } from "./plugs.ts";
import { act, move, outlook, ranked, resume, unsettled, why } from "./resume.ts";
import { agree, explain, nameOf, parse, rewrite, rulesFile, rulesFor, write as rulesText, DEFAULT, type Rules } from "./rules.ts";
import { folder, handover, handovers, page } from "./handover.ts";
import { newTopic, ntfy, setTelling, sound as soundAddress, tell as tellOwner, telling } from "./tell.ts";
import { accountName, findAccount, offers, some, usd, month } from "./credits.ts";
import { fetchPlanFile, tell } from "./planfile.ts";
import { noteLeft } from "./carry.ts";
import { depthOf, onScreen } from "./screen.ts";
import { openAgent } from "./window.ts";
import { doctor, plugCommand, rehearse, showWork, story } from "./show.ts";
import { work, works } from "./work.ts";
import { and, heldPlans } from "./short.ts";
import { myLines, worthLines } from "./mylines.ts";
import { TOOLS } from "./tools.ts";

const version: string = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const asIs = process.argv.slice(2), one = asIs.filter((a) => !a.startsWith("--")), plainly = one.length && /\s/.test(one.join(" ")) && !/=/.test(one.join(" ")) ? meant(one.join(" ")) : undefined; if (plainly) process.argv.splice(2, asIs.length, ...plainly, ...asIs.filter((a) => a.startsWith("--")));
const argv = process.argv.slice(2), flags = new Set(argv.filter((a) => ["--json", "--all", "--yes", "--plain", "--dry", "--share", "--again", "--alone", "--work", "--me", "--may-spend", "--ask"].includes(a))), [word = "", ...rest] = argv.filter((a) => !flags.has(a)), json = flags.has("--json");
// Whoever reads may stop early, as in `routes plans | head`. That is no fault.
process.stdout.on("error", (e: NodeJS.ErrnoException) => { if (e.code === "EPIPE") process.exit(0); throw e; });
const show = (v: unknown) => console.log(JSON.stringify(v, null, 2)), say = (s = "") => console.log(s), stop = (s: string, code = 1) => { console.error(s); process.exitCode = code; };
const depth = depthOf(process.env, !!process.stdout.isTTY), look = { colour: depth > 0, depth, width: Math.min(Math.max(process.stdout.columns || 100, 60), 110) }, p = pen(look);
/** Somebody is there, at a terminal that can show a screen. Anything else gets plain lines. */
const person = !!process.stdin.isTTY && !!process.stdout.isTTY && !json && !flags.has("--plain") && process.env.TERM !== "dumb";
/** Where this copy came from. npx keeps its own for a while and then throws it away, so no AI may be pointed at it. */
const self = realpathSync(fileURLToPath(import.meta.url)), npx = /[\\/]_npx[\\/]/.test(self), npm = !npx && /[\\/]node_modules[\\/]routes\.sh[\\/]/.test(self);
/** Run once by routes.sh/try or by npx, so nothing here will last: "new" if this machine has no Routes of its own. */
const once = process.env.ROUTES_TRY ?? (npx ? "yes" : undefined), KEEP = `curl -fsSL ${HOME}/install | sh`;
const HELP = `routes ${version}
${PROMISE}
${wrap(WHAT, 90, "")}

What you have, and what you can do
  routes mine                       My AI: your plans, their cost, what each allows, what is left, what you pay for twice
  routes mine add "Claude Max"      say what you pay for, or "Anthropic API" for what is paid by use; remove takes it off
  routes advice                     what is worth knowing: a week that won't last, hours that count less, a size too big
  routes page                       all of it live in your browser: who is at work, what is left, and a yes by a press
  routes now                        which AI here can take work this minute, and why; --json for your own software
  routes left                       only what is left of your plans

When an AI runs out
  routes connect [claude codex ...]  let the AIs on this machine say when they run out, and ask Routes for themselves
  routes resume                     go on, in another AI, with what one had to leave
  routes move                       the same before anything has run out: routes move --with codex "Go on with step 2"
  routes open goose "Fix the tests" work in an agent that speaks the open protocol (ACP), so that Routes hears when it runs out
  routes recall "the login error"   look through what an earlier AI said and tried in this folder
  routes work                       what happened at each handover; routes work back <number> puts the files back, routes work share makes a picture to post
  routes rules                      what happens here when one runs out, and changing it
  routes tell                       how you are told: on this computer, and on your phone
  routes rehearse                   try a handover on a small made-up job, before it matters
  routes doctor                     what is ready on this machine, and what isn't

A job that carries on by itself
  routes do "Tidy the tests" --models glm-5.4,claude-opus-5-6 --for me --check "npm test"
                                    when a plan runs out, or the work doesn't pass your check, the next allowed way takes over
  routes run tidy-tests             the same, for a job written down in routes.json. Add --dry to look and run nothing,
                                    or --again once you have signed in again or put something right
  routes demo                       see a job carried on, with made-up limits

Any AI tool can join
  routes plugs                      the tools Routes can go on with; every one passes the same tests
  routes plug add mytool.json       add one of your own; routes plug test mytool tries it

Before you begin
  routes                            open it, and move about with the arrow keys
  routes glm-5.4 in opencode overnight for work
                                    whether a job is allowed, on what you pay for, and where it would stop
  routes glm-5.4 | claude           every way to reach a model; a family of models, or a plan by its name
  routes plans | ending             every plan held | which models and offers stop, and when
  routes like "OpenCode Go Plus"    what else is like a plan
  routes credits glm-5.4            who sells a model by use, and for how much
  routes check | watch              check the jobs in routes.json | stay running and say when one is touched
  routes read example.com           read the file a company puts out about its own plans
  routes proof                      which ways in have really answered here

Keeping it
  routes update | disconnect        fetch the newest program | take Routes out of your AIs again
  routes refresh | rollback         fetch the newest facts now | go back to the ones before
  routes mcp                        what your AI starts. You needn't run it

With --plain it only prints, and never opens a screen. It does the same where nobody is there.
For software, any question by name gives JSON (and so does --json):
${wrap(TOOLS.map((t) => t.name).join(", "), 90, "")}
  routes check_use model=glm-5.4 application=opencode unattended=false business=false no_extra_spend=true

Every question is answered on this machine. No question, plan or key leaves it. Your work goes to the AI programs you
use, and to nobody else.
Guides: ${HOME}/docs/   Something wrong? ${REPO}/issues`;

/** What the owner said, with the plans the programs here say they are signed in to. Asked again after ten minutes. */
let seenHere: { at: number; found: ReturnType<typeof lookHere> } | undefined;
const withFound = async (r: Routes): Promise<Mine> => { if (!seenHere || Date.now() - seenHere.at > 600_000) seenHere = { at: Date.now(), found: lookHere(r) }; return known({ ...readMine(), found: await seenHere.found }, fileLedger().read()); };
/** The same, after asking Claude Code and Codex afresh what is left, and whether they can go on for money. */
const withLeft = async (r: Routes): Promise<Mine> => { const m = await withFound(r); await askPrograms(fileLedger(), m.found); for (const l of plugsLeft()) noteLeft(fileLedger(), l.plan, l.meters); return withFound(r); };
/** The pages the short answer rests on: first those of the owner's own plans. */
const readOn = (x: any, width: number) => { const l = [...x.your_plans ?? [], ...(x.can === "yes" && x.your_plans?.length ? [] : x.others_that_can ?? [])].filter((y: any) => y.source && y.answer !== "no_model").slice(0, 3); return l.length ? `\n${l.map((y: any) => `  ${wrap(`${y.name}: ${y.source}, read on ${day(y.read)}`, width, "  ")}`).join("\n")}` : ""; };
/** One question on one line, for somebody who is there. The answer to the work goes to the output, so this doesn't. */
const asking = () => person ? { ask: (q: string) => new Promise<string>((done) => { const r = createInterface({ input: process.stdin, output: process.stderr }); r.on("SIGINT", () => { r.close(); process.exit(130); }); r.question(q, (a) => { r.close(); done(a); }); }), save: (met: string[]) => { const m = readMine(); m.met = [...new Set([...m.met, ...met])]; writeMine(m); } } : {};
/** Node by the name that outlives an update of it, where there is one: Homebrew's own folder for a version goes when the next comes. */
const nodeHere = () => { const me = realpathSync(process.execPath); return (process.env.PATH ?? "").split(delimiter).map((d) => join(d, "node")).find((f) => { try { return f.startsWith("/") && realpathSync(f) === me; } catch { return false; } }) ?? process.execPath; };
const place = (): Place => { const me = self.replace(/command\.([jt]s)$/, "cli.$1"), node = nodeHere(); return { home: homedir(), path: process.env.PATH ?? "", run: [node, me, "mcp"], hear: [node, me.replace(/cli\.(js|ts)$/, "heard.$1")] }; };
const later = (a: string, b: string) => { const [x, y] = [a, b].map((v) => v.split(".").map(Number)) as [number[], number[]]; for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return false; };
/** What the screens need to show and change what happens when an AI runs out. */
const runOut = (r: Routes, signedIn: NonNullable<Mine["found"]>) => {
  const own = join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "ROUTES.md"), short = (f: string) => f.replace(homedir(), "~"), names: [string, string][] = [["claude", "Claude Code"], ["codex", "Codex"], ["opencode", "OpenCode"]];
  return {
    now: () => { const h = rulesFor(process.cwd()), said = h.file ? parse(readFileSync(h.file, "utf8")) : undefined, rules = said?.rules && !said.faults.length ? said.rules : h.rules, t = telling(); return { ...(h.file ? { file: short(h.file) } : {}), agreed: !h.unagreed, faults: said?.faults ?? [], words: explain(rules), rules, waits: handovers().filter((x) => x.state !== "taken" && Date.now() - Date.parse(x.at) < 3 * 864e5 && existsSync(x.cwd)).slice(0, 5).map((x) => ({ id: x.id, label: folder(x), side: `${nameOf(x.program)} ${why(x)}, ${clock(x.at)}` })), tells: [t.here ? "on this computer" : "", t.away ? "on your phone" : ""].filter(Boolean).join(" and ") || "you aren't", done: works().slice(0, 12).map((x) => ({ id: x.id, label: `${nameOf(x.from)} to ${x.to ? nameOf(x.to) : "nobody"}, in ${x.folder.split("/").pop()}`, side: `${clock(x.events[0]!.at)}${x.rehearsal ? ", a rehearsal" : ""}${x.check ? x.check.passed ? ", check passed" : ", check not passed" : ""}` })), hears: names.filter(([id]) => listening(place(), id)).map(([, n]) => n) }; },
    story: (id: string, width: number) => { const x = work(id); return x ? story(x, { look: { ...look, width } }).split("\n") : []; },
    page: (id: string) => page(handover(id)!).split("\n"), sellers: () => Object.entries(r.credits?.sellers ?? {}).map(([id, s]) => ({ id, name: s.name })).sort((a, b) => a.name.localeCompare(b.name)),
    nexts: () => { const here = found(place()).map((f) => f.id), go = [...readMine().tiers, ...signedIn.map((f) => f.tier)].some((t) => t.includes("opencode-go")); return [...(here.includes("codex") ? [{ label: "Codex", next: { program: "codex" } }] : []), ...(here.includes("opencode") ? [go ? { label: "OpenCode with glm-5.4, on OpenCode Go", next: { program: "opencode", model: "glm-5.4" } } : { label: "OpenCode, with its own usual model", next: { program: "opencode" } }] : []), ...(here.includes("claude") ? [{ label: "Claude Code", next: { program: "claude-code" } }] : [])]; },
    outlook: (rules: Rules, width: number) => outlook(r, rules, { ...readMine(), found: signedIn }, { ...look, width }).split("\n"), unsettled: (rules: Rules) => unsettled(r, rules, { ...readMine(), found: signedIn }), met: (codes: string[]) => { const m = readMine(); m.met = [...new Set([...m.met, ...codes])]; writeMine(m); },
    save: (rules: Rules, everywhere: boolean) => { const f = rulesFile(process.cwd()) ?? (everywhere ? own : join(process.cwd(), "ROUTES.md")); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, existsSync(f) ? rewrite(readFileSync(f, "utf8"), rules) : rulesText(rules)); agree(f); return short(f); },
    agree: () => { const f = rulesFile(process.cwd()); if (f) agree(f); }, test: async () => { const x = await tellOwner("Routes", "This is how you are told when an AI runs out."), t = telling(); return [`On this computer: ${x.here ? "shown" : t.here ? "it couldn't be shown" : "off"}`, `On your phone:    ${x.away ? "sent" : t.away ? "it couldn't be sent" : "not set up"}`, "", ...(x.here && process.platform === "darwin" ? ["Didn't see it? Look in System Settings, Notifications, for Script Editor."] : [])]; },
  };
};
/** Opens the screens. The last answer looked at is left on the ordinary screen afterwards, with the words that ask for it again. */
async function screens(start: Start): Promise<void> {
  const live = await open(); void live.settle(); const mine = readMine(), signedIn = (await lookHere(live.routes, undefined, 1500)); let after: Awaited<ReturnType<typeof app>> | undefined; const seen: Awaited<ReturnType<typeof app>> = {};
  after = await onScreen((s) => app(s, { get routes() { return live.routes; }, get newer() { const v = live.routes.registry.software; return v && later(v, version) ? v : undefined; }, mine, signedIn, version, place: place(), extra: { my: async (width) => myLines(askWith(live.routes, "my_ai", {}, await withLeft(live.routes)).result as any, { ...look, width }).split("\n"), now: async (width) => { const rules = rulesFor(process.cwd()).rules; return nowLines(whoCan(live.routes, await withLeft(live.routes), nowJob([], new Set(), rules.business).job, { rules, by: ranked }), { ...look, width }).split("\n"); }, left: async (width) => { const m = await withLeft(live.routes); return leftLines(leftRows(live.routes, m, m.state!), { ...look, width }).split("\n"); }, jobs: () => jobRows({ routes: () => live.routes, mine: { ...readMine(), found: signedIn }, look, file: "routes.json" }), demo: async (width) => { const l: string[] = []; await demo(live.routes, { ...look, width }, (s = "") => { l.push(...s.split("\n")); }, true); return l; }, out: runOut(live.routes, signedIn) }, first: !once && !existsSync(mineFile()), trying: !!once }, start, seen));
  if (after?.update) { if (once === "new" && existsSync(mineFile())) { const home = join(homedir(), ".routes"); if (!existsSync(join(home, "mine.json"))) writeMine(mine, join(home, "mine.json")); } delete process.env.ROUTES_TRY; if (once === "new") delete process.env.ROUTES_HOME; return update(); }
  if (seen.rehearse) { process.exitCode = await rehearse([], { routes: () => live.routes, mine: await withFound(live.routes), look, json, say, note: (s) => console.error(s), file: "", dry: false, again: false, ...asking() }, false); process.exit(); }
  if (seen.resume) { process.exitCode = await resume([seen.resume], { routes: () => live.routes, mine: await withFound(live.routes), look, json, say, note: (s) => console.error(s), file: "", dry: false, again: false, ...asking() }, true); process.exit(); }
  if (seen.run) { process.exitCode = await run(seen.run, { routes: () => live.routes, mine: await withFound(live.routes), look, json, say, note: (s) => console.error(s), file: "routes.json", dry: false, again: false, ...asking() }); process.exit(); }
  if (seen.connected && (start.at === "connect" || seen.connected.well.length)) {
    const { well, bad } = seen.connected, ask = "Which of my plans can run GLM 5.4 overnight?", open_ = well.some((x) => x.id === "claude") ? `claude "${ask}"` : well.some((x) => x.id === "codex") ? `codex "${ask}"` : undefined;
    if (!well.length && !bad.length) say("\n  Nothing was changed. To come back to it: routes connect\n");
    else say(`\n${well.length ? `  ${p.bold("Connected:")} ${and(well.map((x) => x.name))}\n` : ""}${bad.length ? `  ${p.bold("Not connected:")} ${and(bad)}\n` : ""}${well.length ? `\n  ${open_ ? `Now ask your AI. Paste this here:\n\n    ${p.bold(open_)}` : `Now start your AI again, and ask it: ${p.bold(ask)}`}\n` : ""}`);
  }
  if (seen.answer) { const { x, job } = seen.answer; say(`\n${map(x, job, look)}\n\n  ${once ? `${p.dim("To keep Routes:")} ${p.bold(KEEP)}` : `${p.dim("The same again:")} ${p.bold(asked(job))}`}\n`); }
  process.exit();
}
async function update(): Promise<void> {
  if (npm) return stop("  This copy came from npm, so npm updates it: npm install -g routes.sh@latest");
  // The same script anybody can read at routes.sh/install. It checks what it fetches before it puts it in.
  const from = process.env.ROUTES_FROM ?? HOME, u = new URL("/install", from); if (u.protocol !== "https:" && u.hostname !== "localhost" && u.hostname !== "127.0.0.1") return stop("  Only an https address is used for this.");
  const r = await fetch(u, { redirect: "error", signal: AbortSignal.timeout(20_000) }).catch(() => undefined), text = r?.ok ? await r.text() : "";
  if (!text.startsWith("#!/bin/sh")) stop(`  ${u.host} didn't give the install script, so nothing was changed.`); else process.exitCode = spawnSync("sh", ["-c", text], { stdio: "inherit", env: { ...process.env, ROUTES_FROM: from } }).status ?? 1;
}

/** The jobs in the file that `routes run` does. */
const carried = (file: string): any[] => { const l = JSON.parse(readFileSync(file, "utf8")).jobs; return Array.isArray(l) ? l.filter(isRun) : []; };
interface FileJob { id: string; route: string; model?: string; application?: string; unattended?: boolean; business?: boolean; no_extra_spend?: boolean; conditions_met?: string[] }
/** routes.json: { "jobs": [{ "id", "route", and the five parts of the job }] } */
function jobs(file: string): Workflow[] {
  const f = JSON.parse(readFileSync(file, "utf8")) as { jobs?: FileJob[] }; f.jobs = f.jobs?.filter?.((j) => !isRun(j)); if (!Array.isArray(f.jobs) || (!f.jobs.length && !carried(file).length) || f.jobs.some((j) => typeof j?.id !== "string" || typeof j.route !== "string")) throw new Error(`${file} needs "jobs": a list, each with an "id" and a "route".`);
  const mine = readMine(); return f.jobs.map((j) => ({ id: j.id, route: j.route, need: { ...(j.model !== undefined ? { model: j.model } : {}), ...(j.application !== undefined ? { application: j.application } : {}), ...(j.unattended !== undefined ? { unattended: j.unattended } : {}), ...(j.business !== undefined ? { business: j.business } : {}), ...(j.no_extra_spend !== undefined ? { noExtraSpend: j.no_extra_spend } : {}), have: j.conditions_met ?? [], mine: mine.tiers.map((tier) => ({ tier })) } satisfies Need }));
}
async function steps(all: Step[], done: string) {
  if (!all.length) return say("  No AI program that Routes knows was found on this machine.\n  It looks for Claude Code, OpenCode, Codex, GitHub Copilot, Grok Build, Hermes and Gemini CLI.");
  let last = ""; for (const s of all) { if (s.program !== last) say(`\n  ${p.bold(last = s.program)}`); say(`    ${s.say}`); } say();
  if (!flags.has("--yes")) return stop("  Nothing was changed. Add --yes to go ahead.");
  let bad = 0; for (const s of all) { const e = s.do(); if (e) { bad++; say(`  ${s.program}: not done. ${e}`); } } say(bad ? `\n  ${all.length - bad} of ${all.length} done.` : `  ${done}`); if (bad) process.exitCode = 1;
}

if (word === "mcp" && (!once || npx)) {
  const live = await open(); void live.settle(); void withFound(live.routes);
  const talk = session(live, version, (m) => void process.stdout.write(`${JSON.stringify(m)}\n`), undefined, (name) => ["whats_left", "my_ai", "who_can_work"].includes(name) ? withLeft(live.routes) : withFound(live.routes)), lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.trim()) continue;
    let message: unknown;
    try { message = JSON.parse(line); } catch { process.stdout.write('{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Not JSON"}}\n'); continue; }
    void talk.receive(message);
  }
  await talk.close();
} else if (word === "refresh") {
  const { registry, ...r } = await (await open()).refresh(true); show({ ...r, built: registry?.built });
  if (r.state === "refused") process.exitCode = 1;
} else if (word === "rollback") {
  const ok = await (await open()).rollback(); show({ rolled_back: ok }); if (!ok) process.exitCode = 1;
} else if (word === "update") await update();
else if (["help", "--help", "-h"].includes(word)) say(HELP);
else if (word === "--version") say(version);
else if (process.platform === "win32" && ["connect", "run", "do", "open", "resume", "move", "tell", "rehearse"].includes(word)) stop(`  Moving work from one AI to another doesn't work on Windows yet, only on macOS and Linux.\n  These do work here: routes mine, routes now, routes advice, routes left, and looking up a plan or a model.`);
else if (once && (["connect", "disconnect", "mcp", "watch", "run", "do", "open", "resume", "move", "tell", "rules", "work", "plug", "rehearse"].includes(word) || (once === "new" && word === "mine" && rest.length))) stop(`  Routes was only run once, so there is nothing for that to last in. To keep it: ${KEEP}`);
else if (person && word === "") await screens({ at: "home" });
else if (person && word === "mine" && !rest.length) await screens({ at: "mine" });
else if (person && word === "connect" && !flags.has("--yes") && (!rest.length || (wanted(place(), rest).here.length && !wanted(place(), rest).odd.length))) await screens({ at: "connect", only: wanted(place(), rest).here });
else if (person && word === "disconnect" && !flags.has("--yes")) await screens({ at: "disconnect" });
else if (word === "connect" || word === "disconnect") {
  const at = place();
  if (word === "disconnect") await steps(disconnect(at), "Taken out.");
  else {
    const w = wanted(at, rest); if (w.odd.length) stop(`  Routes doesn't know how to connect ${w.odd.join(", ")}. It knows: ${CAN.map(([id]) => id).join(", ")}. Any other can join: https://routes.sh/docs/plug/`);
    else if (rest.length && !w.here.length) stop(`  ${w.away.join(" and ")} ${w.away.length > 1 ? "aren't" : "isn't"} on this machine, so nothing was changed.`);
    else { if (w.away.length) say(`\n  Passed over, because ${w.away.length > 1 ? "they aren't" : "it isn't"} on this machine: ${w.away.join(", ")}`); await steps(connect(at, w.here), "Done. Start your AI again, and it can ask for itself."); if (!readMine().tiers.length) say(`  Tell Routes what you pay for, so your AI needn't ask: ${p.bold("routes mine")}`); }
  }
} else if (["do", "run", "left", "proof", "demo"].includes(word)) {
  const live = await open(); await live.settle();
  const x: Ctx = { routes: () => live.routes, mine: await withFound(live.routes), look, json, say, note: (s) => console.error(s), file: process.env.ROUTES_JOBS ?? "routes.json", dry: flags.has("--dry"), again: flags.has("--again"), ...asking() };
  if (word === "demo") await demo(live.routes, look, say, !process.stdout.isTTY); else process.exitCode = word === "do" ? await doOnce(process.argv.slice(3), x) : word === "run" ? await run(rest.join(" ") || undefined, x) : word === "left" ? await left(x, rest[0]) : showProof(x, version, flags.has("--share"));
} else if (word === "page") { // What is happening here, in the owner's own browser, for as long as they look.
  if (json || (!person && !process.env.ROUTES_PAGE)) { stop("  This opens a page with buttons on it, so it takes a person at a terminal. For software: routes now --json, routes left --json"); }
  else { const live = await open(); await live.settle(); let held = await withLeft(live.routes); const again = setInterval(() => void withLeft(live.routes).then((m) => { held = m; }).catch(() => undefined), 5 * 6e4), out = () => runOut(live.routes, held.found ?? []), deps = { routes: () => live.routes, mine: () => held, cwd: process.cwd(), rules: () => { const n = out().now(); return { rules: n.rules, agreed: n.agreed && !n.faults.length, ...(n.file ? { file: n.file } : {}) }; }, save: (r: Rules) => out().save(r, true) };
    const { serve } = await import("./local.ts"), { pressed, shown } = await import("./here.ts"), l = await serve({ state: () => shown(deps), press: (what, about) => pressed(deps, what, about) });
    say(`\n  ${p.bold("Your page is open in your browser.")} Only this machine can see it.\n  If it didn't open, use this once: ${l.url}\n\n  ${p.dim("It ends when you close the page, or with Ctrl-C.")}`); if (!process.env.ROUTES_PAGE) { const b = spawn(process.platform === "darwin" ? "open" : "xdg-open", [l.url], { stdio: "ignore", detached: true }); b.on("error", () => {}); b.unref(); } process.once("SIGINT", l.stop); await l.over; clearInterval(again); say("  Ended."); process.exit(0); }
} else if (word === "advice") { // What could be done better with what they have, and the way to have less of it.
  const [what = "", kind = ""] = rest, off = quiet(), all = Object.keys(KINDS) as (keyof typeof KINDS)[];
  if (what === "forget") { forgetHistory(); say("  The history of your use on this machine is gone. It starts afresh with the next look."); }
  else if (what === "off" || what === "on") { if (kind && !(kind in KINDS)) stop(`  "${kind}" isn't one of them: ${all.join(", ")}.`, 2); else { setQuiet(what === "off" ? kind ? [...off, kind] : ["all", ...all] : kind ? off.filter((x) => x !== kind && x !== "all") : []); if (what === "off" && !kind) forgetHistory(); say(what === "off" ? kind ? `  No more about ${KINDS[kind as keyof typeof KINDS]}. To have it again: routes advice on ${kind}` : "  Off. Nothing more is said, no history is kept, and what there was is gone. To have it again: routes advice on" : `  On again${kind ? `: ${KINDS[kind as keyof typeof KINDS]}` : ""}.`); } }
  else if (what) stop("  Use: routes advice, routes advice off pace, routes advice on, or routes advice forget");
  else { const live = await open(); await live.settle(); const mine = await withLeft(live.routes), l = adviceHere(live.routes, mine); if (json) show({ worth_knowing: l, kinds: KINDS, off }); else if (off.includes("all")) say("  It is off. To have it again: routes advice on"); else say(`${l.length ? `\n  ${p.bold("Worth knowing")}\n${worthLines(l, look, true).join("\n")}` : `\n  ${wrap(mine.tiers.length || mine.found?.length ? "Nothing to say just now. It gets better as Routes sees more: a pace takes a little use, and the right size takes three whole weeks." : 'No plans are known here yet. Say what you pay for: routes mine add "OpenCode Go Plus"', look.width - 2, "  ")}`}\n\n  ${p.dim(wrap(`Plain sums on this machine, with no AI. Less of it: routes advice off, and one of ${all.join(", ")}.${off.length ? ` Off now: ${off.join(", ")}.` : ""}`, look.width - 2, "  ").trimStart())}`); }
} else if (word === "now") {
  const rules = rulesFor(process.cwd()).rules, { job, only, odd } = nowJob(rest, flags, rules.business);
  if (odd) { console.error(`  "${odd}" isn't a program Routes knows. It knows: ${named()}.`); process.exitCode = 2; }
  else { const live = await open(); await live.settle(); let held = await withLeft(live.routes); const look_ = () => whoCan(live.routes, held, job, { rules, by: ranked, ...(only ? { only } : {}) }); let x = look_(); const worth = adviceHere(live.routes, held).filter((a) => ["pace", "hours"].includes(a.kind) && x.workers.some((w) => w.plan === a.plan)); if (json) show({ ...x, ...(worth.length ? { worth_knowing: worth } : {}) }); else { say(nowLines(x, look)); if (worth.length) say(`\n  ${p.bold("Worth knowing")}\n${worthLines(worth, look).join("\n")}`); }
    // Nobody is questioned unless they ask to be: what a program here can say, it was asked. What only its owner can say is kept on this machine.
    if (!json && person && flags.has("--ask")) { const a = asking(), met: string[] = [], todo = new Map(x.workers.filter((w) => w.can === "check").flatMap((w) => w.settle ?? []).filter((s) => !/^(?:unset|key):/.test(s.code) && s.who === "person").map((s) => [s.code, s])); if (todo.size) say(""); for (const s of todo.values()) if (/^y/i.test((await a.ask!(`  ${wrap(`${s.ask}${s.where ? ` (${s.where})` : ""} [y/n]`, look.width - 2, "  ").trimStart()} `)).trim())) met.push(s.code); if (met.length) { a.save!(met); held = await withLeft(live.routes); x = look_(); say(`\n${nowLines(x, look)}`); } }
    process.exitCode = x.anyone ? 0 : 3; }
} else if (word === "heard") { // Called by the listener, with nobody there.
  if (rest[0] === "say" && rest[1]) await tellOwner(rest[1], rest[2] ?? "");
  else if (rest[0] === "codex-left") await noteCodex(fileLedger());
  else if (rest[0] === "left" && rest[1]) await noteSaid(fileLedger(), rest[1]);
  else if (rest[0]) { const live = await open(); await act(rest[0], { routes: () => live.routes, mine: await withFound(live.routes), look: { ...look, colour: false }, json: false, say, note: () => {}, file: "", dry: false, again: false }); }
} else if (word === "open") {
  const ctx = { look, json, say, note: (s: string) => console.error(s), file: "", dry: false, again: false, ...asking() }; process.exitCode = await openAgent(process.argv.slice(3).filter((a) => !["--json", "--plain"].includes(a)), ctx as unknown as Ctx, async (id) => { const live = await open(); await live.settle(); return resume([id], { ...ctx, routes: () => live.routes, mine: await withLeft(live.routes) } as Ctx, false); });
} else if (word === "resume" || word === "move") {
  const live = await open(); await live.settle();
  process.exitCode = await (word === "move" ? move : resume)(process.argv.slice(3).filter((a) => !["--yes", "--dry", "--json", "--plain"].includes(a)), { routes: () => live.routes, mine: await withLeft(live.routes), look, json, say, note: (s) => console.error(s), file: "", dry: flags.has("--dry"), again: false, ...asking() }, flags.has("--yes"));
} else if (["work", "plug", "plugs", "rehearse", "doctor"].includes(word)) {
  const words = process.argv.slice(3).filter((a) => !["--yes", "--json", "--plain"].includes(a)), quick = word === "plug" || word === "plugs" || word === "work", live = quick ? undefined : await open(); await live?.settle();
  const mine_ = live ? await withFound(live.routes) : { tiers: [], met: [] }; if (word === "doctor" || word === "rehearse") await askPrograms(fileLedger(), mine_.found, ["codex"]);
  const x: Ctx = { routes: () => live!.routes, mine: mine_, look, json, say, note: (s) => console.error(s), file: "", dry: false, again: false, ...asking() };
  process.exitCode = word === "work" ? await showWork(words, x) : word === "plugs" ? await plugCommand([], x) : word === "plug" ? await plugCommand(words, x) : word === "rehearse" ? await rehearse(words, x, flags.has("--yes")) : doctor(x, place(), version);
} else if (word === "recall") { // For the AI that carries on, and for the person. An AI sees only what it was let go on with.
  if (!rest.length) stop('  Say what to look for, in a few words: routes recall "the login error"');
  const x = recall(process.cwd(), rest.join(" "), { person }), c = pen(look); if (json) show(x); else say(`\n${x.found.map((f) => `  ${c.bold(`${f.from}, ${f.day}${f.when ? ` at ${f.when} UTC` : ""}: ${f.what}`)}\n${f.words.split("\n").map((l) => `    ${l}`).join("\n")}\n`).join("\n")}${x.found.length ? "\n" : ""}  ${wrap(x.answer, look.width - 2, "  ")}\n`); process.exitCode = x.found.length ? 0 : 1;
} else if (word === "rules") {
  const file = rulesFile(process.cwd()), own = join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "ROUTES.md"), short = (f: string) => f.replace(homedir(), "~");
  if (rest[0] === "new") {
    const to = rest[1] === "everywhere" ? own : join(process.cwd(), "ROUTES.md"); if (existsSync(to)) stop(`  ${short(to)} is there already. Change it with any editor, then: routes rules`);
    else if (person) await screens({ at: "rules" }); else { writeFileSync(to, rulesText(DEFAULT)); say(`  Written: ${short(to)}. It asks before anything goes on. Its owner reads it and agrees with: routes rules`); }
  } else if (!file) { if (json) show({ rules: DEFAULT, file: null }); else say(`\n  ${p.bold("No rules are written here, so this holds:")}\n\n${explain(DEFAULT).map((l) => `  ${wrap(l, look.width, "  ")}`).join("\n")}\n\n  To write your own: ${p.bold("routes rules new")}, or ${p.bold("routes rules new everywhere")}\n`); }
  else {
    const said = parse(readFileSync(file, "utf8")), h = rulesFor(process.cwd()); if (json) show({ file, agreed: !h.unagreed, faults: said.faults, rules: said.rules ?? DEFAULT, holds: h.rules });
    else {
      say(`\n  ${p.bold(short(file))}${said.rules ? h.unagreed ? p.dim("  not agreed to on this machine, so not followed yet") : p.dim("  agreed, and followed") : p.dim("  has no settings, so only people and AIs read it")}\n`);
      if (said.faults.length) say(`${said.faults.map((f) => `  ${wrap(f, look.width, "  ")}`).join("\n")}\n\n  Until that is put right, none of it is followed.\n`); else if (said.rules) { say(`${explain(said.rules).map((l) => `  ${wrap(l, look.width, "  ")}`).join("\n")}\n`); if (said.rules.when === "go") { const live = await open(), t = outlook(live.routes, said.rules, await withFound(live.routes), look); say(`  ${p.bold("What it could use now, with nobody there")}\n\n${t || "  Nothing. Sign in to another AI program, or name one."}\n`); } }
    }
    if (said.rules && !said.faults.length && h.unagreed) {
      // Only somebody at a terminal can agree. No flag does it, or whatever runs commands here could agree with itself.
      const yes = person && asking().ask ? (await asking().ask!("  Agree to this on this machine? [y/n] ")).trim().toLowerCase().startsWith("y") : false;
      if (yes) { agree(file); say("  Agreed. If the settings change, you are asked again."); } else if (!json) { say(`  Not agreed. Until then you are asked each time, and nothing is spent.${person ? "" : " Agreeing takes a person at a terminal."}`); process.exitCode = 1; }
    } else if (said.faults.length) process.exitCode = 1;
  }
} else if (word === "tell") {
  const t = telling(), [what = "", to] = rest;
  if (what === "off" || what === "on") { setTelling({ ...t, here: what === "on" }); say(`  On this computer: ${what}.`); }
  else if (what === "phone" && to === "yes") {
    if (!t.away || !ntfy(t.away)) stop("  A yes can only come back through ntfy. Set that up first: routes tell phone");
    else if (!person) stop("  This lets work go on by a press on your phone, so it takes a person at a terminal.");
    else { const { ask } = asking(), q = async (s: string) => /^y/i.test((await ask!(`\n  ${wrap(s, look.width - 2, "  ")} [y/n] `)).trim()); say(`\n  ${wrap("When an AI runs out, your phone then shows a button for each one that may go on. Nobody is at the computer, so it works by itself, keeps to each company's rules and never costs more. Whoever can read your ntfy topic could press it too, so keep its name to yourself.", look.width - 2, "  ")}`);
      if (await q("May a press on your phone let the next AI go on?")) { const change = await q("May it change files then? They are copied first, so that you can go back. Without this it may only read."); setTelling({ ...t, answer: change ? "change" : "read" }); say(`\n  On. It may ${change ? "change files" : "only read"}. To stop: routes tell phone no`); } else say("  Nothing was changed."); }
  } else if (what === "phone" && to === "no") { const { answer: _a, ...more } = t; setTelling(more); say("  Your phone is told, and not asked."); }
  else if (what === "phone") {
    if (to === "off") { const { away: _a, answer: _b, ...more } = t; setTelling(more); say("  Nothing more is sent to your phone."); }
    else if (to && !soundAddress(to)) stop("  Give an https address, or none and one is made for you: routes tell phone");
    else { const away = to ?? t.away ?? newTopic(), open_ = away.startsWith("https://ntfy.sh/"); setTelling({ ...t, away }); say(`\n${open_ ? `  1. Put the free app ${p.bold("ntfy")} on your phone. It needs no account.\n  2. In it, press + and give this name: ${p.bold(away.split("/").pop()!)}\n  3. Then try it: ${p.bold("routes tell test")}\n\n  ${wrap("Keep that name to yourself: whoever knows it can read what is sent. That is only which AI, the name of the folder, and what happens next. It goes through ntfy.sh, an open service that isn't ours.", look.width, "  ")}` : `  Set. Try it: ${p.bold("routes tell test")}`}\n${ntfy(away) && !t.answer ? `  To say yes from your phone too: ${p.bold("routes tell phone yes")}\n` : ""}  To stop: routes tell phone off\n`); }
  } else if (what === "test") { const r = await tellOwner("Routes", "This is how you are told when an AI runs out."); say(`  On this computer: ${r.here ? "shown. Didn't see it? Look in System Settings, Notifications, for Script Editor" : t.here ? "it couldn't be shown" : "off"}.\n  On your phone: ${r.away ? "sent" : t.away ? "it couldn't be sent" : "not set up. To begin: routes tell phone"}.`); if ((t.here && !r.here) || (t.away && !r.away)) process.exitCode = 1; }
  else if (what) stop("  Use: routes tell, routes tell test, routes tell on, routes tell off, or routes tell phone");
  else say(`\n  On this computer: ${t.here ? "on" : "off"}\n  On your phone:    ${t.away ? t.answer ? `on, and a yes from it counts. The next AI may then ${t.answer === "change" ? "change files" : "only read"}` : "on" : "not set up"}\n\n  Try it: ${p.bold("routes tell test")}   Phone: ${p.bold("routes tell phone")}   Stop: ${p.bold("routes tell off")}\n`);
} else if (word === "credits") {
  const live = await open(); await live.settle(); const c = live.routes.credits, m = rest.length ? live.routes.model(rest.join("-")) : undefined, s = rest[0] ? c?.sellers[rest[0].toLowerCase()] : undefined, all = flags.has("--all");
  if (!c) stop("  No prices by use are held here. routes refresh fetches them.");
  else if (m) { const l = offers(c, m); if (json) show({ model: m, source: c.source, read: c.read, offers: l }); else say(l.length ? `\n  ${p.bold(m.split("/").pop()!)}, paid by use. US dollars for a million tokens.\n\n  ${p.dim(`${"".padEnd(34)}${"in".padStart(9)}${"out".padStart(9)}`)}\n${(all ? l : some(c, l, 12)).map((o) => `  ${`${o.name}${o.maker ? ", its maker" : ""}`.slice(0, 33).padEnd(34)}${usd(o.input).padStart(9)}${usd(o.output).padStart(9)}  ${p.dim(o.seller)}`).join("\n")}${l.length > 12 && !all ? `\n  ${p.dim(`These sell the most of the models held here. ${l.length - 12} more: add --all`)}` : ""}\n\n  ${p.dim(wrap(`By name, not by merit. From models.dev, read ${day(c.read)}. Routes hasn't checked these sellers: look at their own page before you pay, and be careful where a price is far below the rest.`, look.width, "  "))}\n\n  To let a job use one: ${p.bold(`routes do "..." --models ${m.split("/").pop()} --for me --credits openrouter:5`)}\n` : `  Nobody is known to sell ${m.split("/").pop()} by use.`); }
  else if (s) { const l = Object.entries(s.models); if (json) show({ seller: rest[0], ...s, source: c.source, read: c.read }); else say(`\n  ${p.bold(s.name)}${s.page ? `  ${p.dim(s.page)}` : ""}\n\n${(all ? l : l.slice(0, 20)).map(([id, r]) => `  ${id.split("/").pop()!.padEnd(38)}${usd(r[1]).padStart(9)}${usd(r[2]).padStart(9)}`).join("\n")}${l.length > 20 && !all ? `\n  ${p.dim(`and ${l.length - 20} more: add --all`)}` : ""}\n\n  ${p.dim(`US dollars for a million tokens, in and out. From models.dev, read ${day(c.read)}.`)}\n`); }
  else if (rest.length) stop(`  "${rest.join(" ")}" isn't a model or a seller held here. Try: routes credits glm-5.4`);
  else { const spent = fileLedger().read().spent, now = month(Date.now()), l = Object.entries(spent).filter(([, x]) => x[now]); if (json) show({ month: now, spent: Object.fromEntries(l.map(([k, x]) => [k, x[now]])), sellers: Object.keys(c.sellers).length, read: c.read }); else say(`\n  ${l.length ? `${p.bold("Spent by jobs this month, as reckoned here")}\n\n${l.map(([k, x]) => `  ${(c.sellers[k]?.name ?? k).padEnd(30)}${usd(x[now]!).padStart(9)}`).join("\n")}\n\n  ${p.dim("The seller's own figure is the true one.")}` : "Jobs have spent nothing by credit this month."}\n\n  ${Object.keys(c.sellers).length} sellers are held. Who sells a model, and for how much: ${p.bold("routes credits glm-5.4")}\n`); }
} else if (word === "read") {
  if (!rest[0]) stop("  Say whose: routes read example.com");
  else { const f = await fetchPlanFile(rest[0]).catch(() => ({ url: rest[0]!, faults: ["That isn't an address."] })); if (json) show(f); else if ("file" in f && f.file) say(`\n  ${p.bold(f.file.company)}, in its own words. ${p.dim(`${f.url}, ${day(f.file.updated)}`)}${f.file.stated_by ? `\n  Written by ${f.file.stated_by}, not by the company.` : ""}\n\n${tell(f.file).replace(/^/gm, "  ")}\n`); else stop(`  ${f.url}\n${f.faults.map((y) => `  ${y}`).join("\n")}`); if (f.faults.length) process.exitCode = 1; }
} else if (word === "check" || word === "watch") {
  const file = rest[0] ?? "routes.json"; let list: Workflow[] | undefined;
  try { list = jobs(file); } catch (e) { stop(existsSync(file) ? (e as Error).message : `There is no ${file} here. It lists the jobs to look after:\n\n{ "jobs": [{ "id": "nightly", "route": "vercel-token-pass/restricted-key", "model": "glm-5.4", "application": "custom",\n  "unattended": true, "business": true, "no_extra_spend": true, "conditions_met": ["plan:vercel-pro"] }] }`, 2); }
  if (list) {
    const live = await open(); await live.settle();
    if (word === "watch") { const w = live.watch({ flows: () => jobs(file), onNews: (n) => console.log(JSON.stringify(n)), onState: (s) => console.error(JSON.stringify(s)), minutes: 60 }); process.on("SIGINT", () => { w.stop(); process.exit(0); }); setInterval(() => {}, 1 << 30); console.error(`Looking after ${list.length} job${list.length === 1 ? "" : "s"}. A line is printed here when one is touched.`); }
    else {
      const out = list.map((f) => { const a = live.routes.one(f.route, f.need), end = f.need.model ? live.routes.endings({ model: f.need.model }).find((e) => e.is === "set" && e.days_left >= 0 && (e.at === "maker" || e.at === a?.plan)) : undefined, why = !a ? "That route isn't held." : a.no[0]?.say ?? a.unsure.find((u) => u.why !== "condition")?.say ?? a.to_confirm[0]?.ask; return { id: f.id, route: f.route, status: a?.status ?? "gone", ...(a?.status === "ready" ? {} : { because: why }), ...(a?.to_confirm.length ? { to_confirm: a.to_confirm.map((c) => c.code) } : {}), ...(end ? { model_ends: { on: end.on, days_left: end.days_left, at: end.at, source: end.source } } : {}) }; }); let ok = out.every((j) => j.status === "ready");
      const mine = await withFound(live.routes), more = carried(file).map((j) => { const bad = wrongWith(j), l = bad ? [] : ladder(live.routes, toJob(live.routes, j, mine), fileLedger()), way = l.flatMap((g) => g.ways)[0]; return { id: String(j?.id), route: way?.route ?? "no way open", status: way ? "ready" : "stopped", ...(way ? {} : { because: bad ?? l.flatMap((g) => g.shut)[0]?.why ?? "None of your plans has its models." }), model_ends: undefined }; }); (out as any[]).push(...more); if (more.some((m) => m.status !== "ready")) ok = false;
      if (json) show({ ok, jobs: out }); else for (const j of out) say(`  ${j.status === "ready" ? "ok   " : "STOP "} ${p.bold(j.id)}  ${j.route}${j.because ? `\n         ${wrap(j.because, look.width, "         ")}` : ""}${j.model_ends ? `\n         The model stops on ${day(j.model_ends.on)}, in ${j.model_ends.days_left} days.` : ""}`);
      if (!ok) process.exitCode = 1;
    }
  }
} else if (TOOLS.some((t) => t.name === word.replaceAll("-", "_"))) {
  const name = word.replaceAll("-", "_"), t = TOOLS.find((x) => x.name === name), args: Record<string, unknown> = {};
  for (const x of rest) {
    const [k = "", ...v] = x.replace(/^--/, "").split("="), key = k.replaceAll("-", "_"), value = v.join("="), q = t?.inputSchema.properties[key];
    args[key] = q?.type === "boolean" ? value === "" || value === "true" || value === "yes" : q?.type === "number" ? Number(value) : q?.type === "array" ? value.split(",").filter(Boolean) : value;
  }
  const live = await open(); await live.settle();
  const r = askWith(live.routes, name, args, ["whats_left", "my_ai", "who_can_work"].includes(name) ? await withLeft(live.routes) : name === "can_i_use" ? await withFound(live.routes) : known(readMine(), fileLedger().read())); show(r.result);
  if (r.error || r.result.found === false) process.exitCode = 1;
} else {
  const live = await open(); await live.settle(); const mine = readMine(), q = (n: string, a: Record<string, unknown>) => askWith(live.routes, n, a, mine).result as any;
  // What people pay for is a plan, or an account paid by use: "Claude Ultra", "Anthropic API". The words say which.
  const account = (n: string) => { const a = findAccount(live.routes.credits, n); return a && (a.sure || (!findTier(live.routes, n) && !plansNamed(live.routes, n).length)) ? a.id : undefined; };
  const add = (names: string[]) => names.flatMap((n) => { const id = findTier(live.routes, n)?.tier.id; if (!id) { const l = plansNamed(live.routes, n), a = findAccount(live.routes.credits, n); say(l.length === 1 && l[0]!.tiers.length > 1 ? `  ${wrap(`Which one? ${l[0]!.tiers.map((t) => `"${tierName(l[0]!, t)}"`).join(", ")}${a ? `. Or, if you pay by use: "${accountName(live.routes.credits, a.id)}"` : ""}`, look.width - 2, "  ")}` : `  "${n}" wasn't recognised. See the names: routes list_plans`); } return id ?? []; });
  if (word === "" || word === "mine") {
    let [verb, ...names] = word === "mine" ? rest : []; names = names.join(" ").split(",").map((s) => s.trim()).filter(Boolean);
    if (verb === "add" || verb === "remove") {
      const by = names.filter(account), ids = add(names.filter((n) => !account(n))), acc = by.map((n) => account(n)!);
      if (acc.length) { const had = mine.accounts ?? []; mine.accounts = verb === "add" ? [...new Set([...had, ...acc])] : had.filter((a) => !acc.includes(a)); if (!mine.accounts.length) delete mine.accounts; writeMine(mine); if (!json && verb === "add") say(`  ${wrap(`${and(acc.map((a) => accountName(live.routes.credits, a)))}: noted as paid by use. Routes needs no key and spends nothing there until you set a limit: ${HOME}/docs/pay-by-use/`, look.width - 2, "  ")}`); }
      if (ids.length) {
        // One size of a plan at a time: a new one takes the old one's place, and a name that is also the smallest size is told as that.
        const planOf = (t: string) => live.routes.registry.plans.find((x) => x.tiers.some((y) => y.id === t))!, taking = new Set(ids.map((t) => planOf(t).id)), out = verb === "add" ? mine.tiers.filter((t) => !ids.includes(t) && taking.has(planOf(t).id)) : [];
        mine.tiers = verb === "add" ? [...new Set([...mine.tiers.filter((t) => !out.includes(t)), ...ids])] : mine.tiers.filter((t) => !ids.includes(t)); writeMine(mine);
        const full = (t: string) => tierName(planOf(t), planOf(t).tiers.find((y) => y.id === t)!); if (!json) { if (out.length) say(`  In place of ${and(out.map(full))}.`); if (verb === "add") for (const t of ids) if (planOf(t).tiers.length > 1 && full(t) === planName(planOf(t))) say(`  Saved as the size called ${planOf(t).tiers.find((y) => y.id === t)!.name}. If it's another, say which: ${planOf(t).tiers.filter((y) => y.id !== t).map((y) => `routes mine add "${full(y.id)}"`).join(" or ")}`); }
      } else if (!names.length) stop(`  Say which: routes mine ${verb} "OpenCode Go Plus"`); if (!ids.length && !acc.length) process.exitCode = 1; }
    else if (verb) stop('  Use: routes mine, routes mine add "OpenCode Go Plus", or routes mine remove "OpenCode Go Plus"');
    if (json) show(verb ? mine : { ...mine, ...askWith(live.routes, "my_ai", {}, await withLeft(live.routes)).result });
    else if (word === "" && !mine.tiers.length && !mine.accounts?.length) say(HELP);
    else {
      const x = askWith(live.routes, "my_ai", {}, await withLeft(live.routes)).result as any;
      if (!x.plans.length && !x.by_use.length) say('  No plans saved yet.\n  Add what you pay for: routes mine add "OpenCode Go Plus", or routes mine add "Anthropic API"');
      else if (verb) say(`\n${myLines(x, look, true)}\n\n  What each lets you do: ${p.bold("routes mine")}`);
      else say(`\n${myLines(x, look)}\n\n  Kept only on this machine, in ${mineFile().replace(homedir(), "~")}.\n  To change it: ${p.bold("routes mine add")} or ${p.bold("routes mine remove")}, and the name of a plan.\n  Ask about a model: ${p.bold("routes glm-5.4")}`);
    }
  } else if (word === "ending") { const x = q("whats_ending", rest.length ? { model: rest.join("-") } : {}); if (json) show(x); else say(`\n${ending(x, look)}`); }
  else if (word === "plans" && !rest.length) { if (json) show(q("list_plans", {})); else say(`\n${[...live.routes.registry.plans].sort((a, b) => planName(a).localeCompare(planName(b))).map((x) => planLine(x, look)).join("\n")}\n\n  In order of name, not of merit, and not the whole market. One of them: ${p.bold('routes "OpenCode Go"')}`); }
  else if (word === "models") { const l = modelsNamed(live.routes, rest.join(" ")); if (json) show(l); else say(l.length ? `\n${modelLines(l, look, flags.has("--all") ? l.length : 24)}` : "  No plan held carries a model by that name."); }
  else if (word === "like") { const x = rest.length ? q("find_alternatives", { to: rest.join(" ") }) : undefined; if (!x || x.found === false) stop(x ? `  ${x.answer}` : '  Say which plan: routes like "OpenCode Go Plus"'); else if (json) show(x); else say(`\n${alike(x, look, flags.has("--all"))}`); }
  else {
    const { job, lost } = readJob(live.routes, [word, ...rest]);
    if (!job) {
      const said = (word === "plans" ? rest : [word, ...rest]).join(" "), plans = plansNamed(live.routes, said), models = word === "plans" ? [] : modelsNamed(live.routes, said);
      if (json) { show({ plans: plans.map((x) => x.id), models }); if (!plans.length && !models.length) process.exitCode = 1; }
      else if (!plans.length && !models.length) stop(`  "${said}" isn't a model, a plan or a command Routes knows.\n  See what is held: routes plans, or routes models\n  Should it be here? ${REPO}/issues`);
      else {
        if (plans.length === 1) say(`\n${card(live.routes, plans[0]!, look)}`); else if (plans.length) say(`\n${plans.map((x) => planLine(x, look)).join("\n")}`);
        if (models.length) say(`\n  ${p.bold(plans.length ? "Models by that name" : "Models")}, and how many of the plans held carry each\n\n${modelLines(models, look, flags.has("--all") ? models.length : 12)}\n\n  The ways to reach one: ${p.bold(`routes ${models[0]!.model.split("/").pop()}`)}`);
      }
    }
    else if (person && !lost.length && [job.application, job.unattended, job.business, job.no_extra_spend].includes(undefined)) await screens({ at: "job", job });
    else if (lost.length) stop(`  This part wasn't understood: ${lost.join(" ")}\n  Try: routes ${job.model} in opencode overnight for work`);
    else {
      const x = q("check_use", { ...job, conditions_met: mine.met }), first_ = askWith(live.routes, "can_i_use", { ...job }, await withFound(live.routes)).result as any;
      if (json) show({ short: first_, ...x });
      else {
        say(`\n  ${wrap(first_.answer, look.width, "  ")}${p.dim(readOn(first_, look.width))}${first_.left_out ? `\n  ${p.dim(wrap(first_.left_out, look.width, "  "))}` : ""}\n\n${map(x, job, look, flags.has("--all"))}`);
        const e = q("whats_ending", { model: job.model, owned_tiers: [] }), gone = [...e.ended_lately ?? [], ...e.ending ?? []] as any[]; for (const g of gone) say(`\n  ${p.bold(g.days_left < 0 ? "Gone:" : "Ending:")} ${wrap(`${g.stops_at === "its maker" ? "its maker" : g.stops_at} ${g.days_left < 0 ? "stopped" : "stops"} it on ${day(g.on)}.${g.company_suggests ? ` They suggest ${g.company_suggests.map((m: string) => m.split("/").pop()).join(" or ")}.` : ""}${g.but ? ` ${g.but}` : ""}`, look.width, "  ")}`);
        const own = (x.routes as any[]).filter((r) => r.tiers.some((t: any) => t.owned) && r.status === "requires_configuration"), first = own.find((r) => r.route.endsWith(`/${job.application}`)) ?? own[0];
        const open_ = first ? (first.to_confirm as any[]).filter((c) => !c.code.startsWith("say:")) : [];
        if (open_.length && !x.left_out?.length) {
          say(`\n  ${p.bold(first.name)} needs:`); for (const c of open_) say(`    ${c.ask}${c.set ? `\n      ${p.dim(wrap(`Set ${c.set}, in ${c.where}`, look.width, "      "))}` : ""}`);
        }
        if (!mine.tiers.length && !first_.found_on_this_machine) say(`\n  Say what you pay for, and your own plans come first: ${p.bold("routes mine")}`);
      }
      if (!(x.routes as any[]).some((r) => r.status === "ready") && json) process.exitCode = 0;
    }
  }
  const newest = live.routes.registry.software;
  if (person && newest && later(newest, version)) say(p.dim(`\n  Routes ${newest} is out. This is ${version}. To fetch it: routes update`));
}
