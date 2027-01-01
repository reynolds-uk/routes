// Four commands about handovers: `routes work` shows what happened and can put the files back, `routes plugs` and `routes plug` add an AI tool and test it,
// `routes rehearse` moves a small made-up job from one AI to another before it matters, and `routes doctor` says what is ready here and what isn't.
import { spawn, spawnSync } from "./later.ts";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { listening, trusted, type Place } from "./connect.ts";
import { recordLeft } from "./handover.ts";
import { ended, later } from "./listen.ts";
import { fileLedger } from "./ledger.ts";
import { addPlug, comes, dropPlug, fill, has, isOurs, plug, plugs, speaks, wrong, type Plug, type Words } from "./plugs.ts";
import { evidence, jobsDone, sums } from "./evidence.ts";
import { goOn, short } from "./resume.ts";
import { DEFAULT, nameOf, rulesFor } from "./rules.ts";
import { oddModel } from "./programs.ts";
import { clock, type Ctx } from "./run.ts";
import { putBack } from "./safe.ts";
import { day, HOME, pen, wrap } from "./say.ts";
import { share, shown } from "./share.ts";
import { telling } from "./tell.ts";
import { event, note, seen, times, work, works, type Event, type Work } from "./work.ts";
import { background, hold, others, processes } from "./writer.ts";

const text = async (s: NodeJS.ReadableStream) => { let t = ""; for await (const d of s) { t += d; if (t.length > 1_000_000) break; } return t; };
const yes = async (x: Ctx, q: string) => !!x.ask && (await x.ask(`\n  ${q} [y/n] `)).trim().toLowerCase().startsWith("y");
/** One step of a handover, in words. */
export const told = (w: Work, e: Event): string => { const who = e.who ? nameOf(e.who) : ""; return ({ ran_out: `${who} ran out`, moved: `You moved the work on from ${who}`, asked: `You were asked, ${e.say}`, yes: `You said yes${e.say ? ` ${e.say}` : ""}`, no: `You said no${e.say ? ` ${e.say}` : ""}`, refused: `It didn't go on. ${e.say}`, closed: `${who} was closed`, found_stopped: `${who} had stopped already`, told_to_stop: `${who} was told to stop this task, and did`, said_stopped: `You said that ${who} had stopped. It couldn't be seen`, copied: `${w.copy?.files ?? 0} files were copied`, not_copied: `The files weren't copied: ${e.say}`, started: `${who} was started`, working: `${who} did its first thing`, ended: `${w.to ? nameOf(w.to) : "It"} ended${e.ok === false ? ", not well" : ""}${e.say ? `: ${e.say}` : ""}`, checked: `Your check ${e.ok ? "passed" : "didn't pass"}: ${w.check?.command ?? ""}`, put_back: `The files were put back as they were${e.say ? `. ${e.say}` : ""}` } as Record<string, string>)[e.what] ?? e.what; };
const at = (t: string) => { const d = new Date(t); return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":"); };
export const story = (w: Work, x: Pick<Ctx, "look">) => { const c = pen(x.look), t = times(w); return `\n  ${c.bold(`${nameOf(w.from)} to ${w.to ? nameOf(w.to) : "nobody yet"}`)}, in ${basename(w.folder)}, on ${day(w.events[0]?.at ?? "")}${w.rehearsal ? ". A rehearsal" : ""}\n\n${w.events.map((e) => `  ${c.dim(at(e.at))}  ${wrap(told(w, e), x.look.width - 12, " ".repeat(12))}`).join("\n")}\n${w.since || w.check ? `\n  ${wrap(short(w), x.look.width - 2, "  ")}\n` : ""}${t.to_start !== undefined ? `  From ${w.events.some((e) => e.what === "yes") ? "the yes" : "the end of one"} to ${w.events.some((e) => e.what === "yes") ? "its start" : "the start of the next"}: ${t.to_start} seconds.${t.to_work !== undefined ? ` To the first thing it did: ${t.to_work} more.` : ""}\n` : ""}${w.copy?.left_out.length ? `  ${wrap(`Not in the copy: ${w.copy.left_out.map((l) => `${l.name} (${l.why})`).join(", ")}.`, x.look.width - 2, "  ")}\n` : ""}`; };

/** `routes work [id]`, `routes work back <id>`, `routes work share [id]`. */
export async function showWork(rest: string[], x: Ctx): Promise<number> {
  const c = pen(x.look), back = rest[0] === "back", post = rest[0] === "share", id = back ? rest[1] : post ? rest[1] ?? works().find(shown)?.id : rest[0];
  if (!id && post) { x.note("  There is no handover to show here yet. To see one before it matters: routes rehearse"); return 1; }
  if (!id && !back) {
    const l = works(), jobs = jobsDone().reverse(), all = evidence(), mins = (n?: number) => n === undefined ? "" : n < 1 ? ", under a minute" : `, ${Math.round(n)} minute${Math.round(n) === 1 ? "" : "s"}`; if (x.json) { x.say(JSON.stringify({ handovers: l, evidence: all, counts: sums(all) }, null, 2)); return 0; } if (!l.length && !jobs.length) { x.say("  No handover has happened here yet, and no job. To see one before it matters: routes rehearse"); return 0; }
    const at = (d: string) => `${day(d)}, ${clock(d).slice(0, 5)}`, SAY: Record<string, string> = { passed: ". Check passed", not_passed: ". Check not passed", none: "" }, END: Record<string, string> = { done: "", not_good_enough: ". None passed the check", no_way_open: ". No way was open", nothing_allowed: ". Nothing was allowed", stopped: ". Stopped", not_known: "" };
    x.say([...(l.length ? ["", `  ${c.bold("Handovers")}`, ...l.slice(0, 15).map((w) => `  ${c.bold(w.id)}  ${at(w.events[0]!.at)}  ${nameOf(w.from)} to ${w.to ? nameOf(w.to) : "nobody"}, in ${basename(w.folder)}${w.rehearsal ? " (rehearsal)" : ""}${w.check ? `. Check ${w.check.passed ? "passed" : "not passed"}` : ""}`)] : []),
      ...(jobs.length ? ["", `  ${c.bold("Jobs")}`, ...jobs.slice(0, 15).map((d) => `  ${at(d.at)}  ${d.program ? `${nameOf(d.program)}${d.model ? `, ${d.model.split("/").pop()}` : ""}` : "not finished"}${d.tries.length > 1 ? `, after ${d.tries.length - 1} other${d.tries.length > 2 ? "s" : ""}` : ""}${mins(d.minutes)}${SAY[d.check]}${d.program ? "" : END[d.ended]}`)] : []),
      ...(all.some((d) => d.program) ? ["", `  ${c.bold("By your own check, on this machine")}`, ...sums(all).map((s) => `  ${nameOf(s.program).padEnd(14)}${s.checked ? `passed ${s.passed} of ${s.checked}` : "never checked"}${mins(s.minutes).replace(", ", ", about ").replace("about under", "under")}${s.asked ? `, and you were asked ${s.asked} time${s.asked === 1 ? "" : "s"}` : ", and you were never asked"}`), `  ${c.dim("Counts, not a verdict: different work is a different test.")}`] : []), "", ...(l.length ? [`  One handover, step by step: ${c.bold("routes work <its number>")}`, ""] : [])].join("\n")); return 0;
  }
  const w = id ? work(id) : undefined; if (!w) { x.note(`  ${id ? `No handover called "${id}" is known here.` : "Say which: routes work back <its number>."} All of them: routes work`); return 1; }
  if (post) { // A picture for its owner to post, or not. It is made here and sent nowhere.
    const s = share(w); if (!s) { x.note(`  Nothing was seen of ${w.to ? nameOf(w.to) : "a second AI"} at work in that one, so there is nothing to show.`); return 1; } if (x.json) { x.say(JSON.stringify(s)); return 0; }
    x.say(`\n  ${c.bold("A picture of that handover, for you to post if you like.")}\n  ${s.file}\n\n  ${wrap(s.text, x.look.width - 4, "  ")}\n\n  ${c.dim(wrap("Nothing has been sent. It holds no name of your project or your files, and none of the work.", x.look.width - 4, "  "))}\n`);
    if (x.ask) { const b = spawn(process.platform === "darwin" ? "open" : "xdg-open", [s.file], { stdio: "ignore", detached: true }); b.on("error", () => {}); b.unref(); } return 0;
  }
  if (!back) { x.say(x.json ? JSON.stringify(w, null, 2) : story(w, x)); return 0; }
  if (!w.copy || w.copy.kind === "none") { x.note("  No copy of the files was made then, so there is nothing to put back."); return 1; }
  const own = hold(w.folder, "routes", `back-${w.id}`); if ("held" in own) { x.note(`  ${own.held.program && own.held.program !== "routes" ? nameOf(own.held.program) : "Another job"} is at work in that folder. When it has ended, ask again.`); return 75; }
  try {
    const near = others(w.folder, plugs().map((p) => p.command)); if (near?.length) x.note(`  An AI is open in that folder (process ${near.map((p) => p.pid).join(", ")}). Close it first if it is at work.`);
    if (!x.ask) { x.note("  This changes files, so it takes a person at a terminal."); return 1; }
    if (!await yes(x, wrap(`Put the files in ${w.folder} back as they were when ${nameOf(w.from)} ran out? What is there now is copied first. Commits and files that git ignores are left alone.`, x.look.width - 8, "  "))) { x.note("  Nothing was changed."); return 1; }
    const { now, done } = putBack(w.folder, w.copy, `${w.id}b${Date.now().toString(36)}`); note(w.id, (y) => { y.copy = now; }); event(w.id, "put_back", { say: `${done.changed.length} changed back, ${done.gone.length} brought back, ${done.added.length} taken away` });
    x.note(`\n  Done. ${done.changed.length} changed back, ${done.gone.length} brought back, ${done.added.length} taken away.\n  To undo that: the same command again.\n`); return 0;
  } catch (e) { x.note(`  ${(e as Error).message}`); return 1; } finally { own.free(); }
}

const line = (w: Words | undefined) => w ? w.map((y) => typeof y === "string" ? y : `[${y.join(" ")}]`).join(" ") : undefined;
/** The same questions for every tool, ours too. Nothing is asked of an AI, so none of a plan is used. `routes rehearse` is the rest. */
export function tryPlug(p: Plug): { name: string; ok: boolean | undefined; say: string }[] {
  const out: { name: string; ok: boolean | undefined; say: string }[] = [], bad = wrong(p); out.push({ name: "Its description is sound", ok: !bad.length, say: bad.join("; ") }); if (bad.length) return out;
  const here = has(p.command); out.push({ name: "It is on this machine", ok: here, say: here ? "" : `no ${p.command} was found` });
  const cmd = fill(p.start.open, { task: "a 'task' with \"marks\"; $(and) more" }); out.push({ name: "It starts from a note, as one plain word", ok: cmd.some((w) => w.includes("a 'task' with \"marks\"; $(and) more")), say: "" });
  out.push({ name: "It can be held to reading with nobody there", ok: !p.start.alone ? undefined : !!p.start.read, say: p.start.alone ? p.start.read ? "" : "it doesn't say how" : "it is only started with you there" });
  out.push({ name: "It can be closed safely", ok: p.stop === "close" ? true : undefined, say: p.stop === "close" ? "" : "only you can close it, so Routes asks you" });
  if (p.left && here) { const r = spawnSync(p.left[0] as string, fill(p.left, {}).slice(1), { encoding: "utf8", timeout: 20_000 }); let o: any; try { o = JSON.parse(r.stdout); } catch { /* told below */ } const ok = typeof o?.left === "number" && o.left >= 0 && o.left <= 1; out.push({ name: "It says what is left", ok, say: ok ? `${Math.round(o.left * 100)}%` : "it printed no share between 0 and 1" }); } else out.push({ name: "It says what is left", ok: p.tells?.includes("left") ? true : undefined, say: p.tells?.includes("left") ? "while it works" : "it doesn't, so that isn't known" });
  out.push({ name: "It says when it has run out", ok: p.tells?.includes("ran_out") ? true : undefined, say: p.tells?.includes("ran_out") ? "" : "it doesn't, so you begin it: routes resume" }); return out;
}
/** What a tool may say of itself: { event, folder, session?, until?, pid?, left?, window?, resets? }. Anything more is left unread. */
export async function hear(id: string): Promise<number> {
  const p = plug(id); let o: any; try { o = JSON.parse(await text(process.stdin)); } catch { return 1; } if (!p || !o || typeof o !== "object") return 1; const time = (t: unknown) => typeof t === "string" && !Number.isNaN(Date.parse(t)) ? new Date(t).toISOString() : undefined, cwd = typeof o.folder === "string" && existsSync(o.folder) ? o.folder : process.cwd();
  if (o.event === "working") { seen(cwd, id); return 0; }
  if (o.event === "left") { if (!p.draws_on || !(o.left >= 0 && o.left <= 1)) return 1; fileLedger().change((s) => { s.left[p.draws_on!] = { meters: [{ used: 1 - o.left, window: String(o.window ?? "allowance").slice(0, 40), ...(time(o.resets) ? { resets: time(o.resets)! } : {}) }], at: new Date().toISOString() }; }); return 0; }
  if (o.event !== "ran_out" || process.env.ROUTES_RUN) return o.event === "ran_out" ? 0 : 1;
  const until = time(o.until), h = ended(id, { kind: "limit", say: "", ...(until ? { until } : {}) }, { cwd, ...(typeof o.session === "string" && /^[\w-]{1,120}$/.test(o.session) ? { session: o.session } : {}), ...(Number.isInteger(o.pid) && o.pid > 1 ? { pid: o.pid } : {}) }); if (h) later(["heard", h]); return 0;
}
export async function plugCommand(rest: string[], x: Ctx): Promise<number> {
  const c = pen(x.look), [what = "", id = ""] = rest;
  if (!what) { const every = plugs(), l = every.filter((p) => !speaks(p.id) || has(p.command)), rest_ = every.filter((p) => !l.includes(p)); if (x.json) x.say(JSON.stringify(every, null, 2)); else x.say(`\n${l.map((p) => `  ${c.bold(p.name.padEnd(16))}${p.id.padEnd(16)}${has(p.command) ? "here" : c.dim("not here")}${comes(p.id) ? "" : c.dim("  added by you")}${speaks(p.id) ? c.dim(`  routes open ${p.command}`) : ""}`).join("\n")}\n\n  ${rest_.length ? `${wrap(`Not here, and Routes can drive them once they are: ${rest_.map((p) => p.name).join(", ")}.`, x.look.width - 2, "  ")}\n\n  ` : ""}${wrap("Any AI tool can join by doing four things: start from a note, stop cleanly, say what is left, and say when it has run out.", x.look.width - 2, "  ")}\n  How: ${HOME}/docs/plug/\n`); return 0; }
  if (what === "add") {
    if (!id || !existsSync(id)) { x.note("  Say which file: routes plug add mytool.json"); return 1; } let p: Plug; try { p = JSON.parse(readFileSync(id, "utf8")); } catch { x.note(`  ${id} isn't JSON.`); return 1; } const bad = wrong(p); if (bad.length) { x.note(`  ${id} can't be added yet:\n${bad.map((b) => `    ${b}`).join("\n")}`); return 1; }
    if (plugs().some((y) => comes(y.id) && !speaks(y.id) && (y.id === p.id || y.command === p.command))) { x.note(`  ${p.name} comes with Routes already.`); return 1; }
    x.note(`\n  ${c.bold(p.name)}${p.site ? `  ${p.site}` : ""}\n\n  Routes would run these on this machine, when you say that ${p.name} may go on:\n\n    ${[line(p.start.open), line(p.start.alone), line(p.left)].filter(Boolean).join("\n    ")}\n\n  ${wrap(p.draws_on ? `It says that it uses the plan ${p.draws_on}. Routes hasn't checked that.` : "It doesn't say which plan it uses, so Routes can't say who pays.", x.look.width - 2, "  ")}`);
    if (!x.ask) { x.note("\n  It isn't added. That takes a person at a terminal, because it lets a program be started."); return 1; } if (!await yes(x, `Add it?`)) { x.note("  Not added."); return 1; } addPlug(p); x.note(`  Added. Try it: ${c.bold(`routes plug test ${p.id}`)}   Take it out: ${c.bold(`routes plug remove ${p.id}`)}`); return 0;
  }
  if (what === "remove") { const ok = dropPlug(id); x.note(ok ? "  Taken out." : `  You haven't added one called "${id}".`); return ok ? 0 : 1; }
  if (what === "tell") return hear(id);
  const file = what === "test" && existsSync(id) && id.endsWith(".json"); let p = plug(id); if (file) try { p = JSON.parse(readFileSync(id, "utf8")); } catch { /* told below */ }
  if (what === "show" && p) { x.say(JSON.stringify(p, null, 2)); return 0; }
  if (what === "test" && p) { const l = tryPlug(p); if (x.json) x.say(JSON.stringify(l, null, 2)); else x.say(`\n  ${c.bold(p.name ?? id)}\n\n${l.map((t) => `  ${t.ok ? "●" : t.ok === false ? c.bold("✕") : c.dim("○")} ${t.name}${t.say ? c.dim(`: ${t.say}`) : ""}`).join("\n")}\n\n  ${wrap("No AI was asked anything, and none of a plan was used. For the rest, with the real program:", x.look.width - 2, "  ")} ${c.bold(`routes rehearse --with ${p.command}`)}\n`); return l.some((t) => t.ok === false) ? 1 : 0; }
  x.note(p || !["show", "test"].includes(what) ? "  Use: routes plugs, routes plug add <file>, routes plug test <name>, routes plug show <name>, or routes plug remove <name>" : `  No tool called "${id}" is known. See: routes plugs`); return 1;
}

const PRICE = `// Prices are in pence.
export const total = (items) => items.reduce((sum, item) => sum + item.price * item.count, 0);
`;
const HALF = `${PRICE}
// Delivery is 399 below 5000, and free from 5000. Still to write: withDelivery(items).
`;
const TESTS = (from: string) => `import assert from "node:assert/strict";
import { test } from "node:test";
import { total, withDelivery } from ${JSON.stringify(from)};
test("the total is still right", () => assert.equal(total([{ price: 250, count: 2 }, { price: 100, count: 1 }]), 600));
test("a small order pays for delivery", () => assert.equal(withDelivery([{ price: 1000, count: 1 }]), 1399));
test("from 5000 delivery is free", () => { assert.equal(withDelivery([{ price: 5000, count: 1 }]), 5000); assert.equal(withDelivery([{ price: 4999, count: 1 }]), 5398); });
`;
/** A small job left half done by a stand-in, and moved to the real next AI, by the same steps as a true one. */
export async function rehearse(rest: string[], x: Ctx, sure: boolean): Promise<number> {
  const c = pen(x.look), i = rest.indexOf("--with"), said = i >= 0 ? rest[i + 1] : undefined, to = said === undefined ? undefined : plugs().find((p) => p.id === said || p.command === said); if (said && !to) { x.note(`  No tool called "${said}" is known. See: routes plugs`); return 1; }
  const from = to?.id === "claude-code" ? "codex" : "claude-code", id = Date.now().toString(36), root = join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "rehearsals", id), dir = join(root, "price-list");
  x.note(`\n  ${c.bold("A rehearsal, before it matters.")}\n\n  ${wrap(`A small job is made up in a folder of its own, half done. A stand-in for ${nameOf(from)} is at work there, and runs out. Then the real next AI goes on, by the same steps as a true handover: the stand-in is closed, the files are copied, the next AI reads the note, and a check says whether the job was finished. None of your own work is touched. It uses a little of the next AI's plan.`, x.look.width - 2, "  ")}`);
  if (!sure) { if (!x.ask) { x.note("  Nobody is here to say yes, so nothing was started."); return 1; } if (!await yes(x, "Begin?")) return 1; }
  if (!has("git")) { x.note("  This needs git, and it isn't here."); return 1; } mkdirSync(join(dir, ".routes"), { recursive: true, mode: 0o700 }); const put = (f: string, t: string) => writeFileSync(join(root, f), t), git = (...a: string[]) => spawnSync("git", ["-c", "user.name=Routes", "-c", "user.email=routes@localhost", "-c", "commit.gpgsign=false", ...a], { cwd: dir, stdio: "ignore" });
  put("price-list/price.mjs", PRICE); put("price-list/price.test.mjs", TESTS("./price.mjs")); git("init", "-q"); git("add", "price.mjs", "price.test.mjs"); git("commit", "-qm", "The total of an order"); put("price-list/price.mjs", HALF); put("check.mjs", TESTS("./price-list/price.mjs")); put("price-list/.routes/.gitignore", "*\n");
  put("price-list/.routes/note.md", "Asked for: withDelivery(items) in price.mjs, which gives the total with delivery.\nDone: total(items), and a comment that says the rule.\nLeft: withDelivery itself.\nTo check: node --test\n");
  put("asked.jsonl", `${JSON.stringify({ type: "user", message: { role: "user", content: "Add withDelivery(items) to price.mjs: the total in pence, plus 399 for delivery when the total is below 5000. Don't change the tests. When node --test passes, say so in one line and stop." } })}\n${JSON.stringify({ type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "I have written down the rule for delivery. Next I write withDelivery." }] } })}\n`);
  const first = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { cwd: dir, stdio: "ignore" }); await new Promise((f) => setTimeout(f, 300)); const p = processes()?.find((y) => y.pid === first.pid);
  try {
    const h = recordLeft({ program: from, cwd: dir, why: "limit", transcript: join(root, "asked.jsonl"), ...(p ? { proc: { pid: p.pid, started: p.started, command: "a stand-in" } } : {}) }); if (!h) { x.note("  The rehearsal couldn't be begun. Try once more."); return 1; }
    const code = await goOn(h, { ...structuredClone(DEFAULT), when: "ask", check: "node ../check.mjs", business: false }, x, { yes: sure, ...(to ? { wanted: to.id } : {}), rehearsal: true }), w = work(h.id); if (!w?.events.some((e) => e.what === "started")) return code;
    const got = (k: Event["what"]) => w.events.some((e) => e.what === k && e.ok !== false), l: [string, boolean, string][] = [["The first was closed before the next began", got("closed"), ""], ["The files were copied first", got("copied"), ""], [`${nameOf(w.to!)} was started`, got("started"), ""], [`${nameOf(w.to!)} was seen at work`, got("working"), "it doesn't tell Routes yet: routes connect"], ["The job was finished, by the check", !!w.check?.passed, ""]];
    if (x.json) x.say(JSON.stringify({ passed: l.every(([, ok]) => ok), steps: Object.fromEntries(l.map(([n, ok]) => [n, ok])), work: w }, null, 2)); else x.say(`${l.map(([n, ok, why]) => `  ${ok ? "●" : c.bold("✕")} ${n}${ok || !why ? "" : c.dim(`: ${why}`)}`).join("\n")}\n\n  ${wrap(l.every(([, ok]) => ok) ? `It works here, from ${nameOf(from)} to ${nameOf(w.to!)}, with the real ${nameOf(w.to!)} and a stand-in for the first. Not shown by this: how ${nameOf(from)} itself says that it has run out.` : "Not all of it was seen. What is marked says what to put right.", x.look.width - 2, "  ")}\n  The folder: ${dir.replace(homedir(), "~")}\n`);
    return l.every(([, ok]) => ok) ? 0 : 1;
  } finally { first.kill("SIGKILL"); }
}

/** `routes doctor`: what is ready here, and what isn't. It looks, and changes nothing. */
export function doctor(x: Ctx, place: Place, version: string): number {
  const odd = oddModel(fileLedger().read()), c = pen(x.look), all = processes(), hearing: Record<string, string> = { "claude-code": "claude", codex: "codex", opencode: "opencode", copilot: "copilot", "grok-build": "grok", hermes: "hermes" }, driven = plugs().filter((p) => speaks(p.id) && has(p.command)), here = plugs().filter((p) => !speaks(p.id) && has(p.command)), ready = here.filter((p) => !isOurs(p.id) || p.id === "opencode" || x.mine.found?.some((f) => f.by === p.name)), unsaid = here.filter((p) => !ready.includes(p)), tells = here.filter((p) => comes(p.id) ? listening(place, hearing[p.id]!) : p.tells?.includes("ran_out")), r = rulesFor(process.cwd()), t = telling(), last = works().find((w) => w.rehearsal && w.check?.passed);
  const names = (l: Plug[]) => l.map((p) => p.name).join(", "), ask = has("osascript") || (has("zenity") && !!process.env.DISPLAY), old = here.filter((p) => isOurs(p.id) && p.id !== "opencode" && tells.includes(p) && !fresh(place, p.id));
  const l: [string, boolean | undefined, string][] = [["AI programs here", here.length > 0, here.length ? names(here) : "none was found"], ["Two or more can be used, so that one can take over", ready.length > 1, ready.length ? names(ready) : "sign in to them first"], ...(ready.length && unsaid.length ? [[`${names(unsaid)} didn't say ${unsaid.length > 1 ? "they are" : "it is"} signed in`, undefined, `so work can't go on there. Open ${unsaid.length > 1 ? "each" : "it"} once and see, then look here again`] as [string, boolean | undefined, string]] : []), ...(driven.length ? [["These can go on when you name them", undefined, `${names(driven)}: routes resume --with ${driven[0]!.command}`] as [string, boolean | undefined, string]] : []), ["They say when they have run out", tells.length > 0 && !old.length, old.length ? `${names(old)} says so in the older way, without which process it was: routes connect` : tells.length ? `${names(tells)}${tells.length < here.length ? `. Not yet: ${names(here.filter((p) => !tells.includes(p)))}` : ""}` : "none yet: routes connect"], ...(here.some((p) => p.id === "codex") && listening(place, "codex") ? [["Codex has your trust to say so", trusted(place) === 3 || undefined, trusted(place) === 3 ? "" : `${trusted(place) || "none"} of the three parts, as far as can be seen. In Codex, type /hooks, and trust the ones from Routes that have a ! beside them`] as [string, boolean | undefined, string]] : []), ...(odd ? [["Codex is set to a model it offers", false, `it is set to ${odd}, which it doesn't offer on this account, so it can't answer. In Codex, type /model and choose another`] as [string, boolean | undefined, string]] : []), ...background(here.map((p) => p.command)).map((cmd): [string, boolean | undefined, string] => { const n = here.find((p) => p.command === cmd)!.name; return [`${n} works in the background here`, undefined, `its work can go on after its window is closed. When ${n} runs out, you are asked whether it has stopped`]; }), ["What is running can be seen, so a stop can be shown", !!all && others(process.cwd(), ["claude"]) !== undefined, all ? "" : "this machine doesn't say"], ["git is here, for copies of a project", has("git"), has("git") ? "" : "folders are copied to one side instead"], ["You can be asked on the screen", ask ? t.here : undefined, ask ? t.here ? "" : "you turned that off: routes tell on" : "not on this machine, so you are asked at a terminal"], ["Your phone is told", t.away ? true : undefined, t.away ? "" : "if you want it: routes tell phone"], ["Your rules here", r.unagreed ? false : true, r.unagreed ? "written, but not agreed to: routes rules" : r.file ? "agreed, and followed" : "none, so you are asked each time"], ["It has been rehearsed", last ? true : undefined, last ? `${nameOf(last.to!)}, on ${day(last.events[0]!.at)}` : "try it before it matters: routes rehearse"]];
  if (x.json) x.say(JSON.stringify({ version, ready: !l.some(([, ok]) => ok === false), looked_at: l.map(([name, ok, say]) => ({ name, ok: ok ?? null, say })) }, null, 2)); else x.say(`\n  ${c.bold(`Routes ${version}`)}\n\n${l.map(([n, ok, say]) => `  ${ok ? "●" : ok === false ? c.bold("✕") : c.dim("○")} ${n}${say ? c.dim(`: ${say}`) : ""}`).join("\n")}\n\n  ${l.some(([, ok]) => ok === false) ? "What is marked ✕ would stop a handover, or make it ask you more." : "Ready."} ${c.dim("Nothing was changed.")}\n`); return l.some(([, ok]) => ok === false) ? 1 : 0;
}
/** Whether the listener that is in place is the one this version puts there. */
const fresh = (p: Place, id: string) => { const f = join(p.home, { "claude-code": ".claude/settings.json", codex: ".codex/hooks.json" }[id] ?? "none"); try { return readFileSync(f, "utf8").includes("ROUTES_PARENT"); } catch { return false; } };
