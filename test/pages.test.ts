import "./held/use.ts";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { REVIEW } from "../tools/build.ts";
import { cited, due, look, mayRead, plain, report, weigh, words, type PageState } from "../tools/pages.ts";
import { factAt, material, review } from "../tools/review.ts";

const load = (p: string) => JSON.parse(readFileSync(new URL(/^(v2|data)\//.test(p) ? `./held/${p}` : `../${p}`, import.meta.url), "utf8")), P = ["opencode-go", "vercel-token-pass", "synthetic"].map((n) => load(`data/plans/${n}.json`)), U = "https://example.test/";
const F = [{ plan: "x", path: "price", kind: "price" as const, material: true, read: "2026-12-30" }], page = ["Plans", "Go costs $10 a month", "Go Plus costs $40 a month", "Hello there everyone", "Something about nothing", "Lots of models to choose from"];
const see = (days: string[][], marks = ["$10", "$40"]) => { let s: PageState | undefined, f; for (const [i, l] of days.entries()) ({ finding: f, state: s } = weigh(U, l, s, F, marks, `2027-01-0${i + 1}`)); return { f: f!, s: s! }; };

test("the words of a page are read without its code, clock or counters", () => {
  assert.deepEqual(words('<html><head><title>t</title></head><script>var a="$5"</script><p>Go &amp; Plus: <b>$40</b></p><div>3 days ago</div><p>1,234</p>'), ["Go & Plus: $40"]);
  assert.ok(!words('{"data":[{"id":"glm-5.4","created":5}]}', "application/json").join().includes("created")); assert.match(plain("https://github.com/a/b/blob/dev/x/y.toml"), /^https:\/\/raw\.githubusercontent\.com\/a\/b\/dev\/x\/y\.toml$/);
});
test("four different things are kept apart", () => {
  assert.equal(see([page]).f.what, "new"); assert.equal(see([page, page]).f.what, "same");
  assert.equal(see([page, [...page, "We painted the logo green"]]).f.what, "page_changed");
  const t = see([page, [...page, "Automated use is no longer allowed"]]).f; assert.equal(t.what, "fact_may_have_changed"); assert.ok(t.material); assert.deepEqual(t.lines, ["Automated use is no longer allowed"]);
  assert.match(see([page, page.map((l) => l.replace("$40", "$400"))]).f.why.join(), /\$40/);
});
test("no answer, an empty page or an error page is never 'the same', and spoils nothing seen before", () => {
  const big = Array.from({ length: 60 }, (_, i) => `Line number ${i} of words`), a = weigh(U, big, undefined, F, [], "2027-01-01").state;
  for (const bad of ["The site answered 403.", [], big.slice(0, 8)]) { const x = weigh(U, bad, a, F, [], "2027-01-02"); assert.equal(x.finding.what, "unreadable"); assert.deepEqual(x.state.lines, a.lines); assert.equal(x.state.failures, 1); }
});
test("words that come and go by turns are told once; terms that really go are told", () => {
  const B = [...page, "Try it free for a week"]; assert.equal(see([page, B, page]).f.what, "same"); assert.equal(see([page, B, page, B]).f.what, "same");
  const less = page.filter((l) => !l.includes("Plus")); assert.match(see([page, less, less], []).f.why.join(), /gone for two looks/);
});
test("a robot asks first", () => {
  assert.equal(mayRead("User-agent: *\nDisallow: /docs", "/docs/x"), false); assert.equal(mayRead("User-agent: *\nDisallow: /docs\nAllow: /docs/go", "/docs/go"), true); assert.equal(mayRead("User-agent: other\nDisallow: /", "/a"), true); assert.equal(mayRead("User-agent: *\nDisallow:", "/a"), true); assert.equal(mayRead("User-agent: a\nUser-agent: *\nDisallow: /*.json$", "/x.json"), false);
});
test("a whole look, with pages that load perfectly, changes no fact and renews no day", async () => {
  const before = JSON.stringify(P), get = (async (u: string) => new Response(u.endsWith("robots.txt") ? "" : `<p>${page.join("</p><p>")}</p>`, { headers: { "content-type": "text/html" } })) as unknown as typeof fetch;
  const a = await look(P, { pages: {} }, "2027-01-20", get), b = await look(P, a.state, "2027-01-21", get); assert.equal(JSON.stringify(P), before); assert.ok(b.findings.every((f) => f.what === "same"));
  const d = due(P, REVIEW, "2027-01-21"); assert.ok(d.some((x) => x.kind === "price") && !d.some((x) => x.path === "data")); assert.match(report(b.findings, d, [], "2027-01-21").body, /Due to be read again/);
  assert.doesNotMatch(readFileSync(new URL("../tools/pages.ts", import.meta.url), "utf8"), /writeFileSync\((?!stateFile|reportFile|process\.env\.GITHUB_OUTPUT)/);
});
test("a company's page can't write into our report", () => { const f = weigh(U, [...page, "Free limit `</code> @somebody <img src=x>"], see([page]).s, F, [], "2027-01-02").finding; const b = report([f], [], [], "d").body; assert.doesNotMatch(b, /<img|@somebody|`<\/code/); });
test("every fact with a page is watched, and what matters most is marked", () => {
  const c = cited(P).pages.get("https://opencode.ai/docs/console/go/")!; assert.ok(c.some((x) => x.kind === "price") && c.some((x) => x.kind === "rules")); assert.deepEqual(cited(P).marks.get("https://opencode.ai/docs/console/go/"), ["$10", "$40", "$20"]);
  assert.ok(material("rules>unattended") && material("routes>opencode-go/key>connect>endpoints") && material("tiers>opencode-go>price>amount") && material("privacy>trains_on_it")); assert.ok(!material("allowance") && !material("tiers>opencode-go>by_model"));
  assert.equal(factAt(P[0], "tiers>opencode-go>price>amount")!.path, "price");
});
test("a fact is confirmed or changed only with words that are on the page, and by two people if it is material", async () => {
  const dir = pathToFileURL(`${mkdtempSync(join(tmpdir(), "desk-"))}/`); cpSync(new URL("./held/data/plans", import.meta.url), new URL("plans", dir), { recursive: true });
  const get = (async (u: string) => u.endsWith("robots.txt") ? new Response("") : new Response(`<p>${["Go costs $12 a month", ...page].join("</p><p>")}</p>`, { headers: { "content-type": "text/html" } })) as unknown as typeof fetch, d = { dir, day: "2027-01-05", get }, plan = () => JSON.parse(readFileSync(new URL("plans/opencode-go.json", dir), "utf8"));
  await assert.rejects(review(d, ["confirm", "opencode-go", "price"], { by: "a" }), /--quote/); await assert.rejects(review(d, ["confirm", "opencode-go", "price"], { by: "a", quote: "Go costs $99 a month" }), /aren't on/); assert.equal(plan().price.read, "2026-12-30");
  await review(d, ["confirm", "opencode-go", "price"], { by: "a", quote: "Go Plus costs $40 a month" }); assert.equal(plan().price.read, "2027-01-05");
  await review(d, ["propose", "opencode-go", "tiers>opencode-go>price>amount", "12"], { by: "AI", quote: "Go costs $12 a month" }); assert.equal(plan().tiers[0].price.amount, 10); assert.match(await review(d, ["list"], {}), /MATERIAL/);
  await assert.rejects(review(d, ["accept", "2027-01-05-opencode-go-1"], { by: "ai " }), /someone other/i); await review(d, ["accept", "2027-01-05-opencode-go-1"], { by: "Sam" }); assert.equal(plan().tiers[0].price.amount, 12);
  const h = readFileSync(new URL("history.jsonl", dir), "utf8").trim().split("\n").map((x) => JSON.parse(x)); assert.deepEqual(h.map((x) => x.what), ["confirmed", "proposed", "accepted"]); assert.deepEqual([h[2].before, h[2].after, h[2].proposed_by, h[2].by], [10, 12, "AI", "Sam"]);
  await assert.rejects(review(d, ["confirm", "../../x", "price"], { by: "a" }), /isn't an id/); await assert.rejects(review(d, ["propose", "opencode-go", "__proto__>x", "1"], { by: "a", quote: "x" }));
});
test("a count of stars that climbs by itself is no change, and a line about money beside it still is", () => {
  assert.deepEqual(words("<p>192.1K stars</p><p>1,204 forks</p><p>12k GitHub stars</p><p>3 contributors</p><p>Free for 192.1K requests</p><p>5 stars for $20</p>"), ["Free for 192.1K requests", "5 stars for $20"]);
});
