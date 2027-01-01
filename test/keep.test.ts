// The service that runs with nobody there, on a made-up internet and a made-up calendar.
import "./held/use.ts";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { diff, Routes, type Registry } from "../src/index.ts";
import { discover } from "../tools/discover.ts";
import { dayIn, lookEndings, parse, type Maker } from "../tools/endings.ts";
import { listed, turn, worth, type Memory } from "../tools/keep.ts";

const HELD = new URL("./held/data/", import.meta.url), load = (p: string) => JSON.parse(readFileSync(new URL(/^(v2|data)\//.test(p) ? `./held/${p}` : `../${p}`, import.meta.url), "utf8")), carriers = load("data/upstream.json").carriers, registry = load("v2/registry.json") as Registry;
const M: Maker = { maker: "anthropic", url: "https://ends.test/a.md", source: "https://ends.test/a" }, TABLE = (day: string) => `| API model name | State | Tentative retirement date |\n|:--|:--|:--|\n| claude-opus-4-5-20251101 | Deprecated | ${day} |\n| claude-opus-4-6 | Active | Not sooner than February 5, 2027 |\n| claude-opus-4-7 | Active | Not sooner than April 16, 2027 |\n| claude-sonnet-4-6 | Active | Not sooner than February 17, 2027 |\n| claude-haiku-4-5-20251001 | Active | Not sooner than October 15, 2026 |\n| claude-x | Active | To be announced |\n`;
const page = (extra = "") => `<html><body>${["Plans and prices", "$10 a month", "$20 a month", "$40 a month", "You may use it in your own software", "Limits start again each month", "A line about nothing", extra].map((l) => `<p>${l}</p>`).join("")}</body></html>`;
const web = (o: { price?: string; ends?: string; down?: boolean }) => (async (u: string | URL) => { const s = String(u); if (o.down) throw new Error("no way out"); if (s.endsWith("robots.txt")) return new Response("", { status: 404 }); if (s.startsWith("https://ends.test")) return new Response(TABLE(o.ends ?? "January 22, 2027")); return new Response(page(s.includes("synthetic.new/pricing") ? o.price : ""), { headers: { "content-type": "text/html" } }); }) as typeof fetch;

test("dates are read from the makers' own tables, however they are written", () => {
  assert.deepEqual(["Jan 14, 2027", "January 22, 2027", "Not sooner than May 7, 2027", "2026-10-19", "To be announced"].map(dayIn), ["2027-01-14", "2027-01-22", "2027-05-07", "2026-10-19", undefined]);
  const x = parse(M, TABLE("January 22, 2027"), carriers, "2027-01-01"); assert.equal(x.rows, 5); assert.deepEqual(x.endings.map((e) => [e.model, e.on, e.is])[0], ["anthropic/claude-opus-4-5", "2027-01-22", "set"]); assert.equal(x.endings[1]!.is, "not_before");
  const o = parse({ maker: "openai", url: "", source: "https://o.test" }, "<table><tr><th>Shutdown date</th><th>Affected model</th><th>Recommended replacement</th></tr><tr><td>Jan 14, 2027</td><td><code>gpt-4o</code><br><code>gpt-4o-2024-08-06</code></td><td>gpt-6-luna</td></tr></table>", carriers, "2027-01-01").endings; assert.deepEqual(o.map((e) => [e.model, e.instead]), [["openai/gpt-4o", ["openai/gpt-6-luna"]], ["openai/gpt-4o-2024-08-06", ["openai/gpt-6-luna"]]]);
});
test("an end that had passed before we first read of it isn't told as news; one still to come is", () => {
  const add = (on: string) => { const r = structuredClone(registry); r.endings!.push({ model: "zhipuai/glm-5.4", at: "maker", on, is: "set", source: "https://x.test", read: r.built }); return diff(registry, r); };
  assert.deepEqual(add("2026-07-23"), []); assert.deepEqual(add("2027-12-01").map((c) => [c.id, c.kind]), [["zhipuai/glm-5.4", "dates"]]);
});
test("a page of dates that has lost its rows, or can't be read, changes nothing", async () => {
  const held = parse(M, TABLE("January 22, 2027"), carriers, "2027-01-01").endings, look = (body: string, ok = true) => lookEndings(held, { anthropic: 5 }, carriers, "2027-01-02", (async () => new Response(body, { status: ok ? 200 : 503 })) as unknown as typeof fetch, [M]);
  for (const x of [await look("<p>Sorry</p>"), await look("", false), await look(TABLE("January 22, 2027").split("\n").slice(0, 4).join("\n"))]) { assert.deepEqual(new Set(x.endings.map((e) => e.read)), new Set(["2027-01-01"])); assert.equal(x.say.length, 1); }
  const moved = await look(TABLE("March 1, 2027")); assert.match(moved.say.join(), /was 2027-01-22, now 2027-03-01/);
});
test("a model that leaves one plan is told apart from a model its maker stops", () => {
  const at = (day: string) => new Routes(registry, new Date(`${day}T12:00:00Z`)), copilot = registry.plans.find((p) => p.id === "github-copilot")!.routes[0]!.id;
  assert.match(at("2026-12-30").one(copilot, { model: "claude-opus-4-8" })!.unsure.map((u) => u.say).join(), /stopped carrying it on 2026-11-16.*annual/); assert.equal(at("2026-12-30").endings({ model: "claude-opus-4-8" }).find((e) => e.at === "maker")!.is, "not_before");
  const own = structuredClone(registry); own.endings!.push({ model: "zhipuai/glm-5.4", at: "opencode-go", on: "2027-01-10", is: "set", source: "https://x.test", read: "2026-12-30" }); const go = (d: string) => new Routes(own, new Date(`${d}T12:00:00Z`)).one("opencode-go/opencode", { model: "glm-5.4" })!;
  assert.match(go("2027-01-10").notes.map((n) => n.say).join(), /Leaves this plan on 2027-01-10/); assert.equal(go("2027-01-11").status, "incompatible"); assert.equal(go("2027-01-10").no.length, 0);
  assert.deepEqual(diff(registry, own).map((c) => [c.id, c.kind]), [["opencode-go", "dates"]]); const { endings: _e, ...before } = registry; assert.deepEqual(diff(before as Registry, registry), [], "beginning to hold dates isn't a change in the market");
});
test("days go by with nobody there: unchanged pages hold their facts, a changed one is doubted, an end date moves by itself", async () => {
  let m: Memory = { pages: { pages: {} } }; const run = async (day: string, o: Parameters<typeof web>[0]) => { const t = await turn(m, day, { get: web(o), makers: [M], data: HELD }); if (t.ok) m = t.memory; return t; };
  await run("2026-12-31", {}); for (const d of ["2027-01-08", "2027-01-16"]) await run(d, {});
  const x = await run("2027-01-24", {}), at = (r: Registry, day: string) => new Routes(r, new Date(`${day}T12:00:00Z`)).standing("synthetic")!, price = "https://synthetic.new/pricing";
  assert.deepEqual(x.registry.looks![price], { same: "2027-01-24" }); assert.ok(!at(x.registry, "2027-01-24").old.includes("price"), "read 25 days ago, and the page is as it was"); const { looks: _l, ...blind } = x.registry; assert.ok(at(blind as Registry, "2027-01-24").old.includes("price"));
  assert.equal((await run("2027-01-25", { price: "Now $12 a month" })).registry.looks![price], undefined, "one look isn't enough"); const y = await run("2027-01-26", { price: "Now $12 a month" }); assert.deepEqual(y.registry.looks![price], { doubt: "2027-01-26" }); assert.ok(at(y.registry, "2027-01-26").old.includes("price")); assert.match(y.body, /held back until these are read[\s\S]*synthetic\.new\/pricing/); assert.deepEqual(y.registry.plans.find((p) => p.id === "synthetic")!.tiers, registry.plans.find((p) => p.id === "synthetic")!.tiers, "no price was changed");
  const z = await run("2027-01-27", { ends: "March 1, 2027" }); assert.equal(z.registry.endings!.find((e) => e.model === "anthropic/claude-opus-4-5" && e.at === "maker")!.on, "2027-03-01"); assert.ok(z.registry.changes.some((c) => c.id === "anthropic/claude-opus-4-5" && c.kind === "dates" && c.after === "2027-03-01")); assert.deepEqual(z.registry.looks![price], { doubt: "2027-01-27" }, "put back for one day settles nothing");
  const held = JSON.stringify(m), down = await run("2027-01-28", { down: true }); assert.equal(down.ok, false); assert.equal(JSON.stringify(m), held); assert.match(down.title, /failed/);
  for (const d of ["01-29", "01-30", "01-31", "02-01", "02-02"]) assert.ok((await run(`2027-${d}`, {})).registry.looks![price]!.doubt, d); assert.deepEqual((await run("2027-02-03", {})).registry.looks![price], { same: "2027-02-03" }, "as it was for a week");
  const last = await run("2027-04-20", {}); assert.ok(at(last.registry, "2027-04-20").old.includes("price"), "never past 90 days without somebody reading it");
});
test("a page that shows other words by turns is doubted once, and doesn't put out a new registry each time it turns", async () => {
  const out = async (shows: string, looksADay = 1) => { let m: Memory = { pages: { pages: {} } }, put = registry, n = 0; const said: string[] = [], price = "https://synthetic.new/pricing"; for (const [i, c] of [...shows].entries()) for (let k = 0; k < looksADay; k++) { const t = await turn(m, new Date(Date.parse("2026-12-31") + i * 864e5).toISOString().slice(0, 10), { get: web(c === "b" ? { price: "Now $12 a month" } : {}), makers: [M], data: HELD }); m = t.memory; const moved = JSON.stringify(t.registry.looks![price]?.doubt ? 1 : 0) !== JSON.stringify(put.looks?.[price]?.doubt ? 1 : 0); if (moved) { n++; assert.match(worth(put, t.registry) ?? "", /changed/); put = t.registry; } said.push(t.registry.looks![price]?.doubt ? "?" : "."); } return { n, said: said.join("") }; };
  assert.deepEqual(await out("abbaabbabaabbaab"), { n: 1, said: "..??????????????" }); assert.equal((await out("ababababab")).n, 0, "never two days running"); assert.deepEqual(await out("abb"), { n: 1, said: "..?" }, "a real change is never hidden"); assert.equal((await out("ab", 5)).n, 0, "five looks on one day are one day");
});
test("plans we don't hold are found, told once, and never added", () => {
  const d = mkdtempSync(join(tmpdir(), "routes-md-")), put = (p: string, name: string, cost: string) => { mkdirSync(join(d, "providers", p, "models"), { recursive: true }); writeFileSync(join(d, "providers", p, "provider.toml"), `name = "${name}"\ndoc = "https://${p}.test"\n`); for (const n of ["a", "b"]) writeFileSync(join(d, "providers", p, "models", `${n}.toml`), `name = "${n}"\n[cost]\ninput = ${cost}\noutput = ${cost}\n`); };
  put("new-pass", "New Pass", "1.5"); put("quiet", "Quiet", "0"); put("by-the-token", "Tokens", "2"); put("zai-coding-plan", "Z.ai", "0"); const plans = readdirSync(new URL("./held/data/plans/", import.meta.url)).map((f) => load(`data/plans/${f}`));
  assert.deepEqual(discover(d, plans, {}).map((l) => l.id), ["plan:new-pass", "plan:quiet"]); assert.deepEqual(discover(d, plans, { "plan:quiet": { is: "no", day: "2027-01-01", why: "Free models only." } }).map((l) => l.id), ["plan:new-pass"]);
});
test("a new registry goes out only for something a reader would see, or once a week", () => {
  const same = structuredClone(registry); same.built = "2027-01-02"; same.looks = { "https://x.test": { same: "2027-01-02" } }; same.carriers["zhipuai/glm-5.4"]!++; const old = { ...registry, built: "2026-12-30" };
  assert.equal(worth(old, same), undefined); assert.match(worth(old, { ...same, built: "2027-01-06" })!, /as it was/); assert.match(worth(old, { ...same, looks: { "https://x.test": { doubt: "2027-01-02" } } })!, /changed/);
  const moved = structuredClone(same); moved.endings![0]!.on = "2027-09-09"; assert.match(worth(old, moved)!, /changed/); assert.deepEqual(JSON.parse(listed(registry.endings!)), registry.endings);
});
