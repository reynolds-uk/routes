// The website can't drift from the engine: every link, request, command and reference page is checked against it.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { sound } from "../src/credits.ts";
import { Routes, type Registry } from "../src/index.ts";
import { runTool, TOOLS } from "../src/tools.ts";
import { build, serve } from "../tools/site.ts";
import { JOINS, linkOf } from "../tools/connect-page.ts";
import { entries, RULES } from "../tools/rules.ts";
import { createHash } from "node:crypto";
import { allowanceWords, changesHtml, COLOURS, day, STATUS, SPEND, TRAIT, useHtml, ways } from "../site/view.js";
import { TRAITS } from "../src/alternatives.ts";

const root = fileURLToPath(new URL("..", import.meta.url)), registry = JSON.parse(readFileSync(join(root, "v2/registry.json"), "utf8")) as Registry, now = new Date("2026-12-30T12:00:00Z");
const text = (m: Map<string, string | Buffer>) => new Map([...m].filter((x): x is [string, string] => typeof x[1] === "string"));
const all = build(registry, false, now), files = text(all), html = [...files].filter(([p]) => p.endsWith(".html")), guides = readdirSync(join(root, "site/docs")).map((f) => [f, readFileSync(join(root, "site/docs", f), "utf8")] as const);

test("every link on every page, and in every plain page, leads somewhere", () => {
  // A link that opens an app on the reader's own machine leads out of the site. Only those in the list, letter for letter, on the one page they belong to.
  const opens = new Set(JOINS.tools.filter((t) => t.by === "link").map((t) => linkOf(t).replaceAll("&", "&amp;")));
  const there = (u: string, from: string) => { const [path = "", hash] = u.split("#"), p = path.split("?")[0]!, f = !p ? from : p === "/" ? "index.html" : p.endsWith("/") ? `${p.slice(1)}index.html` : p.slice(1); assert.ok(all.has(f), `${from} -> ${u}`); if (hash && f.endsWith(".html") && !f.startsWith("playground")) assert.ok(files.get(f)!.includes(`id="${hash}"`), `${from} -> ${u}`); };
  for (const [p, b] of html) for (const [, u] of b.matchAll(/(?:href|src|data-md)="([^"]+)"/g)) if (!u!.startsWith("https://") && !(p === "connect/index.html" && opens.has(u!))) there(u!, p);
  for (const [p, b] of files) if (/\.(md|txt)$/.test(p)) for (const [, u] of b.matchAll(/\]\((\/[^)]+)\)/g)) there(u!, p);
  // A link is never left standing as it was typed, and a web page leads to web pages: the plain one is only behind "Plain version".
  for (const [p, b] of html) { const said = b.replace(/<(pre|code|script|style)\b[\s\S]*?<\/\1>/g, ""); assert.doesNotMatch(said, /\]\((?:[/#]|https:)/, p); assert.doesNotMatch(said, /<a href="\/docs\/[\w-]+\.md"(?![^<]*Plain version)/, p); }
  for (const [, , u] of JSON.parse(files.get("search.json")!)) there(u, "search.json");
});
test("every request in the guides runs, and every live example has an answer on the page before scripts load", () => {
  const r = new Routes(registry, now); r.credits = sound(JSON.parse(readFileSync(new URL("../v2/credits.json", import.meta.url), "utf8")))!; let n = 0;
  for (const [p, b] of files) if (p.endsWith(".md")) for (const [, j] of b.matchAll(/```json\n([\s\S]*?)\n```/g)) { const x = JSON.parse(j!); if (x.arguments) { const a = runTool(r, x.name, x.arguments); assert.equal(a.error, false, p); assert.notEqual(a.result.found, false, p); n++; } }
  assert.ok(n >= TOOLS.length); for (const [p, b] of html) for (const [, inner] of b.matchAll(/class="try-(?:check|like)"[^>]*>([\s\S]{0,200})/g)) assert.match(inner!, /class="answer"/, p);
});
test("every command in the guides that isn't marked by-hand really runs", () => {
  const home = mkdtempSync(join(tmpdir(), "routes-site-")); mkdirSync(join(home, ".routes"), { recursive: true }); mkdirSync(join(home, ".local/bin"), { recursive: true });
  // The very file people install, unpacked as the installer does it.
  execFileSync("tar", ["-xzf", "-", "-C", home], { input: all.get("get/routes.tgz") as Buffer }); renameSync(join(home, "routes"), join(home, ".routes/app")); symlinkSync(join(home, ".routes/app/dist/cli.js"), join(home, ".local/bin/routes")); let n = 0;
  for (const [f, b] of guides) for (const [, c] of b.matchAll(/```sh\n([\s\S]*?)\n```/g)) { const out = execFileSync("bash", ["-euo", "pipefail", "-c", c!], { env: { ...process.env, HOME: home, PATH: `${join(home, ".local/bin")}:${process.env.PATH}`, ROUTES_HOME: join(home, ".routes"), ROUTES_ADDRESS: "off", ROUTES_SEED: join(root, "test/held/v2/registry.json") }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); assert.ok(out.trim(), f); n++; if (f === "keep-checking.md" && c!.includes("nightly")) assert.match(out, /^pause nightly review requires_configuration \[ 'connected:vercel-token-pass\/restricted-key' \]/); }
  assert.ok(n >= 7, String(n));
});
test("each question the engine answers has a page with all its arguments, and no page is for one that's gone", () => {
  for (const t of TOOLS) { const m = files.get(`docs/${t.name}.md`)!; for (const k of Object.keys(t.inputSchema.properties)) assert.ok(m.includes(`| \`${k}\` |`), `${t.name} ${k}`); }
  for (const [f, b] of guides) for (const [, w] of b.matchAll(/`((?:find|get|list|check|compare|start|can|whats)_[a-z]+)`/g)) assert.ok(w!.endsWith("_minutes") || TOOLS.some((t) => t.name === w), `${f}: ${w}`);
  assert.deepEqual(Object.keys(TRAIT).sort(), Object.keys(TRAITS).sort()); assert.deepEqual(Object.keys(STATUS), ["ready", "requires_configuration", "uncertain", "incompatible"]); assert.equal(Object.keys(SPEND).length, 4);
  const reg = guides.find(([f]) => f === "registry.md")![1]; for (const n of [registry.review_days.price, registry.review_days.rules, registry.review_days.data]) assert.ok(reg.includes(`| ${n} days |`));
});
test("open to all, but a copy on one machine keeps out of search; nothing from elsewhere; no slogans we can't stand behind", () => {
  const open = text(build(registry, true, now)); for (const [p, b] of html) { assert.match(b, /noindex/, p); assert.doesNotMatch(b, /(?:src|href)="(?:http:|\/\/)|<script(?![^>]*(?:src|application\/(?:ld\+)?json))|\son\w+="|undefined|\[object/, p); assert.doesNotMatch(open.get(p)!, /noindex/); }
  assert.match(files.get("robots.txt")!, /Disallow: \/$/m);
  for (const [p, b] of open) assert.doesNotMatch(b, /not published|private preview|once published|no public package|localhost:41/i, p); assert.match(open.get("robots.txt")!, /Allow: \/\n\nSitemap/); const map = open.get("sitemap.xml")!; for (const u of ["/", "/models/", "/models/glm-5.4/", "/plans/opencode-go/", "/docs/about/"]) assert.ok(map.includes(`<loc>https://routes.sh${u}</loc>`), u); for (const [, u] of map.matchAll(/<loc>https:\/\/routes\.sh\/([^<]*)</g)) assert.ok(open.has(`${u}index.html`), u); assert.match(open.get("install")!, /from="\$\{ROUTES_FROM:-https:\/\/routes\.sh\}"/);
  for (const [f, b] of guides) { assert.doesNotMatch(b, /\b(seamless|effortless|powerful|cutting-edge|guaranteed|100%|the best plan for)\b/i, f); assert.doesNotMatch(b, /by hand(?!')/i, f); }
  if (!registry.plans.some((p) => p.routes.some((x) => x.proof.state === "tested"))) assert.match(files.get("docs/carry-on.md")!, /Jobs that carry themselves on are in \*\*beta\*\*/, "not called ready before one has been tested with a real account");
});
test("every model a held plan carries has its page, and every page says how to report a mistake", () => {
  const carried = new Set(registry.plans.flatMap((p) => p.routes.flatMap((x) => Object.keys(x.models)))); for (const m of carried) { const p = files.get(`models/${m.split("/").pop()!.toLowerCase()}/index.html`); assert.ok(p, m); for (const q of registry.plans.filter((q) => q.routes.some((x) => Object.hasOwn(x.models, m)))) assert.ok(p!.includes(`/plans/${q.id}/`), `${m} ${q.id}`); }
  for (const [p, b] of html) assert.match(b, /issues\/new\?template=mistake\.yml/, p);
});
test("what the guides show a command printing is what it prints", () => { const q = files.get("docs/quickstart.md")!; assert.match(q, /Which program will use it\?[\s\S]*❯ Codex[\s\S]*❯ OpenCode Go/); assert.doesNotMatch(String(q), /\x1b/); assert.match(files.get("docs/quickstart/index.html") as string, /<span class="go">❯<\/span>/); assert.doesNotMatch(files.get("docs/quickstart/index.html")!, /\x1b|\u0001/); assert.match(files.get("docs/quickstart/index.html")!, /class="ink p-opencode-go"/); });
test("what a registry or an answer holds can't become part of the page", () => {
  const bad = structuredClone(registry), p = bad.plans.find((x) => x.id === "opencode-go")!; p.price.text = 'x <img src=x onerror=1> [y](javascript:alert(1))'; p.routes[0]!.name = '"><script>alert(1)</script>';
  for (const [f, b] of text(build(bad, false, now))) if (f.endsWith(".html")) { assert.doesNotMatch(b, /<img src=x|<script>alert|href="javascript/, f); }
  assert.doesNotMatch(useHtml({ answer: "<b onclick=x>", routes: [], ruled_out: [{ route: "a", name: "<i>: <i>", because: [{ about: "x", why: "refused", say: "<i>", source: "javascript:alert(1)" }] }] }, "<i>"), /<b onclick|<i>|javascript/);
});
test("an agent that asks for plain text gets it, for any page", async () => {
  const s = await serve(all, 0), at = `http://127.0.0.1:${(s.address() as { port: number }).port}`, md = async (p: string) => { const r = await fetch(at + p, { headers: { accept: "text/markdown" } }); return `${r.headers.get("content-type")} ${(await r.text()).slice(0, 30)}`; };
  try { assert.match(await md("/docs/agents/"), /markdown.*# Agent guide/); assert.match(await md("/docs/"), /# Introduction/); assert.match(await md("/"), /# Routes/); assert.match(await md("/plans/synthetic/"), /# Synthetic/);
  assert.match(await (await fetch(`${at}/docs/agents`)).text(), /<!doctype/); assert.equal((await fetch(`${at}/../package.json`)).status, 404); assert.equal((await (await fetch(`${at}/v2/registry.json`)).json()).version, 2); } finally { s.closeAllConnections(); s.close(); }
});
test("dates are written as people say them", () => assert.deepEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-11", "2026-12-22", "2026-12-30"].map(day), ["1st December 2026", "2nd December 2026", "3rd December 2026", "11th December 2026", "22nd December 2026", "30th December 2026"]));
test("the watch knows a price however it is written", async () => { const { weigh } = await import("../tools/pages.ts"); const page = (l: string) => weigh("u", ["a line", "b line", "c line", "d line", l], undefined, [], ["$18"], "d").state.marks.length; for (const l of ["Starting at just 18 USD per month", "$18/month", "$ 18.00", "US$18", "18.00 USD"]) assert.equal(page(l), 1, l); for (const l of ["$180", "118 USD", "$18.50", "18 models"]) assert.equal(page(l), 0, l); });
test("every plan has a colour of its own, and the map tells every state apart", () => {
  for (const p of registry.plans) assert.ok(Object.hasOwn(COLOURS, p.id), p.id); assert.equal(new Set(Object.values(COLOURS)).size, Object.keys(COLOURS).length);
  const r = new Routes(JSON.parse(readFileSync(join(root, "test/held/v2/registry.json"), "utf8")), now), job = { model: "glm-5.4", application: "opencode", unattended: false, business: false, no_extra_spend: true, owned_tiers: ["opencode-go-plus"] }, S = "set:opencode-use-balance-off", C = "connected:opencode-go/opencode", at = (more: object) => Object.fromEntries(ways(runTool(r, "check_use", { ...job, ...more }).result).map((w: any) => [w.id, w.state]));
  const a = at({}); assert.equal(a["opencode-go/opencode"], "if"); assert.equal(a["ollama-cloud/key"], "maybe"); assert.equal(a["vercel-token-pass/ordinary-key"], "no"); assert.equal(at({ conditions_met: [S, C] })["opencode-go/opencode"], "ready"); assert.equal(at({ conditions_not_met: [S] })["opencode-go/opencode"], "stopped"); assert.equal(at({ used_up: ["opencode-go-plus"] })["opencode-go/opencode"], "stopped");
  assert.deepEqual(Object.keys(at({ used_up: ["opencode-go-plus"] })), Object.keys(a), "a change moves the lines, not the list");
});
test("the changes page says what it was, what it is, what it means and where, for a real change", () => {
  const next = structuredClone(registry); next.changes = [{ day: "2027-01-05", id: "opencode-go", kind: "price", path: "tiers.opencode-go.price.amount", before: 10, after: 12 }, { day: "2027-01-05", id: "vercel-token-pass", kind: "rules", path: "rules.unattended.is", before: "yes", after: "no" }, { day: "2027-01-05", id: "zhipuai/glm-5.4", kind: "dates", path: "endings.zhipuai/glm-5.4", after: { on: "2027-03-01", is: "set" } }, { day: "2027-01-05", id: "openai/no-page-here", kind: "dates", path: "endings.openai/no-page-here.on", before: "2027-02-01", after: "2027-03-01" }];
  const page = text(build(next, false, now)).get("ending/index.html")!; assert.match(page, /5th January 2027/); assert.match(page, /was 10, now 12/); assert.match(page, /was yes, now no/); assert.match(page, /Check any job on this plan again/); assert.match(page, /token-pass-use-cases/); assert.match(page, /<a href="\/models\/glm-5\.4\/">GLM 5\.4<\/a>[\s\S]*?1st March 2027, newly announced/); assert.doesNotMatch(page, /\/plans\/(zhipuai|openai)\//); assert.match(page, /was 1st February 2027, now 1st March 2027/); assert.doesNotMatch(page, /Nothing in it has changed/); next.changes = []; assert.match(text(build(next, false, now)).get("ending/index.html")!, /Nothing in it has changed yet/);
  assert.equal(changesHtml([], String, () => undefined), ""); assert.match(allowanceWords({ compared: 2, smaller: 1, same: 0, larger: 1, times: [.5, 2] }, "X"), /More than X on 1 model, less on 1/); assert.match(allowanceWords(undefined, "X"), /isn't held/);
});
test("an AI that opens any page gets it as plain words, and routes.sh/ with a model's name is that model", () => {
  const v = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")), rx = (s: string) => new RegExp(`^${s.replace(/\./g, (m, i, all) => /:\w+\([^/]*$/.test(all.slice(0, i)) ? m : "\\.").replace(/:(\w+)\(/g, "(?<$1>")}$`), ok = (h: any[] | undefined, q: Record<string, string>) => (h ?? []).every((x) => q[x.key] !== undefined && new RegExp(`^${x.value}$`).test(q[x.key]!));
  const go = (path: string, q: Record<string, string>) => { for (const list of ["redirects", "rewrites"] as const) { if (list === "rewrites" && (files.has(path.slice(1)) || files.has(`${path.slice(1).replace(/\/?$/, "/")}index.html`) || path === "/")) return path; for (const r of v[list]) { const m = rx(r.source).exec(path); if (m && ok(r.has, q)) return r.destination.replace(/:name/g, m.groups?.name ?? ""); } } return path; };
  const ai = { accept: "text/markdown, text/html, */*", "user-agent": "x" }, person = { accept: "text/html,application/xhtml+xml", "user-agent": "Mozilla/5.0" }, curl = { accept: "*/*", "user-agent": "curl/8.7.1" };
  for (const q of [ai, curl]) for (const [a, b] of [["/", "/index.md"], ["/plans/", "/plans.md"], ["/models/glm-5.4/", "/models/glm-5.4.md"], ["/models/glm-5.4", "/models/glm-5.4.md"], ["/docs/", "/docs/intro.md"], ["/docs/check_use/", "/docs/check_use.md"], ["/glm-5.4", "/models/glm-5.4.md"], ["/claude-opus-4-5", "/models/claude-opus-4-5.md"], ["/rules/", "/rules.md"], ["/rules/unattended/", "/rules/unattended.md"], ["/rules/own-software", "/rules/own-software.md"], ["/ending", "/ending.md"], ["/compare/", "/compare.md"]]) { assert.equal(go(a!, q), b, a); assert.ok(files.has(b!.slice(1)), b); }
  for (const p of ["/install", "/try", "/get/routes.tgz", "/v2/registry.json", "/models/glm-5.4.md", "/docs/check_use.md", "/index.md", "/llms.txt"]) { for (const q of [ai, curl, person]) assert.equal(go(p, q), p, p); }
  for (const p of ["/", "/plans/", "/docs/", "/models/glm-5.4/", "/rules/unattended/", "/ending/"]) assert.equal(go(p, person), p); assert.equal(go("/glm-5.4", person), "/models/glm-5.4/index.html"); assert.ok(files.has("models/glm-5.4/index.html"));
  // An address we gave up leads on, for whoever kept the link: NOTICE has it in every copy already installed.
  for (const p of ["/docs/name", "/docs/name/"]) assert.equal(go(p, person), "/docs/licence/"); assert.equal(go("/docs/name.md", ai), "/docs/licence.md"); assert.ok(files.has("docs/licence/index.html") && files.has("docs/licence.md") && !files.has("docs/name.md"));
});
test("the first page tells an AI how to ask, how to keep it, and what a yes is", () => { const s = String(files.get("index.md")); for (const w of ["routes.sh/try | sh -s -- glm-5.4", "routes.sh/install | sh", "routes connect", "routes mine add", "Only \"Ready\" means go", "never put one in a command"]) assert.ok(s.includes(w), w); assert.ok(String(files.get("llms.txt")).startsWith(s.slice(0, 400))); assert.match(String(files.get("index.html")), /Say this to Claude Code, Codex, Copilot or whichever you use/); });
test("the first page shows work going on, and every case on it is the engine's own", () => {
  const h = String(files.get("index.html")); for (const [, id] of h.matchAll(/aria-controls="([^"]+)"/g)) assert.ok(h.includes(` id="${id}"`), id); assert.equal(h.match(/<h1>/g)!.length, 1); assert.match(h, /An example with a made-up job/);
  // The question on it is the one that Routes puts, word for word.
  const puts = readFileSync(new URL("../src/resume.ts", import.meta.url), "utf8"); for (const w of ["is closed first, so that two AIs don't change the same files, and the files are copied so that you can go back.", "Go on with ", "has run out", "Go on\""]) assert.ok(puts.includes(w), w); for (const w of ["Claude Code is closed first, so that two AIs don't change the same files, and the files are copied so that you can go back.", "Go on with Codex?", "Claude Code has run out.", "<span>Not now</span><span>Go on</span>"]) assert.ok(h.includes(w), w);
  for (const w of ["https://routes.sh/install | sh", "routes rehearse", "Set up routes.sh for me"]) assert.ok(h.includes(w), w);
  // Plans and models is for looking things up. What an agent sends and gets back is in the guides.
  assert.doesNotMatch(String(files.get("look-up/index.html")), /check_use|"arguments"/); assert.match(String(files.get("style.css")), /html:not\(\.js\) \[role=tabpanel\]\[hidden\]/);
});
test("every script a page loads is on the site, and so is everything those load", () => {
  let n = 0; for (const [f, b] of files) if (f.endsWith(".js")) for (const [, w] of String(b).matchAll(/(?:from|import)\s*\(?\s*"(\.{1,2}\/[^"]+|\/[^"]+)"/g)) { n++; const to = new URL(w!, `https://x.test/${f}`).pathname.slice(1); assert.ok(files.has(to), `${f} loads ${to}`); }
  for (const [f, b] of files) if (f.endsWith("index.html")) for (const [, s] of String(b).matchAll(/<script[^>]* src="\/([^"]+)"/g)) assert.ok(files.has(s!), `${f} loads ${s}`);
  assert.ok(n > 5);
});
test("a search engine finds each page once, under its own name, with its own words", () => {
  const open = text(build(registry, true, now)), titles = new Map<string, string>(), abouts = new Map<string, string>(), un = (s: string) => s.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">");
  for (const [f, b] of open) if (f.endsWith("index.html") && f !== "docs/intro/index.html") {
    const t = un(/<title>([^<]+)</.exec(b)![1]!), d = un(/name="description" content="([^"]+)"/.exec(b)![1]!), at = `https://routes.sh/${f.slice(0, -10)}`;
    assert.equal(titles.get(t), undefined, `${f} and ${titles.get(t)}: ${t}`); titles.set(t, f); assert.equal(abouts.get(d), undefined, `${f} and ${abouts.get(d)}: ${d}`); abouts.set(d, f);
    assert.ok(t.length <= 90, `${f}: ${t}`); assert.ok(d.length >= 50 && d.length <= 420, `${f}: ${d.length}`); assert.ok(b.includes(`<link rel="canonical" href="${at}">`), f);
    assert.equal(b.match(/<h1[ >]/g)?.length, 1, f); const ld = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(b); if (ld) { const g = JSON.parse(ld[1]!)["@graph"]; for (const x of g.filter((y: any) => y["@type"] === "BreadcrumbList")) { assert.equal(x.itemListElement.at(-1).item, at, f); for (const i of x.itemListElement) assert.ok(open.has(`${i.item.slice(18)}index.html`), `${f} ${i.item}`); } }
    if (!["playground/index.html"].includes(f)) { const twin = /type="text\/markdown" href="\/([^"]+)"/.exec(b); assert.ok(twin && open.has(twin[1]!), `${f} has no plain version`); }
    assert.doesNotMatch(b, /\]\(\/|\sstyle="/, `${f}: raw link words, or a style the page's own rules forbid`);
    assert.doesNotMatch(b.replace(/<pre[\s\S]*?<\/pre>|<code>[\s\S]*?<\/code>|="[^"]*"/g, ""), /\*\*|&lt;https|\u0002/, `${f}: marks that should have been turned into bold or a link`);
  }
  assert.ok(open.get("docs/intro/index.html")!.includes('rel="canonical" href="https://routes.sh/docs/"'));
  for (const [, u, d] of open.get("sitemap.xml")!.matchAll(/<loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<)?/g)) { assert.ok(!d || d <= registry.built.slice(0, 10), `${u} ${d}`); }
});
test("each question across every plan counts every plan once, and says what the engine says of the limit", () => {
  const r = new Routes(registry, now); assert.equal(RULES.length, 6);
  for (const q of RULES) { const l = entries(q, r, (p) => p.name); assert.deepEqual(l.map((e) => e.plan.id).sort(), registry.plans.map((p) => p.id).sort(), q.id); const h = files.get(`rules/${q.id}/index.html`)!; for (const p of registry.plans) assert.ok(h.includes(`href="/plans/${p.id}/"`), `${q.id} ${p.id}`); const n = [...h.matchAll(/class="a-\w+"><b>(\d+)<\/b>/g)].reduce((a, m) => a + Number(m[1]), 0); assert.equal(n, registry.plans.length, q.id); for (const e of l) if (e.is !== "not_said" && e.is !== "not_checked") for (const s of e.says) assert.ok(s.text || s.source || s.way, `${q.id} ${e.plan.id} says nothing`); }
  // Never "It stops" for a plan that stops only while a setting is right.
  for (const e of entries(RULES.find((q) => q.id === "at-the-limit")!, r, (p) => p.name)) if (e.is === "yes") for (const x of e.plan.routes) assert.equal(r.one(x.id, {})!.may_spend_more, "no", x.id);
});
test("an agent finds the skill, unchanged, and every list it is sent to", () => {
  const i = JSON.parse(files.get(".well-known/agent-skills/index.json")!), [k] = i.skills, md = files.get(k.url.slice(1))!; assert.equal(k.digest, `sha256:${createHash("sha256").update(md).digest("hex")}`); assert.equal(md, readFileSync(join(root, "skills/routes/SKILL.md"), "utf8")); assert.equal(k.type, "skill-md");
  for (const x of JSON.parse(files.get(".well-known/api-catalog")!).linkset) for (const u of [x.anchor, ...x["service-doc"].map((d: any) => d.href), ...x["service-meta"].map((d: any) => d.href)]) { const p = u.replace("https://routes.sh/", ""); assert.ok(files.has(p) || files.has(`${p}index.html`), u); }
  const v = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8")), link = v.headers[0].headers.find((h: any) => h.key === "Link").value; for (const [, u] of link.matchAll(/<\/([^>]+)>/g)) assert.ok(files.has(u), u);
});
test("the speed that is told is worked out from the samples that are kept", async () => { const { kept, wrongIn } = await import("../tools/speed.ts"), s = kept(); assert.deepEqual(wrongIn(s), []); assert.ok(s.rows.length >= 6); assert.ok(wrongIn({ ...s, rows: [{ ...s.rows[0]!, middle: 0.01 }] }).length); assert.match(String(files.get("docs/speed.md")), /thousandths of a second/); });
test("the site can still be built when nobody has read a page again for months, and says that its example goes by what was last read", () => {
  const site = build(registry, false, new Date(Date.now() + 120 * 864e5)); assert.match(String(site.get("index.html")), /Know what you can do/); assert.match(String(site.get("look-up/index.html")), /Every answer says where it was read/);
});
