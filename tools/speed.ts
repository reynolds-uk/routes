// How long Routes takes, measured and kept with every sample, so that anybody can check the figures or take them again.
// Use: node tools/speed.ts           measures and prints (build it first: npx tsc -p .)
//      node tools/speed.ts --keep    also writes data/speed.json
//      node tools/speed.ts --check   works the kept figures out again from their samples
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { Routes } from "../src/index.ts";
import { runTool } from "../src/tools.ts";

export interface Row { what: string; unit: "ms" | "KB"; middle: number; samples: number[] }
export interface Speed { day: string; machine: string; node: string; runs: number; rows: Row[] }
const root = fileURLToPath(new URL("..", import.meta.url)), FILE = join(root, "data/speed.json"), RUNS = 11, round = (n: number) => Math.round(n * 100) / 100;
export const middle = (l: number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]!;
/** What is wrong with the kept figures: nothing, if each is the middle of its own samples. */
export const wrongIn = (s: Speed) => s.rows.flatMap((r) => r.samples.length !== (r.unit === "KB" ? 1 : s.runs) ? [`${r.what}: ${r.samples.length} samples`] : middle(r.samples) !== r.middle ? [`${r.what}: ${r.middle} isn't the middle of its samples`] : []);

function measure(): Speed {
  const home = mkdtempSync(join(tmpdir(), "routes-speed-")), env = { ...process.env, ROUTES_HOME: home, ROUTES_ADDRESS: "off", ROUTES_LOOK: "off" }, dist = join(root, "dist"), reg = JSON.parse(readFileSync(join(root, "v2/registry.json"), "utf8")), r = new Routes(reg), rows: Row[] = [];
  if (!existsSync(join(dist, "cli.js"))) throw new Error("Build it first: npx tsc -p .");
  const add = (what: string, f: () => void) => { f(); const samples = Array.from({ length: RUNS }, () => { const t = performance.now(); f(); return round(performance.now() - t); }); rows.push({ what, unit: "ms", middle: middle(samples), samples }); };
  const run = (file: string, args: string[], input?: string) => { const x = spawnSync(process.execPath, [join(dist, file), ...args], { env, cwd: home, encoding: "utf8", ...(input === undefined ? {} : { input }) }); if (x.status !== 0) throw new Error(`${file} ${args.join(" ")}: ${x.stderr}`); return x.stdout; };
  // As on a machine that has used it before: with the facts and prices that it fetched, kept in its folder.
  const kept_ = `import { Cache } from ${JSON.stringify(join(dist, "cache.js"))}; import { copyFileSync, readFileSync } from "node:fs"; const read = (f) => JSON.parse(readFileSync(${JSON.stringify(root)} + f, "utf8")); await new Cache({ file: ${JSON.stringify(join(home, "registry.json"))}, schema: read("schema/registry.schema.json") }).put(read("v2/registry.json")); copyFileSync(${JSON.stringify(join(root, "v2/credits.json"))}, ${JSON.stringify(join(home, "credits.json"))});`; if (spawnSync(process.execPath, ["--input-type=module", "-e", kept_]).status !== 0) throw new Error("The facts couldn't be put there");
  run("cli.js", ["mine", "add", "ChatGPT Plus, Claude Max, OpenCode Go Plus"]);
  add("Node.js starting, with nothing to do", () => { spawnSync(process.execPath, ["-e", ""]); });
  add("One step of an AI that Routes listens to", () => { run("heard.js", ["claude-code"], JSON.stringify({ hook_event_name: "PostToolUse", session_id: "s", cwd: home })); });
  add("routes glm-5.4 overnight, from Enter to the answer", () => { run("cli.js", ["glm-5.4", "overnight", "--plain"]); });
  add("routes mine, from Enter to the answer", () => { run("cli.js", ["mine", "--plain"]); });
  add("My AI, inside a program already running", () => { runTool(r, "my_ai", { owned_tiers: ["openai-chatgpt-plus", "anthropic-claude-max", "opencode-go-plus"] }); });
  add("One job checked, inside a program already running", () => { runTool(r, "check_use", { model: "glm-5.4", application: "opencode", unattended: false, business: false, no_extra_spend: true }); });
  const site = join(root, "site-out"), size = (what: string, l: string[]) => { const n = round(l.reduce((s, f) => { const b = readFileSync(join(site, f)); return s + (f.endsWith(".woff") ? b.length : gzipSync(b).length); }, 0) / 1024); rows.push({ what, unit: "KB", middle: n, samples: [n] }); };
  if (existsSync(join(site, "index.html"))) { const all = ["style.css", "theme.js", "app.js", "view.js", "engine/labels.js", "engine/colours.js", "fonts/Heros-bold.woff", "fonts/Heros-regular.woff"]; size("The first page, everything it loads", ["index.html", ...all]); size("My AI in the browser, with the engine and every fact", ["my-ai/index.html", ...all, ...["index", "tools", "alternatives", "credits", "myai", "short"].map((n) => `engine/${n}.js`), "v2/registry.json", "v2/credits.json"]); }
  return { day: new Date().toISOString().slice(0, 10), machine: `${process.platform}, ${cpus()[0]?.model ?? "unknown processor"}, ${cpus().length} cores`, node: process.version, runs: RUNS, rows };
}
export const kept = (): Speed => JSON.parse(readFileSync(FILE, "utf8"));
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) { const s = kept(), bad = wrongIn(s); console.log(bad.length ? bad.join("\n") : `All ${s.rows.length} figures are the middle of their own samples, taken on ${s.day}.`); process.exitCode = bad.length ? 1 : 0; }
  else { const s = measure(); for (const r of s.rows) console.log(`${String(r.middle).padStart(9)} ${r.unit}  ${r.what}`); if (process.argv.includes("--keep")) writeFileSync(FILE, `${JSON.stringify(s, null, 1).replace(/\[\n\s+([\d.,\s]+?)\n\s+\]/g, (_, l: string) => `[${l.replace(/\s+/g, " ")}]`)}\n`); }
}
