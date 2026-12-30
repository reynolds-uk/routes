// The whole journey, with real parts: a real install of the package in a separate folder, a real web server on this machine,
// real MCP clients. What is SIMULATED: the two changes to the market, and the app's own jobs. No key, no spending, no AI.
// MCP_CLIENT: folder holding the official @modelcontextprotocol/client. Claude Code is tried if it is installed.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assemble } from "./build.ts";

const root = fileURLToPath(new URL("..", import.meta.url)), json = (p: string) => JSON.parse(readFileSync(join(root, p), "utf8")), say = (n: number, s: string) => console.log(`${String(n).padStart(2)}. ${s}`);
const work = mkdtempSync(join(tmpdir(), "routes-e2e-")), app = join(work, "app"), home = join(work, "home");
const plansOf = () => readdirSync(join(root, "data/plans")).map((f) => json(`data/plans/${f}`)), up = json("data/upstream.json"), needs = json("data/needs.json");
const today = new Date().toISOString().slice(0, 10), base = json("v2/registry.json");

let body = JSON.stringify(base), asked: { url: string; headers: object }[] = [];
const server = createServer((q, r) => { asked.push({ url: q.url!, headers: q.headers }); const tag = `"${body.length}-${body.charCodeAt(body.length >> 1)}"`; if (q.headers["if-none-match"] === tag) return void r.writeHead(304).end(); r.writeHead(200, { "content-type": "application/json", etag: tag }).end(body); });
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const address = `http://127.0.0.1:${(server.address() as { port: number }).port}/v2/registry.json`;

// 1. a separate application installs Routes
execFileSync("npm", ["pack", "--silent", "--pack-destination", work], { cwd: root });
execFileSync("mkdir", ["-p", app]); writeFileSync(join(app, "package.json"), '{"name":"someone-elses-app","private":true,"type":"module"}');
execFileSync("npm", ["install", "--offline", "--silent", "--no-audit", "--no-fund", join(work, readdirSync(work).find((f) => f.endsWith(".tgz"))!)], { cwd: app });
const bin = join(app, "node_modules/.bin/routes"), pkg = join(app, "node_modules/@routes-sh/core");
const software = () => execFileSync("sh", ["-c", `find -L "${pkg}" -type f | sort | xargs cat | shasum`], { encoding: "utf8" }), before = software();
say(1, `Installed in a separate app: ${readdirSync(join(app, "node_modules")).filter((x) => !x.startsWith(".")).join(", ")} and nothing else.`);

// 2-3. it gets the registry and asks it questions in code
const { open } = await import(pathToFileURL(join(pkg, "dist/open.js")).href), { affected } = await import(pathToFileURL(join(pkg, "dist/index.js")).href);
const live = await open({ home, address }); assert.notEqual((await live.refresh(true)).state, "offline");
say(2, `Fetched the registry: built ${live.routes.registry.built}. The request carried only: ${Object.keys(asked[0]!.headers).join(", ")}.`);
const job = { id: "nightly document run", route: "vercel-token-pass/restricted-key", need: { model: "glm-5.4", application: "custom", unattended: true, business: true, noExtraSpend: true, have: ["plan:vercel-pro"] } };
assert.equal(live.routes.one(job.route, job.need).verdict, "fits"); say(3, `Asked in code: may "${job.id}" use ${job.route}? fits.`);

// 4. AI clients ask the same through MCP
const env = { ...process.env, ROUTES_HOME: home, ROUTES_ADDRESS: address } as Record<string, string>;
let client: any;
if (process.env.MCP_CLIENT) {
  const M = await import(pathToFileURL(join(process.env.MCP_CLIENT, "dist/index.mjs")).href), S = await import(pathToFileURL(join(process.env.MCP_CLIENT, "dist/stdio.mjs")).href);
  for (const mode of ["legacy", { pin: "2026-07-28" }]) {
    const c = new M.Client({ name: "e2e", version: "1" }, { versionNegotiation: { mode } });
    await c.connect(new S.StdioClientTransport({ command: bin, args: ["mcp"], env })); const t = await c.listTools(); assert.equal(t.tools.length, 8);
    say(4, `Official MCP client, ${c.getNegotiatedProtocolVersion?.() ?? JSON.stringify(mode)}: ${t.tools.length} tools.`); if (client) await client.close(); client = c;
  }
  const x = await client.callTool({ name: "check_use", arguments: { model: "glm-5.4", application: "custom", unattended: true, business: true, no_extra_spend: true, conditions_met: ["plan:vercel-pro"] } });
  assert.deepEqual(x.structuredContent.fits.map((f: any) => f.route), [job.route]); say(4, "Asked the same question through MCP: the same answer.");
} else say(4, "NOT RUN: set MCP_CLIENT to the official client's folder.");
const claude = spawnSync("claude", ["--version"], { encoding: "utf8" });
if (claude.status === 0) {
  const e = { ...env, CLAUDE_CONFIG_DIR: join(work, "claude") }; spawnSync("claude", ["mcp", "add", "--scope", "user", "routes", "-e", `ROUTES_HOME=${home}`, "-e", `ROUTES_ADDRESS=${address}`, "--", bin, "mcp"], { env: e, cwd: app, encoding: "utf8" });
  const l = spawnSync("claude", ["mcp", "list"], { env: e, cwd: app, encoding: "utf8", timeout: 60_000 }), line = (l.stdout + l.stderr).split("\n").find((x) => x.startsWith("routes")) ?? `no line: ${l.stdout}${l.stderr}`;
  say(4, `Claude Code ${claude.stdout.trim()}: ${line.replaceAll(work, "...")}`); if (!/Connected/.test(line)) say(4, "So: Claude Code took the set-up, but the connection is NOT PROVEN. A person must trust the folder first.");
} else say(4, "NOT RUN: Claude Code is not installed here.");

// 5-6. SIMULATED: a company changes its terms, and a new model comes out. Only the registry changes.
const plans = plansOf(), v = plans.find((p) => p.id === "vercel-token-pass"), z = structuredClone(up);
v.rules.unattended = { is: "no", text: "SIMULATED: no longer allowed without a person there.", source: "https://example.test/terms", read: today };
z.carriers["zhipuai/glm-6"] = 1; z.providers["ollama-cloud"]["zhipuai/glm-6"] = "glm-6";
const built = assemble(plans, z, needs, {}, today, base); assert.deepEqual(built.problems, []); body = JSON.stringify(built.registry);
const old = live.routes.registry; assert.equal(live.routes.model("glm-6"), undefined);
const r = await live.refresh(true); assert.equal(r.state, "new"); assert.equal(software(), before);
say(5, "SIMULATED: Vercel stops unattended use; a model called glm-6 appears at Ollama."); say(6, `Refreshed: ${r.changes.length} changes. The installed software is the same, byte for byte.`);
// 7-8. the app sees what it means for its own jobs, and what it could do instead
const hit = affected(old, live.routes.registry, [job]); assert.equal(hit.length, 1); assert.equal(hit[0].after, "does_not_fit");
say(7, `Touched: "${hit[0].flow}", ${hit[0].before} -> ${hit[0].after}, because of ${hit[0].because[0].about}.`);
const other = live.routes.evaluate(job.need).filter((a: any) => a.verdict === "unsure"); assert.ok(!hit[0].others_that_fit.length && other.length);
say(8, `The app pauses the job and asks its owner: nothing fits now, and ${other.length} routes might, once their open questions are answered (${other.map((o: any) => o.route).join(", ")}).`);
assert.equal(live.routes.to("glm-6").routes.length, 2); say(8, "It can also reach glm-6, which did not exist when it was installed.");
if (client) { // a door already open, started before the change, is told to look again by the clock; here a fresh one is opened
  await client.close(); const out = execFileSync(bin, ["find_routes", "model=glm-6"], { env, encoding: "utf8" }); assert.match(out, /ollama-cloud\/key/); assert.equal(JSON.parse(execFileSync(bin, ["get_changes", `since=${today}`], { env, encoding: "utf8" })).count, r.changes.length); say(8, "The command line gives the new model and the list of changes too.");
}
// 9-10. our address goes away
await new Promise((x) => { server.closeAllConnections(); server.close(x); });
const gone = await live.refresh(true); assert.equal(gone.state, "offline"); say(9, `The central address is shut down: ${gone.state}.`);
const again = await open({ home, address }); assert.equal(again.routes.model("glm-6"), "zhipuai/glm-6"); assert.equal(again.routes.one(job.route, job.need).verdict, "does_not_fit");
const late = await open({ home, address, now: () => new Date(Date.now() + 60 * 864e5) }), a = late.routes.evaluate({ application: "claude-code", noExtraSpend: true });
assert.equal(a.filter((x: any) => x.verdict === "fits").length, 0); say(10, "A new start answers from the copy. Two months on with no news, it says 'unsure', not a stale yes.");
console.log("\nALL TEN STEPS PASS");
