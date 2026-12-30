// One turn of the service that keeps Routes true. Run it once a day, anywhere: it needs Node, the internet and one folder to remember things in.
//   node tools/keep.ts <state folder> [a copy of models.dev]
// It looks at every page our facts rest on, reads the makers' end-date tables, looks for plans we don't hold, and builds the
// registry and the site. Nobody has to be there. What it may do alone only ever makes an answer more careful, or adds a
// company's own dated row. A price, a rule or an address is never changed here: that takes somebody reading the page.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Registry } from "../src/index.ts";
import { assemble, REVIEW } from "./build.ts";
import { discover, type Lead } from "./discover.ts";
import { lookEndings, MAKERS } from "./endings.ts";
import { due, look, looks, modelChanges, report, type State } from "./pages.ts";
import { readdirSync } from "node:fs";

const data = new URL("../data/", import.meta.url), json = (u: URL | string) => JSON.parse(readFileSync(u, "utf8"));
export interface Memory { pages: State; endings?: any[]; rows?: Record<string, number>; leads?: Record<string, string>; registry?: Registry; upstream?: any }
export interface Turn { memory: Memory; registry: Registry; title: string; body: string; act: boolean; ok: boolean }

export async function turn(m: Memory, day: string, o: { get?: typeof fetch; models?: string; upstream?: any; makers?: typeof MAKERS } = {}): Promise<Turn> {
  const plans = readdirSync(new URL("plans/", data)).filter((f) => f.endsWith(".json")).map((f) => json(new URL(`plans/${f}`, data))), held = json(new URL("upstream.json", data)), upstream = o.upstream ?? (m.upstream && m.upstream.read > held.read ? m.upstream : held), notes: string[] = [];
  const seen = await look(plans, m.pages, day, o.get), ours = json(new URL("endings.json", data)) as any[];
  // Rows read by the machine win over ours only when they are newer.
  const joined = new Map([...ours, ...(m.endings ?? [])].sort((a, b) => a.read.localeCompare(b.read)).map((e) => [`${e.model} ${e.at}`, e]));
  const ends = await lookEndings([...joined.values()], m.rows ?? {}, upstream.carriers, day, o.get, o.makers);
  const before = m.registry ?? json(new URL("../v2/registry.json", import.meta.url)) as Registry, blank = existsSync(new URL("proof.json", data)) ? json(new URL("proof.json", data)) : {};
  const { registry, problems } = assemble(plans, upstream, json(new URL("needs.json", data)), blank, day, before, { endings: ends.endings, looks: looks(plans, seen.state) });
  if (problems.length) throw new Error(`The registry was not built: ${problems.slice(0, 3).join("; ")}`);
  const found: Lead[] = o.models ? discover(o.models, plans, json(new URL("leads.json", data))) : [], fresh = found.filter((l) => !m.leads?.[l.id]);
  const late = due(plans, REVIEW, day), news = o.models && m.upstream ? modelChanges(m.upstream, upstream) : [], r = report(seen.findings, late, news, day), doubts = Object.entries(registry.looks ?? {}).filter(([, l]) => l.doubt).map(([u]) => u);
  if (ends.say.length) notes.push("", "## End dates", ...ends.say.map((s) => `- ${s}`));
  if (fresh.length) notes.push("", "## Plans we don't hold", ...fresh.map((l) => `- ${l.name} (\`${l.id}\`)${l.page ? `: ${l.page}` : ""}. ${l.why}`), "", "To settle one, write it in `data/leads.json`.");
  if (doubts.length) notes.push("", "## Answers held back until these are read", ...doubts.map((u) => `- ${u}`));
  const read = seen.findings.filter((f) => f.what !== "unreadable").length, ok = read > seen.findings.length / 2;
  return { registry, ok, act: r.act || !!fresh.length || ends.say.some((s) => !s.includes("not read")) || !ok, title: ok ? r.title : `The daily look failed, ${day}: ${read} of ${seen.findings.length} pages read`, body: `${r.body}\n${notes.join("\n")}`,
    memory: { pages: { ...seen.state, told: m.pages.told }, endings: ends.endings, rows: ends.rows, leads: { ...m.leads, ...Object.fromEntries(found.map((l) => [l.id, m.leads?.[l.id] ?? day])) }, registry, upstream } };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const [home, models] = process.argv.slice(2); if (!home) { console.error("Say where to remember things: node tools/keep.ts <folder> [models.dev copy]"); process.exit(2); }
  mkdirSync(home, { recursive: true }); const file = join(home, "memory.json"), day = new Date().toISOString().slice(0, 10), m: Memory = existsSync(file) ? json(file) : { pages: { pages: {} } };
  let upstream; if (models) try { const to = join(home, "upstream.json"); execFileSync(process.execPath, [fileURLToPath(new URL("import-models.mjs", import.meta.url)), models, day, to]); upstream = json(to); } catch (e) { console.error(`models.dev wasn't read: ${(e as Error).message.split("\n")[0]}`); }
  const t = await turn(m, day, { ...(models ? { models } : {}), ...(upstream ? { upstream } : {}) });
  writeFileSync(join(home, "report.md"), `${t.title}\n${t.body}\n`); console.log(`${t.title}\n\n${t.body}`);
  // A day with no way out to the internet teaches nothing: nothing is remembered and nothing goes out.
  if (!t.ok) process.exit(1);
  writeFileSync(join(home, "registry.json"), `${JSON.stringify(t.registry)}\n`); writeFileSync(file, `${JSON.stringify(t.memory)}\n`);
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `act=${t.act}\n`, { flag: "a" });
}
