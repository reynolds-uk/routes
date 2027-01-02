// The program, GitHub, the guides and the website say the same. What Routes is, what it can be told to do, what it does and what has been seen to work are each
// written in one place, and this fails if anywhere else says something different.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { SKILL } from "../src/connect.ts";
import { MORE, OURS } from "../src/plugs.ts";
import { DOES, PROMISE, WHAT } from "../src/say.ts";
import { TOOLS } from "../src/tools.ts";
import { Routes } from "../src/index.ts";
import { DRIVEN, drivenMd, KNOWN, meaning, readmeTable, STATUS, testing, WORD } from "../tools/works.ts";
import { build } from "../tools/site.ts";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), flat = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/[*_`#>]/g, "").replace(/\s+/g, " "), pkg = JSON.parse(read("package.json"));
const reg = JSON.parse(read("v2/registry.json")), site = build(reg, true), page = (p: string) => String(site.get(p)), help = spawnSync(process.execPath, [fileURLToPath(new URL("../src/cli.ts", import.meta.url)), "help"], { encoding: "utf8", env: { ...process.env, ROUTES_ADDRESS: "off" } }).stdout;
const mcp = read("src/mcp.ts");

test("an app that uses Routes is named on the page and its plain version alike, in order of name, and says whose it is if it is ours", () => {
  const html = page("works-with/index.html"), md = page("works-with.md"); assert.deepEqual(KNOWN.apps.map((a) => a.name), KNOWN.apps.map((a) => a.name).sort((a, b) => a.localeCompare(b)));
  for (const a of KNOWN.apps) { assert.ok(html.includes(`<a href="${a.url}">${a.name}</a>`), a.name); assert.ok(md.includes(`[${a.name}](${a.url}): ${a.say}`), a.name); assert.match(a.url, /^https:\/\/[^?#]+$/); } assert.match(KNOWN.apps.find((a) => a.name === "AGNTI")!.say, /By the same maker/);
});
test("one sentence says what Routes is, word for word, everywhere", () => {
  assert.equal(WHAT, "Routes is a free, open source tool. When one AI runs out, it passes the job to the next one you have, with a note of what is done and what is left."); assert.equal(pkg.description, WHAT); assert.match(mcp, /const INSTRUCTIONS = `\$\{WHAT\}/); assert.equal(read("skills/routes/SKILL.md"), SKILL);
  for (const [where, text] of Object.entries({ README: read("README.md"), help, skill: SKILL, "first page": page("index.html"), "first page, plain": page("index.md"), "llms.txt": page("llms.txt"), intro: page("docs/index.html"), "intro, plain": page("docs/intro.md"), "how it works": page("docs/how-it-works/index.html"), "agent guide": page("docs/agents/index.html") })) { assert.ok(flat(text).includes(WHAT), where); }
  assert.ok(page("index.html").includes(`"description":${JSON.stringify(WHAT)}`), "for machines that read the page"); assert.ok(page("index.html").includes(`<meta name="description" content="${WHAT}`));
  // What it used to be called, and what it isn't.
  for (const [where, text] of [["README", read("README.md")], ["help", help], ["skill", SKILL], ...[...site].filter(([f]) => /\.(html|md|txt)$/.test(f)).map(([f, t]) => [f, String(t)])] as [string, string][]) { assert.ok(!/Which AI your software may use|Every route to AI|comparison (?:site|tool)|<what>|Tells you which AI plans can do a job|More from the AI you already have/i.test(text), where); }
});
test("the promise, and the three things that keep it, are the same words on GitHub, on the site and in the program", () => {
  assert.equal(PROMISE, "When your AI hits its limit, the work goes on."); assert.ok(page("index.html").includes(`<h1>${PROMISE.replace(/\.$/, "")}</h1>`)); for (const [where, t] of Object.entries({ README: read("README.md"), help, intro: page("docs/intro.md"), "first page, plain": page("index.md"), "llms.txt": page("llms.txt") })) assert.ok(flat(t).includes(PROMISE), where);
  const told = flat(page("index.html")); for (const [a, b] of DOES.slice(1)) assert.ok(told.includes(a) && told.includes(b), `first page: ${a}`);
  for (const [a, b] of DOES) for (const [where, t] of Object.entries({ README: read("README.md"), "first page, plain": page("index.md"), intro: page("docs/intro.md"), "how it works": page("docs/how-it-works.md") })) { const f = flat(t); assert.ok(f.includes(a) && f.includes(b), `${where}: ${a}`); }
});
test("the program's own screens say the promise, and no older one", () => { const app = read("src/app.ts"); assert.match(app, /tag = PROMISE/); for (const f of readdirSync(new URL("../src/", import.meta.url))) assert.doesNotMatch(read(`src/${f}`), /where each one stops/, f); });
test("My AI is one answer: the same questions in the terminal, on the page, in the guide's place and for an AI", () => {
  const html = page("my-ai/index.html"), md = page("my-ai.md"), x = JSON.parse(/```json\n(\{[\s\S]*?)\n```/.exec(page("docs/my_ai.md"))![1]!); assert.equal(x.name, "my_ai"); assert.ok(TOOLS.some((t) => t.name === "my_ai"));
  const can = (TOOLS.find((t) => t.name === "my_ai")!.run(new Routes(reg), x.arguments) as any).can as any[]; assert.equal(can.length, 7); for (const c of can) { assert.ok(html.includes(`<h3>${c.ask}</h3>`), c.ask); assert.ok(md.includes(c.ask), c.ask); for (const w of c.ways) if (w.source) assert.ok(html.includes(w.source.replaceAll("&", "&amp;")), w.source); }
  for (const t of reg.plans.flatMap((p: any) => p.tiers)) assert.ok(html.includes(`value="${t.id}"`), `${t.id} can be ticked`); for (const t of [read("README.md"), help, SKILL.replace("`my_ai`", "my_ai routes mine"), page("docs/agents.md").replace("`my_ai`", "my_ai routes mine"), page("docs/cli.md"), page("docs/quickstart.md"), page("index.md")]) assert.match(t, /routes mine/); assert.match(page("index.html"), /href="\/my-ai\/"/);
  assert.match(html, /can't tell whether you're signed in, or how much is left/); for (const [f, t] of site) if (/\.(html|md|txt)$/.test(f)) assert.ok(!/start_here/.test(String(t)), `${f} still names start_here`);
});
test("every command is in the help, the README and the guide, and none is there that doesn't exist", () => {
  const src = read("src/command.ts"), known = new Set([...src.matchAll(/word === "([a-z]+)"/g)].map((m) => m[1]!).concat([...src.matchAll(/\[((?:"[a-z]+",? ?)+)\]\.includes\(word\)/g)].flatMap((m) => m[1]!.match(/[a-z]+/g)!)).concat(["models", "plans", "like", "ending"])), hidden = new Set(["heard", "h", "plug"]), says = (t: string) => new Set([...t.matchAll(/routes ([a-z]+)/g)].map((m) => m[1]!));
  const cli = read("site/docs/cli.md"), readme = read("README.md"); for (const w of known) if (w && !hidden.has(w)) { assert.match(help, new RegExp(`\\b${w}\\b`), `help: ${w}`); if (!["help", "mcp"].includes(w)) assert.match(cli, new RegExp(`\`?routes ${w}\\b`), `cli.md: ${w}`); }
  for (const w of ["connect", "resume", "move", "work", "rules", "tell", "rehearse", "doctor", "left", "do", "run", "demo", "plugs", "mine", "plans", "ending", "credits", "check", "proof", "now"]) assert.match(readme, new RegExp(`\`(?:routes )?${w}\\b`), `README: ${w}`);
  const words = new Set([...known, ...says(help), "claude"]); for (const f of readdirSync(new URL("../site/docs/", import.meta.url))) for (const [, w] of read(`site/docs/${f}`).matchAll(/`routes ([a-z_]+)[ `]/g)) assert.ok(words.has(w!) || /_/.test(w!), `${f}: routes ${w} isn't a command`);
});
test("what it does, and how the next one is chosen, are the same in the guide and in the README, and the first page leads there", () => {
  for (const five of ["Watches", "Carries on", "Protects", "Obeys", "Proves"]) { assert.ok(read("README.md").includes(`| **${five}** |`), five); }
  for (const re of [/Your rules first/, /your own results/i, /you pick/, /says why/, /Nobody can pay to be placed higher/i, /passes the same tests/]) for (const t of [read("README.md"), read("site/docs/how-it-works.md")]) assert.match(flat(t), re);
  assert.match(page("index.html"), /Nobody can pay to be placed higher[^<]*<a href="\/docs\/how-it-works\/#who-goes-on-next">/);
});
test("what works with each tool is said once, fits what the program can do, and is never called ready without the real program", () => {
  assert.deepEqual(KNOWN.tools.map((t) => t.id), [...OURS, ...MORE].map((p) => p.id)); for (const t of KNOWN.tools) { const p = [...OURS, ...MORE].find((x) => x.id === t.id)!; assert.equal(t.name, p.name); assert.equal(t.stops === "person", p.stop === "person", t.id); assert.equal(t.left === "no", !p.tells?.includes("left") && !p.left, t.id); assert.equal(t.ran_out === "no", !p.tells?.includes("ran_out"), t.id); assert.ok(t.tried! <= reg.built.slice(0, 10)); for (const [k] of KNOWN.parts) assert.ok(t[k]! in KNOWN.levels, `${t.id} ${k}`); }
  assert.ok(read("README.md").includes(readmeTable()) && read("README.md").includes(drivenMd("https://routes.sh/docs/acp/")), "node tools/build.ts --ours writes it");
  const acp = read("site/docs/acp.md"), N = DRIVEN.ready.length + DRIVEN.beta.length; for (const [w, l] of [["Ready", DRIVEN.ready], ["Beta", DRIVEN.beta]] as const) assert.ok(acp.includes(`| **${w}** | ${l.join(", ")} |`), `the guide names those that are ${w}`); assert.equal(N, 20, "twenty is written out in the guides: change it there too"); assert.ok(page("works-with/index.html").includes(DRIVEN.beta.join(", ")));
  // A visitor is told ready, beta or not yet. What stands behind each word is in TESTING.md, and nowhere else is our own testing the subject.
  assert.equal(read("TESTING.md"), testing(), "node tools/build.ts --ours writes it"); for (const [l, w] of Object.entries(STATUS)) assert.equal(w === "ready", l === "real" || l === "program", l);
  for (const t of [page("works-with/index.html")]) for (const x of KNOWN.tools) for (const [k, w] of KNOWN.parts) assert.ok(t.includes(`<td data-l="${w}" class="${STATUS[x[k] as keyof typeof STATUS]}">${WORD[STATUS[x[k] as keyof typeof STATUS]]}</td>`), `${x.id} ${k}`); assert.ok(read("README.md").includes(meaning()), "what the words in the table mean"); for (const x of KNOWN.tools) assert.ok(page("index.html").includes(`<a href="${x.guide}">${x.name}</a>`), x.name);
  for (const [where, t] of [["README", read("README.md")], ...[...site].filter(([f]) => /\.(html|md|txt)$/.test(f)).map(([f, x]) => [f, String(x)])] as [string, string][]) assert.ok(!/Stand-in only|Seen for real|Tried by us|has been seen to work|between two real accounts/i.test(t), where);
});
test("who can take work now is one answer, under one name, in every place, and its maker is named", () => {
  const eg = JSON.parse(/```json\n([\s\S]*?)```/.exec(read("site/docs/now.md"))![1]!), schema = JSON.parse(read("schema/now.schema.json")), cans = schema.$defs.worker.properties.can.enum as string[]; assert.deepEqual(JSON.parse(page("schema/now.json")), schema);
  for (const k of Object.keys(eg)) assert.ok(k in schema.properties, k); for (const k of Object.keys(eg.workers[0])) assert.ok(k in schema.$defs.worker.properties, k); for (const c of cans) { assert.ok(read("site/docs/now.md").includes(`| \`${c}\` |`), c); assert.ok(page("docs/agents.md").includes(`\`${c}\``), c); }
  for (const [where, t] of Object.entries({ README: read("README.md"), help, cli: page("docs/cli.md"), agents: page("docs/agents.md"), "my ai": page("docs/my-ai.md"), "first page": page("index.html") })) assert.match(t, /routes now/, where); for (const t of [SKILL, page("docs/agents.md"), mcp]) assert.match(t, /who_can_work/);
  for (const [where, t] of Object.entries({ README: read("README.md"), NOTICE: read("NOTICE"), about: page("docs/about.md"), licence: page("docs/licence.md"), intro: page("docs/intro.md"), "first page": page("index.html"), package: pkg.author })) assert.ok(t.includes("David Reynolds"), where); assert.match(read("README.md"), /routes\.sh\/docs\/licence\//);
});
test("the daily look keeps its memory from being built, every workflow has its limits, and the rules for working here are where an AI looks", () => {
  const keep = read(".github/workflows/keep.yml"); assert.match(keep, /\{"git":\{"deploymentEnabled":false\}\}/); assert.match(keep, /\\tvercel\.json\\n/); assert.equal([...keep.matchAll(/cron:/g)].length, 1); assert.match(keep, /if \(Date\.parse\(b\.read\) - Date\.parse\(a\.read \?\? 0\) >= 6048e5\)/); for (const p of ["docs/pay-by-use.md", "docs/registry.md"]) assert.match(page(p), /once a week/, p); for (const f of readdirSync(new URL("../.github/workflows/", import.meta.url))) { const t = read(`.github/workflows/${f}`); assert.match(t, /timeout-minutes: \d+/, f); assert.match(t, /cancel-in-progress: true/, f); }
  assert.deepEqual(JSON.parse(read("vercel.json")).git.deploymentEnabled, { main: true, "**": false }); assert.match(read("AGENTS.md"), /Batch your work/); assert.match(read("CONTRIBUTING.md"), /AGENTS\.md/); assert.equal(pkg.name, "routes.sh"); assert.equal(pkg.dependencies, undefined);
});
test("one version, and the pages a plug or a tool needs are really there", () => {
  const entry = JSON.parse(read("server.json")); assert.equal(entry.name, pkg.mcpName); assert.equal(entry.version, pkg.version); assert.equal(entry.packages[0].version, pkg.version); assert.equal(entry.packages[0].identifier, pkg.name); assert.ok(entry.description.length <= 100);
  assert.equal(reg.software, pkg.version); assert.ok(page("index.html").includes(`"softwareVersion":"${pkg.version}"`)); assert.match(help, new RegExp(`^routes ${pkg.version.replaceAll(".", "\\.")}`)); assert.deepEqual(JSON.parse(page("schema/plug.json")), JSON.parse(read("schema/plug.schema.json"))); assert.deepEqual(JSON.parse(page("v2/tools.json")).tools.map((t: any) => t.id), [...OURS, ...MORE].map((p) => p.id));
  const eg = JSON.parse(/```json\n([\s\S]*?)```/.exec(read("site/docs/plug.md"))![1]!); return import("../src/plugs.ts").then(({ wrong }) => assert.deepEqual(wrong(eg), []));
});
test("nobody is sent to the npm package called routes, which isn't ours", () => {
  // Ours is routes.sh. Somebody else has held "routes" since 2011, so an import or an install by that name would fetch their code.
  for (const [where, text] of [["README", read("README.md")], ["help", help], ["skill", SKILL], ...[...site].filter(([f]) => /\.(html|md|txt)$/.test(f)).map(([f, t]) => [f, String(t)])] as [string, string][]) { const t = text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/<[^>]+>/g, ""); assert.ok(!/from\s+["']routes["'/]|(?:npm (?:i|install|add)|npx)(?: -\S+)* routes(?![.\w-])/.test(t), where); }
  assert.match(read("site/docs/library.md"), /from "routes\.sh\/open"/); assert.equal(pkg.name, "routes.sh"); assert.ok(pkg.exports["./open"]);
});
