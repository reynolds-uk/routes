#!/usr/bin/env node
// For a person: plain words, and a map. For software: any question by its name gives JSON, as does --json.
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import { createInterface as talk_ } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { tierName } from "./alternatives.ts";
import { connect, disconnect, found, type Place, type Step } from "./connect.ts";
import type { Need, Workflow } from "./index.ts";
import { session } from "./mcp.ts";
import { askWith, mineFile, readMine, writeMine } from "./mine.ts";
import { open } from "./open.ts";
import { alike, card, day, ending, HOME, map, modelLines, modelsNamed, pen, planLine, planName, plansNamed, readJob, REPO, wrap, type Job } from "./say.ts";
import { TOOLS } from "./tools.ts";

const version: string = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const argv = process.argv.slice(2), flags = new Set(argv.filter((a) => ["--json", "--all", "--yes"].includes(a))), [word = "", ...rest] = argv.filter((a) => !flags.has(a)), json = flags.has("--json");
const show = (v: unknown) => console.log(JSON.stringify(v, null, 2)), say = (s = "") => console.log(s), stop = (s: string, code = 1) => { console.error(s); process.exitCode = code; };
const look = { colour: !!process.stdout.isTTY && !process.env.NO_COLOR, width: Math.min(Math.max(process.stdout.columns || 100, 60), 110) }, person = !!process.stdin.isTTY && !!process.stdout.isTTY && !json, p = pen(look);
const HELP = `routes ${version}

  routes glm-5.4                    every way to reach a model, and where each one stops
  routes glm-5.4 in opencode overnight for work
                                    the same, for one job
  routes claude                     a family of models, or a plan by its name
  routes plans                      every plan held, with its price
  routes mine                       the plans you pay for; add or remove them
  routes like "OpenCode Go Plus"    what else is like a plan
  routes ending                     which models and offers stop, and when
  routes check                      check the jobs in routes.json; fails if one can't run

  routes connect                    let the AIs on this machine ask for themselves
  routes disconnect                 take that out again

  routes watch                      stay running; print a line when a job in routes.json is touched
  routes mcp                        what your AI starts. You needn't run it
  routes refresh | rollback         fetch the newest facts now | go back to the ones before
  routes update                     fetch the newest program; your plans are kept

For software, any question by name gives JSON (and so does --json):
${wrap(TOOLS.map((t) => t.name).join(", "), 90, "")}
  routes check_use model=glm-5.4 application=opencode unattended=false business=false no_extra_spend=true

Everything is answered on this machine. No question, plan or key leaves it.
Guides: ${HOME}/docs/   Something wrong? ${REPO}/issues`;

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
  if (!all.length) return say("  No AI program that Routes knows was found on this machine.\n  It looks for Claude Code, OpenCode, Codex, Gemini CLI and Grok Build.");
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
} else if (word === "update") {
  // The same script anybody can read at routes.sh/install. It checks what it fetches before it puts it in.
  const from = process.env.ROUTES_FROM ?? HOME, u = new URL("/install", from); if (u.protocol !== "https:" && u.hostname !== "localhost" && u.hostname !== "127.0.0.1") stop("  Only an https address is used for this.");
  else { const r = await fetch(u, { redirect: "error", signal: AbortSignal.timeout(20_000) }).catch(() => undefined), text = r?.ok ? await r.text() : ""; if (!text.startsWith("#!/bin/sh")) stop(`  ${u.host} didn't give the install script, so nothing was changed.`); else process.exitCode = spawnSync("sh", ["-c", text], { stdio: "inherit", env: { ...process.env, ROUTES_FROM: from } }).status ?? 1; }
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
    else if (lost.length) stop(`  This part wasn't understood: ${lost.join(" ")}\n  Try: routes ${job.model} in opencode overnight for work`);
    else {
      if (person) {
        const ASKED: [keyof Job, string, [string, unknown][]][] = [["application", "Which program will use it?", [["OpenCode", "opencode"], ["Claude Code", "claude-code"], ["Codex", "codex"], ["Grok Build (was Cursor)", "grok-build"], ["My own program or script", "custom"]]], ["unattended", "Will you be there while it runs?", [["Yes", false], ["No, it runs by itself", true]]], ["business", "Who is it for?", [["Myself", false], ["A business, or paid work", true]]], ["no_extra_spend", "If the plan runs out, may it go on and cost you more?", [["No, stop there", true], ["Yes", false]]]];
        const left = ASKED.filter(([k]) => job[k] === undefined);
        if (left.length) say(`\n  ${p.bold(`${left.length === 1 ? "One question" : `${left.length} short questions`} about the job,`)} because plans allow some uses and not others.\n  Type a number. Press Enter to skip one. The answers stay on this machine.`);
        for (const [k, words, choices] of left) {
          say(`\n  ${p.bold(words)}`); choices.forEach(([w], n) => say(`    ${n + 1}  ${w}`));
          for (let go = 0; go < 3; go++) { const a = await ask("  Number, or Enter to skip:"), hit = choices[Number(a) - 1] ?? choices.find(([w, v]) => a.length > 1 && (w.toLowerCase().startsWith(a) || v === a.replaceAll(" ", "-"))) ?? (/^cursor$/.test(a) && k === "application" ? choices[3] : undefined); if (!a) break; if (hit) { (job as unknown as Record<string, unknown>)[k] = hit[1]; break; } say(`  Please type a number from 1 to ${choices.length}, or press Enter to skip.`); }
        }
      }
      const go = (x: Job) => q("check_use", { ...x, conditions_met: mine.met }); let x = go(job);
      if (json) show(x);
      else {
        say(`\n${map(x, job, look, flags.has("--all"))}`);
        const e = q("whats_ending", { model: job.model, owned_tiers: [] }), gone = [...e.ended_lately ?? [], ...e.ending ?? []] as any[]; for (const g of gone) say(`\n  ${p.bold(g.days_left < 0 ? "Gone:" : "Ending:")} ${wrap(`${g.stops_at === "its maker" ? "its maker" : g.stops_at} ${g.days_left < 0 ? "stopped" : "stops"} it on ${day(g.on)}.${g.company_suggests ? ` They suggest ${g.company_suggests.map((m: string) => m.split("/").pop()).join(" or ")}.` : ""}${g.but ? ` ${g.but}` : ""}`, look.width, "  ")}`);
        const own = (x.routes as any[]).filter((r) => r.tiers.some((t: any) => t.owned) && r.status === "requires_configuration"), first = own.find((r) => r.route.endsWith(`/${job.application}`)) ?? own[0];
        const open_ = first ? (first.to_confirm as any[]).filter((c) => !c.code.startsWith("say:")) : [];
        if (open_.length && !x.left_out?.length) {
          say(`\n  ${p.bold(first.name)} needs:`); for (const c of open_) say(`    ${c.ask}${c.set ? `\n      ${p.dim(wrap(`Set ${c.set}, in ${c.where}`, look.width, "      "))}` : ""}`);
          if (person) { let n = 0; say(); for (const c of open_) if (await yes(c.ask)) { mine.met.push(c.code); n++; } if (n) { writeMine(mine); x = go(job); say(`\n${map(x, job, look)}`); } }
        }
        if (!mine.tiers.length) say(`\n  Say what you pay for, and your own plans come first: ${p.bold("routes mine")}`);
      }
      if (!(x.routes as any[]).some((r) => r.status === "ready") && json) process.exitCode = 0;
    }
  }
  const newest = live.routes.registry.software, parts = (v: string) => v.split(".").map(Number), later = (a: string, b: string) => { const x = parts(a), y = parts(b); for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return false; };
  if (person && newest && later(newest, version)) say(p.dim(`\n  Routes ${newest} is out. This is ${version}. To fetch it: routes update`));
}
