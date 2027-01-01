// The first page. It shows one thing happening, as it looks: an AI runs out, Routes asks, and another carries on. What it shows of plans is
// the engine's own answer, worked out when the page is built. If the engine stops agreeing with the words beside it, the build stops.
import type { Plan, Routes } from "../src/index.ts";
import { runTool } from "../src/tools.ts";
import { asLastRead } from "../src/run.ts";
import { page } from "../src/handover.ts";
import { DOES, PROMISE, WHAT } from "../src/say.ts";
import { day, esc } from "../site/view.js";
import { count, kept } from "./carry.ts";
import { DRIVEN, KNOWN, STATUS } from "./works.ts";

/** Four facts as they are held, a yes, a no and a silence among them. */
export function facts(r: Routes, nameOf: (p: Plan) => string): string {
  const p = (id: string) => r.registry.plans.find((x) => x.id === id)!, rule = (f: any) => ({ yes: "Yes", no: "No", limited: "With conditions", not_said: "Not said" } as Record<string, string>)[f.is] ?? "Not checked", site = (u: string) => new URL(u).hostname.replace(/^www\./, "");
  const go = p("opencode-go"), vercel = p("vercel-token-pass"), claude = p("anthropic-claude"), rows: [Plan, string, string, any, string?][] = [[go, "What does Go Plus cost?", `$${go.tiers.find((t) => t.id === "opencode-go-plus")!.price.amount} a month`, go.price], [vercel, "May it run with nobody there?", rule(vercel.rules.unattended), vercel.rules.unattended, "unattended"], [claude, "May your own program use it?", rule(claude.rules.own_software), claude.rules.own_software, "own-software"], [go, "May it run with nobody there?", rule(go.rules.unattended), go.rules.unattended, "unattended"]];
  return `<table class="facts"><thead><tr><th scope="col">Plan</th><th scope="col">Question</th><th scope="col">Answer</th><th scope="col">Read on their page</th></tr></thead><tbody>${rows.map(([x, q, a, f, u]) => { if (!f?.source || !f.read) throw new Error(`${x.id}: a fact on the first page has no source`); return `<tr><th scope="row"><a href="/plans/${x.id}/">${esc(nameOf(x))}</a></th><td>${u ? `<a href="/rules/${u}/">${q}</a>` : q}</td><td class="${a === "Not said" ? "unsaid" : ""}">${esc(a)}</td><td><a href="${esc(f.source)}" rel="noopener noreferrer">${esc(site(f.source))}</a>, ${day(f.read).replace(/ 20\d\d$/, "")}</td></tr>`; }).join("")}</tbody></table>`;
}
/** One question put to four plans, answered by the engine when the page is built. If the four stop showing every kind of answer, the build says so. */
const MARK: Record<string, [string, string]> = { yes: ["ready", "Yes"], once_set: ["settle", "Yes, after a check"], not_known: ["unsure", "Not clear"], no: ["no", "No"] };
function asked(live: Routes): string {
  const r = asLastRead(live);
  const x = runTool(r, "my_ai", { owned_tiers: ["openai-chatgpt-plus", "anthropic-claude-max", "google-ai-pro", "alibaba-token-lite"] }).result as any, c = x.can.find((y: any) => y.id === "overnight");
  return `<p class="ask">${esc(c.ask)}</p><ul class="ways">${c.ways.map((w: any) => `<li class="${MARK[w.answer]![0]}"><span>${esc(w.name.replace(", Personal Edition,", ""))}</span><i aria-hidden="true"></i><em>${MARK[w.answer]![1]}</em></li>`).join("")}</ul>`;
}
/** A made-up job, half done. What stands beside it on the page is what Routes writes of it, by the same code as on anybody's machine: only the job is made up. */
function note(): string {
  const say = (o: object) => JSON.stringify(o), ai = (text: string, id: string, name: string, input: object) => say({ type: "assistant", message: { role: "assistant", content: [...(text ? [{ type: "text", text }] : []), { type: "tool_use", id, name, input }] } }), end = (id: string, content: string, bad = false) => say({ type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content, ...(bad ? { is_error: true } : {}) }] } });
  const text = [say({ type: "user", message: { role: "user", content: "Make delivery free from £50, and show it in the basket. Keep prices in pence, and don't touch the old checkout." } }),
    ai("Prices are in pence, so I'll keep whole numbers.", "a", "Edit", { file_path: "/shop/price.mjs", old_string: "a", new_string: "b" }), end("a", "ok"), ai("", "b", "Bash", { command: "npm test" }), end("b", "Exit code 1\n1 failing: an order of exactly £50 is still charged", true),
    ai("", "c", "TodoWrite", { todos: [["Add the delivery charge", "completed"], ["Make it free from £50", "in_progress"], ["Show it in the basket", "pending"]].map(([content, status]) => ({ content, status })) }), end("c", "ok")].join("\n");
  const all = page({ id: "example", at: "2026-12-31T11:26:00Z", program: "claude-code", cwd: "/shop", why: "limit", state: "waiting" }, text), part = (h: string) => { const t = all.split(`\n## ${h}\n`)[1]?.split("\n## ")[0]?.trim(); if (!t) throw new Error(`The note on the first page has lost a part: ${h}`); return t; }, code = (t: string) => esc(t).replace(/`([^`]+)`/g, "<code>$1</code>");
  const list = part("Its own list").split("\n").map((l) => { const m = /^- \[(.)\] (.*)$/.exec(l)!; return `<li class="${m[1] === "x" ? "done" : ""}">${code(m[2]!)}</li>`; }).join(""), lines = (h: string) => part(h).split("\n").filter((l) => l.startsWith("- ")).map((l) => `<p>${code(l.slice(2))}</p>`).join("");
  return `<figure class="note"><div class="sheet"><p class="file">.routes/handover.md</p><h3>What the person asked</h3><p>${code(part("What the person asked").replace(/^> ?/gm, ""))}</p><h3>Its own list</h3><ul>${list}</ul><h3>What it changed, and what it said just before</h3>${lines("What it changed, and what it said just before")}<h3>What it ran, the newest last</h3>${lines("What it ran, the newest last")}</div><figcaption>Part of the page Routes writes, for a made-up job that Claude Code had to leave</figcaption></figure>`;
}
/** What that page is worth to the next AI: worked out from every try that is kept in data/carry.json. */
function worth(): string {
  const k = kept(), m = Object.keys(k.models).sort((a, b) => Number(/:(\d+)b/.exec(b)?.[1]) - Number(/:(\d+)b/.exec(a)?.[1]))[0]!, c = count(k, m), per = (x: { done: number; of: number }) => `${Math.round(x.done / x.of * 100)}%`;
  return `<p>In our tests a new AI finished <b>${per(c.page)}</b> of half-done jobs with this note, and <b>${per(c.nothing)}</b> with only the files and the first question. The jobs were small and made up for the test. <a href="/docs/what-moves/#does-it-help">How it was measured</a></p>`;
}
/** The three steps, as they look. The job is made up. The question is the one Routes puts, and a test holds it to the program's own words. */
const STEPS: [string, string, string][] = [
  ["Claude Code hits its limit", "You're halfway through a job. Routes hears that it has stopped.", `<div class="win"><p class="bar-name">Claude Code</p><div><p class="you">Make delivery free from £50, and show it in the basket</p><p class="did">Changed price.mjs</p><p class="did">Ran npm test: 1 failing</p><p class="stop">You've reached your limit. It starts again at 14:10.</p></div></div>`],
  ["Routes asks you", "Say yes. It closes Claude Code, copies your files and writes a note for the next AI.", `<div class="win question"><p class="bar-name">Routes</p><div><p><b>Claude Code has run out.</b> In webshop.</p><p><b>Go on with Codex?</b></p><p>Claude Code is closed first, so that two AIs don't change the same files, and the files are copied so that you can go back.</p><p class="press"><span>Not now</span><span>Go on</span></p></div></div>`],
  ["Codex carries on", "Same folder, same job, from where it stopped.", `<div class="win"><p class="bar-name">Codex</p><div><p class="you">Read .routes/handover.md in this folder, and carry the work on as it says</p><p class="did">Fixed an order of exactly £50</p><p class="did">Showed delivery in the basket</p><p class="did good">Ran npm test: all passing</p></div></div>`],
];
/** What somebody wants to know before they let a thing like this near their work. */
const ASKED: [string, string][] = [
  ["Will it do anything without asking?", `No. You say yes each time, unless you have written a rule that lets it <a href="/docs/when-it-runs-out/#let-it-go-on-by-itself">go on by itself</a>.`],
  ["Can I undo it?", `Yes. Your files are copied before the next AI starts, and one command puts them back. <a href="/docs/protection/">How your files are protected</a>`],
  ["Who sees my work?", "You, and the AI you let carry on. Routes runs on your computer, with no account and no server of ours. Your work, your questions and your sign-ins never reach us."],
  ["Does it get round my limits?", "No. It moves work between plans you pay for, and keeps to what each company allows. Where a company doesn't say, it tells you so."],
  ["Which AI goes next?", `The one you choose, or the order you write down. Nobody can pay to be placed higher. <a href="/docs/how-it-works/#who-goes-on-next">How it's chosen</a>`],
  ["What does it cost?", `Nothing. It's free and <a href="https://github.com/reynolds-uk/routes" rel="noopener noreferrer">open source</a>. The AI that carries on uses your plan with that company, as it always does.`],
];
const SETUP: [string, string, string][] = [["Install it", "curl -fsSL https://routes.sh/install | sh", "On a Mac or Linux, with Node.js 22.18 or later. Not on Windows yet."], ["Connect your AI tools", "routes connect", "You choose which ones may tell Routes that they have run out, and see every change before it's made."], ["Try it on a made-up job", "routes rehearse", "It moves a small job to your next AI, so that you have seen it work before you need it."]];
const line = (w: string) => `<div class="words"><code>${esc(w)}</code><button type="button" class="copy" data-text="${esc(w)}">Copy</button></div>`;
export function home(r: Routes): string {
  const ways: [string, string, string, string][] = [["install", "Install it", SETUP[0]![1], "For Mac and Linux. No account, no key, no sudo."], ["ai", "Or ask your AI to", "Set up routes.sh for me, so that my work goes on when you run out.", "Say this to Claude Code, Codex, Copilot or whichever you use. It asks before it changes anything."]];
  const [, have, can] = DOES as [[string, string], [string, string], [string, string]], both = KNOWN.tools; for (const t of both) if (STATUS[t.ran_out as keyof typeof STATUS] !== "ready" || STATUS[t.takes_over as keyof typeof STATUS] !== "ready") throw new Error(`The first page says that ${t.name} can hand work on and take it over, and that isn't ready.`);
  return `<div class="home">
<section class="top"><h1>${esc(PROMISE.replace(/\.$/, ""))}</h1><div class="begin"><p class="what">${esc(WHAT)}</p>
<div class="get"><div role="tablist" aria-label="How to begin">${ways.map(([id, t], i) => `<button type="button" role="tab" id="get-${id}" aria-controls="how-${id}" aria-selected="${!i}"${i ? ' tabindex="-1"' : ""}>${t}</button>`).join("")}</div>${ways.map(([id, , w, say], i) => `<div role="tabpanel" id="how-${id}" aria-labelledby="get-${id}"${i ? " hidden" : ""}>${line(w)}<p>${say}</p></div>`).join("")}</div></div></section>
<section class="seen"><h2>What happens when Claude Code runs out</h2><ol>${STEPS.map(([h, p, w], i) => `<li class="at${i}"><h3>${h}</h3><p>${p}</p>${w}</li>`).join("")}</ol><p class="small">An example with a made-up job. It works the other way round too, and between any of the tools below. <a href="/docs/how-it-works/">Every step, in order</a></p></section>
<section class="strip hand"><div class="in"><div class="tells"><h2>The next AI is told where things stand</h2><p>Your files don't say why something was done, or what was tried and didn't work. So Routes writes a note from what was said and done, and the next AI reads it first. <a href="/docs/what-moves/">What is in the note</a></p>${worth()}</div>${note()}</div></section>
<section class="with"><div><h2>Works with the AI tools you use</h2><p class="lede">Each of these can hand work on, and take it over.</p></div><div><ul>${both.map((t) => `<li><a href="${t.guide}">${esc(t.name)}</a></li>`).join("")}</ul><p class="lede">${DRIVEN.ready.length + DRIVEN.beta.length} more can take work over, and <a href="/docs/plug/">your own can join</a>. <a href="/works-with/">What each one can do</a></p></div></section>
<section class="also"><div><h2>It knows your plans, too</h2><dl>${[have, can].map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("")}</dl><p class="lede"><a href="/my-ai/">Tick what you pay for</a> and see, in your browser. There's nothing to install, and nothing is sent.</p></div><div class="put">${asked(r)}<p class="small">One of seven questions, for four of the plans.</p></div></section>
<section class="first"><h2>Before you let it near your work</h2><dl>${ASKED.map(([q, a]) => `<div><dt>${q}</dt><dd>${a}</dd></div>`).join("")}</dl></section>
<section class="strip build"><div class="in"><h2>Set it up in three steps</h2><ol>${SETUP.map(([h, w, p]) => `<li><h3>${h}</h3>${line(w)}<p>${p}</p></li>`).join("")}</ol><p>Or <a href="/connect/">tick your AI tools</a> and get one line that does the first two. Building something of your own? Ask Routes with <a href="/docs/now/"><code>routes now --json</code></a>, over <a href="/docs/mcp/">MCP</a>, or from <a href="/docs/library/">your own code</a>.</p></div></section></div>`;
}
