#!/usr/bin/env node
// For a person: plain words, and a map. For software: any question by its name gives JSON, as does --json.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { createInterface } from "node:readline";
import { createInterface as talk_ } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { tierName } from "./alternatives.ts";
import { connect, disconnect, found, type Place, type Step } from "./connect.ts";
import type { Need, Workflow } from "./index.ts";
import { session } from "./mcp.ts";
import { askWith, mineFile, readMine, writeMine } from "./mine.ts";
import { open } from "./open.ts";
import { alike, day, ending, map, pen, readJob, wrap, type Job } from "./say.ts";
import { TOOLS } from "./tools.ts";

const version: string = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const argv = process.argv.slice(2), flags = new Set(argv.filter((a) => ["--json", "--all", "--yes"].includes(a))), [word = "", ...rest] = argv.filter((a) => !flags.has(a)), json = flags.has("--json");
const show = (v: unknown) => console.log(JSON.stringify(v, null, 2)), say = (s = "") => console.log(s), stop = (s: string, code = 1) => { console.error(s); process.exitCode = code; };
const look = { colour: !!process.stdout.isTTY && !process.env.NO_COLOR, width: Math.min(Math.max(process.stdout.columns || 100, 60), 110) }, person = !!process.stdin.isTTY && !!process.stdout.isTTY && !json, p = pen(look);
const HELP = `routes ${version}

  routes glm-5.4                    every way to reach a model, and where each one stops
  routes glm-5.4 in opencode overnight for work
                                    the same, for one job
  routes mine                       the plans you pay for; add or remove them
  routes like "OpenCode Go Plus"    what else is like a plan
  routes ending                     which models and offers stop, and when
  routes check                      check the jobs in routes.json; fails if one can't run

  routes connect                    let the AIs on this machine ask for themselves
  routes disconnect                 take that out again

  routes watch                      stay running; print a line when a job in routes.json is touched
  routes mcp                        what your AI starts. You needn't run it
  routes refresh | rollback         fetch the newest facts now | go back to the ones before

For software, any question by name gives JSON (and so does --json):
${wrap(TOOLS.map((t) => t.name).join(", "), 90, "")}
  routes check_use model=glm-5.4 application=opencode unattended=false business=false no_extra_spend=true

Everything is answered on this machine. No question, plan or key leaves it.`;

/** One key or word from a person. Nothing typed is a no-answer, never a yes. */
async function ask(q: string): Promise<string> { const t = talk_({ input: process.stdin, output: process.stdout }); try { return (await t.question(`  ${q} `)).trim().toLowerCase(); } finally { t.close(); } }
const yes = async (q: string) => { const a = await ask(`${q} ${p.dim("[y/n]")}`); return /^y(es)?$/.test(a) ? true : /^n(o)?$/.test(a) ? false : undefined; };
const nameOf = (live: Awaited<ReturnType<typeof open>>, id: string) => { for (const q of live.routes.registry.plans) for (const t of q.tiers) if (t.id === id) return tierName(q, t); return id; };

interface FileJob { id: string; route: string; model?: string; application?: string; unattended?: boolean; business?: boolean; no_extra_spend?: boolean; conditions_met?: string[] }
/** routes.json: { "jobs": [{ "id", "route", and the five parts of the job }] } */
function jobs(file: string): Workflow[] {
  const f = JSON.parse(readFileSync(file, "utf8")) as { jobs?: FileJob[] }; if (!Array.isArray(f.jobs) || !f.jobs.length || f.jobs.some((j) => typeof j?.id !== "string" || typeof j.route !== "string")) throw new Error(`${file} needs "jobs": a list, each with an "id" and a "route".`);
  const mine = readMine(); return f.jobs.map((j) => ({ id: j.id, route: j.route, need: { ...(j.model !== undefined ? { model: j.model } : {}), ...(j.application !== undefined ? { application: j.application } : {}), ...(j.unattended !== undefined ? { unattended: j.unattended } : {}), ...(j.business !== undefined ? { business: j.business } : {}), ...(j.no_extra_spend !== undefined ? { noExtraSpend: j.no_extra_spend } : {}), have: j.conditions_met ?? [], mine: mine.tiers.map((tier) => ({ tier })) } satisfies Need }));
}
async function steps(all: Step[], done: string) {
  if (!all.length) return say("  No AI program that Routes knows was found on this machine.\n  It looks for Claude Code, OpenCode, Codex, Gemini CLI and Cursor.");
  let last = ""; for (const s of all) { if (s.program !== last) say(`\n  ${p.bold(last = s.program)}`); say(`    ${s.say}`); } say();
  if (!flags.has("--yes")) { if (!person) return stop("  Nothing was changed. Add --yes to go ahead."); if (!await yes("Go ahead?")) return say("  Nothing was changed."); }
  let bad = 0; for (const s of all) { const e = s.do(); if (e) { bad++; say(`  ${s.program}: not done. ${e}`); } } say(bad ? `\n  ${all.length - bad} of ${all.length} done.` : `  ${done}`); if (bad) process.exitCode = 1;
}

if (word === "mcp") {
  const live = await open(); void live.settle();
  const talk = session(live, version, (m) => void process.stdout.write(`${JSON.stringify(m)}\n`), undefined, () => readMine()), lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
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
} else if (["help", "--help", "-h"].includes(word)) say(HELP);
else if (word === "--version") say(version);
else if (word === "connect" || word === "disconnect") {
  const self = realpathSync(fileURLToPath(import.meta.url)), place: Place = { home: homedir(), path: process.env.PATH ?? "", run: [process.execPath, self, "mcp"] };
  if (word === "disconnect") await steps(disconnect(place), "Taken out.");
  else {
    const odd = rest.filter((r) => !found(place).some((f) => f.id === r)); if (odd.length) stop(`  Not found on this machine: ${odd.join(", ")}`);
    else { await steps(connect(place, rest), "Done. Start your AI again, and it can ask for itself."); if (!readMine().tiers.length) say(`  Tell Routes what you pay for, so your AI needn't ask: ${p.bold("routes mine")}`); }
  }
} else if (word === "check" || word === "watch") {
  const file = rest[0] ?? "routes.json"; let list: Workflow[] | undefined;
  try { list = jobs(file); } catch (e) { stop(existsSync(file) ? (e as Error).message : `There is no ${file} here. It lists the jobs to look after:\n\n{ "jobs": [{ "id": "nightly", "route": "vercel-token-pass/restricted-key", "model": "glm-5.4", "application": "custom",\n  "unattended": true, "business": true, "no_extra_spend": true, "conditions_met": ["plan:vercel-pro"] }] }`, 2); }
  if (list) {
    const live = await open(); await live.settle();
    if (word === "watch") { const w = live.watch({ flows: () => jobs(file), onNews: (n) => console.log(JSON.stringify(n)), onState: (s) => console.error(JSON.stringify(s)), minutes: 60 }); process.on("SIGINT", () => { w.stop(); process.exit(0); }); setInterval(() => {}, 1 << 30); console.error(`Looking after ${list.length} job${list.length === 1 ? "" : "s"}. A line is printed here when one is touched.`); }
    else {
      const out = list.map((f) => { const a = live.routes.one(f.route, f.need), end = f.need.model ? live.routes.endings({ model: f.need.model }).find((e) => e.is === "set" && e.days_left >= 0 && (e.at === "maker" || e.at === a?.plan)) : undefined, why = !a ? "That route isn't held." : a.no[0]?.say ?? a.unsure.find((u) => u.why !== "condition")?.say ?? a.to_confirm[0]?.ask; return { id: f.id, route: f.route, status: a?.status ?? "gone", ...(a?.status === "ready" ? {} : { because: why }), ...(a?.to_confirm.length ? { to_confirm: a.to_confirm.map((c) => c.code) } : {}), ...(end ? { model_ends: { on: end.on, days_left: end.days_left, at: end.at, source: end.source } } : {}) }; }), ok = out.every((j) => j.status === "ready");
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
  const r = askWith(live.routes, name, args, readMine()); show(r.result);
  if (r.error || r.result.found === false) process.exitCode = 1;
} else {
  const live = await open(); await live.settle(); const mine = readMine(), q = (n: string, a: Record<string, unknown>) => askWith(live.routes, n, a, mine).result as any;
  const told = async () => { say("  Which AI plans do you pay for? Type them with commas, such as: Claude Ultra, OpenCode Go Plus"); const a = await ask(">"); return a ? a.split(",").map((s) => s.trim()).filter(Boolean) : []; };
  const add = (names: string[]) => { const x = askWith(live.routes, "start_here", { owned_tiers: names }, { tiers: [], met: [] }).result as any; for (const n of x.not_recognised ?? []) say(`  "${n}" wasn't recognised. See the names: routes list_plans`); return ((x.plans ?? []) as any[]).map((t) => t.tier as string); };
  if (word === "" || word === "mine") {
    let [verb, ...names] = word === "mine" ? rest : []; names = names.join(" ").split(",").map((s) => s.trim()).filter(Boolean);
    if (verb === "add" || verb === "remove") { const ids = add(names); if (ids.length) { mine.tiers = verb === "add" ? [...new Set([...mine.tiers, ...ids])] : mine.tiers.filter((t) => !ids.includes(t)); writeMine(mine); } else if (!names.length) stop(`  Say which: routes mine ${verb} "OpenCode Go Plus"`); if (!ids.length) process.exitCode = 1; }
    else if (verb) stop('  Use: routes mine, routes mine add "OpenCode Go Plus", or routes mine remove "OpenCode Go Plus"');
    else if (!mine.tiers.length && person) { const ids = add(await told()); if (ids.length) { mine.tiers = ids; writeMine(mine); } }
    if (json) show(mine);
    else if (!mine.tiers.length) say(word === "" ? HELP : `  No plans yet. Add one: routes mine add "OpenCode Go Plus"`);
    else {
      say(); for (const t of (askWith(live.routes, "start_here", {}, mine).result as any).plans) { const plan = live.routes.registry.plans.find((x) => x.tiers.some((y) => y.id === t.tier))!.id; say(`  ${p.of(plan, "━━━")} ${p.bold(t.name)}  ${String(t.price).replace(/USD (?=\d)/, "$")}`); for (const [k, w] of [["own_software", "your own program"], ["unattended", "nobody there"], ["business", "for a business"]] as const) say(`      ${w.padEnd(18)}${wrap(t[k], look.width, " ".repeat(24))}`); }
      const e = (askWith(live.routes, "whats_ending", {}, mine).result as any).ending as any[]; if (e.length) say(`\n  Next to end: ${e[0].what === "model" ? e[0].name.split("/").pop() : `an offer on ${e[0].stops_at}`}, on ${day(e[0].on)}. See all: ${p.bold("routes ending")}`);
      say(`\n  Kept only on this machine, in ${mineFile().replace(homedir(), "~")}. Ask about a model: ${p.bold("routes glm-5.4")}`);
    }
  } else if (word === "ending") { const x = q("whats_ending", rest.length ? { model: rest.join("-") } : {}); if (json) show(x); else say(`\n${ending(x, look)}`); }
  else if (word === "like") { const x = rest.length ? q("find_alternatives", { to: rest.join(" ") }) : undefined; if (!x || x.found === false) stop(x ? `  ${x.answer}` : '  Say which plan: routes like "OpenCode Go Plus"'); else if (json) show(x); else say(`\n${alike(x, look, flags.has("--all"))}`); }
  else {
    const { job, lost } = readJob(live.routes, [word, ...rest]);
    if (!job) { const near = (q("find_models", { search: word.split(/[-\s]/)[0]! }).models ?? []) as any[]; stop(`  "${[word, ...rest].join(" ")}" isn't a model or a command Routes knows.${near.length ? `\n  Close: ${near.slice(0, 8).map((m) => String(m.model ?? m.name ?? m).split("/").pop()).join(", ")}` : ""}\n  All commands: routes help`); }
    else if (lost.length) stop(`  This part wasn't understood: ${lost.join(" ")}\n  Try: routes ${job.model} in opencode overnight for work`);
    else {
      if (person) for (const [k, words, on] of [["application", "In which program? (opencode, claude-code, codex, cursor, or custom for your own)", undefined], ["unattended", "Will it run with nobody there?", true], ["business", "Is it for a business?", true], ["no_extra_spend", "Must it never spend beyond the plan?", true]] as const) if (job[k] === undefined) { const a = on ? await yes(words) : await ask(words); if (a !== undefined && a !== "") (job as unknown as Record<string, unknown>)[k] = a; }
      const go = (x: Job) => q("check_use", { ...x, conditions_met: mine.met }); let x = go(job);
      if (json) show(x);
      else {
        say(`\n${map(x, job, look, flags.has("--all"))}`);
        const e = q("whats_ending", { model: job.model, owned_tiers: [] }), gone = [...e.ended_lately ?? [], ...e.ending ?? []] as any[]; for (const g of gone) say(`\n  ${p.bold(g.days_left < 0 ? "Gone:" : "Ending:")} ${wrap(`${g.stops_at === "its maker" ? "its maker" : g.stops_at} ${g.days_left < 0 ? "stopped" : "stops"} it on ${day(g.on)}.${g.company_suggests ? ` They suggest ${g.company_suggests.map((m: string) => m.split("/").pop()).join(" or ")}.` : ""}${g.but ? ` ${g.but}` : ""}`, look.width, "  ")}`);
        const own = (x.routes as any[]).filter((r) => r.tiers.some((t: any) => t.owned) && r.status === "requires_configuration"), first = own[0];
        const open_ = first ? (first.to_confirm as any[]).filter((c) => !c.code.startsWith("say:")) : [];
        if (open_.length) {
          say(`\n  ${p.bold(first.name)} needs:`); for (const c of open_) say(`    ${c.ask}${c.set ? `\n      ${p.dim(wrap(`Set ${c.set}, in ${c.where}`, look.width, "      "))}` : ""}`);
          if (person && !(x.left_out?.length)) { let n = 0; say(); for (const c of open_) if (await yes(c.ask)) { mine.met.push(c.code); n++; } if (n) { writeMine(mine); x = go(job); say(`\n${map(x, job, look)}`); } }
        }
        if (!mine.tiers.length) say(`\n  Say what you pay for, and your own plans come first: ${p.bold("routes mine")}`);
      }
      if (!(x.routes as any[]).some((r) => r.status === "ready") && json) process.exitCode = 0;
    }
  }
}
