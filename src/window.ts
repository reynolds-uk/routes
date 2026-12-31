// `routes open goose "Fix the tests"`: a window for an agent that speaks the open protocol. Routes draws it, so Routes hears by itself when the agent runs out.
// Each thing the agent asks leave for is put to the person, in its own words. With nobody there, nothing is allowed.
import { basename } from "node:path";
import { realpathSync } from "node:fs";
import { createInterface } from "node:readline";
import { converse, type Choice } from "./acp.ts";
import { agent } from "./agents.ts";
import { has, plugs, speaks } from "./plugs.ts";
import { clock, type Ctx } from "./run.ts";
import { pen, wrap } from "./say.ts";
import type { Signal } from "./signals.ts";
import { others } from "./writer.ts";

/** Undefined: they pressed Ctrl-C. */
const put = (q: string, spoke?: AbortSignal) => new Promise<string | undefined>((done) => { const r = createInterface({ input: process.stdin, output: process.stderr }); let over = false; const end = (a?: string) => { if (over) return; over = true; r.close(); done(a); }; spoke?.addEventListener("abort", () => { if (!over) process.stderr.write("\n"); end(); }, { once: true }); r.on("SIGINT", () => { process.stderr.write("\n"); end(); }); r.on("close", () => end()); r.question(q, end); });
/** The keys for what an agent offers. The usual three have letters of their own and come first, in the same order for every agent; anything else gets a number. */
export function keys(l: Choice[]): { key: string; o: Choice }[] { const K: Record<string, string> = { allow_once: "y", allow_always: "a", reject_once: "n" }, used = new Set<string>(); let i = 0; return l.map((o) => { let key = K[o.kind]; if (!key || used.has(key)) key = String(++i); used.add(key); return { key, o: /^(?:allow|reject)_(?:once|always)$/.test(o.name) ? { ...o, name: ({ allow_once: "Allow this once", allow_always: "Allow this kind from now on", reject_once: "No", reject_always: "No, and never this kind" } as Record<string, string>)[o.name]! } : o }; }).sort((a, b) => "yan123456789".indexOf(a.key) - "yan123456789".indexOf(b.key)); }

export async function openAgent(argv: string[], x: Ctx, next: (id: string) => Promise<number>): Promise<number> {
  const c = pen(x.look), W = x.look.width - 2, line = (s: string) => x.note(`  ${wrap(s, W, "  ")}`), handed = argv.includes("--handed"), i = argv.indexOf("--model"), model = i >= 0 ? argv[i + 1] : undefined, rest = argv.filter((a, n) => a !== "--handed" && (i < 0 || (n !== i && n !== i + 1))), who = (rest[0] ?? "").toLowerCase();
  const here = plugs().filter((p) => speaks(p.id) && has(p.command)), p = plugs().find((y) => [y.id, y.command, y.name.toLowerCase()].includes(who)), offer = here.length ? `On this machine: ${here.map((y) => y.command).join(", ")}.` : "None of those it knows is on this machine. To see which they are: routes plugs";
  if (!p) { line(who ? `No tool called "${rest[0]}" is known. ${offer}` : `Say which, and what it should do: routes open goose "Fix the tests". ${offer}`); return 1; }
  const a = speaks(p.id) ? agent(p.id) : undefined; if (!a) { line(`${p.name} has a window of its own. Type: ${p.command}`); return 1; } if (!has(a.command)) { line(`${a.name} isn't on this machine: ${a.site}`); return 1; }
  const cwd = realpathSync(process.cwd()), person = !!process.stdin.isTTY && !!process.stderr.isTTY; let task = rest.slice(1).join(" ").trim(); if (!task && person) task = (await put(`\n  What should ${a.name} do? `) ?? "").trim(); if (!task) { line("Nothing was asked, so nothing was started."); return 1; }
  if (!handed) { const near = (others(cwd, plugs().map((y) => y.command)) ?? []).map((y) => plugs().find((z) => z.command === y.command)?.name ?? y.command); if (near.length) { line(`${[...new Set(near)].join(" and ")} is open in this folder too. Two AIs must not change the same files.`); if (!person || !(await put("\n  Go on? [y/n] ") ?? "").trim().toLowerCase().startsWith("y")) return 1; } }
  x.note(`\n  ${c.bold(a.name)} ${c.dim(`in ${basename(cwd)}. Ctrl-C stops what it is doing.${handed ? "" : " What it uses, and who pays for it, is as you have set it there."}`)}\n`);
  // While a question stands, whatever else the agent says waits under it.
  let fresh = true, bare = true, open = false; const held: (() => void)[] = [], shut = () => { open = false; for (const f of held.splice(0)) f(); };
  const say = (t: string): void => { if (open) { held.push(() => say(t)); return; } for (const ch of t.split(/(\n)/)) { if (!ch) continue; if (ch === "\n") { if (fresh && bare) continue; process.stdout.write("\n"); bare = fresh; fresh = true; } else { if (fresh) process.stdout.write("  "); process.stdout.write(ch); fresh = false; bare = false; } } }, does = (t: string): void => { if (open) { held.push(() => does(t)); return; } if (!fresh) process.stdout.write("\n"); fresh = true; bare = false; x.note(c.dim(`  · ${t}`)); };
  const r = await converse(a, task, { cwd, ...(model ? { model } : {}), say, does,
    allow: async (what, l) => { if (!person || !l.length) return undefined; if (!fresh) process.stdout.write("\n"); fresh = true; open = true; try { const k = keys(l); x.note(`\n  ${c.bold(`${a.name} asks to:`)}\n${what.split("\n").slice(0, 30).map((s) => `    ${s.slice(0, 2000)}`).join("\n")}\n\n${k.map(({ key, o }) => `    ${c.bold(key)}  ${o.name}`).join("\n")}`); for (;;) { const s = await put(`\n  Which? [${k.map((y) => y.key).join("/")}] `); if (s === undefined) { process.emit("SIGINT", "SIGINT"); return undefined; } const y = k.find((z) => z.key === s.trim().toLowerCase()); if (y) return y.o.id; } } finally { shut(); } },
    patience: Number(process.env.ROUTES_QUIET) * 1000 || 180_000,
    ...(person ? { quiet: async (n: number, spoke: AbortSignal, says?: Signal) => { if (!fresh) process.stdout.write("\n"); fresh = true; x.note(""); line(says ? `${a.name} seems to have ${says.kind === "pay" ? "been asked for payment" : "run out"}, and keeps trying.` : `${a.name} has said nothing for ${n} minute${n === 1 ? "" : "s"}, and nothing it started is running. Some agents wait for hours when a plan has run out, and don't say so.`); return /^h/i.test((await put(`\n  Go on waiting, or hand its work on to another AI? [w/h] `, spoke) ?? "").trim()); } } : {}),
    more: async () => person ? (await put(`\n  ${c.bold("You")} ${c.dim("(Enter on its own to finish)")} `) ?? "").trim().replace(/^\/?(?:exit|quit)$/i, "") : "" });
  if (r.how === "done") return 0; if (r.how === "stopped") { line(`${a.name} was stopped.`); return 130; } if (r.how === "wrong") { line(`${a.name} stopped. ${r.say ?? r.why?.say ?? ""}`); return 1; }
  x.note(""); line(`${a.name} ${r.why!.kind === "pay" ? "asks for payment" : r.why!.kind === "stalled" ? "was stopped" : "has run out"}${r.why!.until ? `, until ${clock(r.why!.until)}` : ""}. It is closed, and what was asked is kept.`); if (!r.handover) return 75; if (handed || !person) { line(`To go on with another: routes resume ${r.handover}`); return 75; } return next(r.handover);
}
