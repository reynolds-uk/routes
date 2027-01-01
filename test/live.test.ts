// The facts as they stand today. The other tests use a frozen copy (test/held), so that what they say of the program stays true
// whatever the market does. These and the site's run on the live facts, and are what the daily turn must pass before it puts anything out.
import { unread } from "../tools/market.ts";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { COLOURS } from "../src/colours.ts";
import { Routes, type Registry } from "../src/index.ts";
import { check } from "../src/schema.ts";
import { runTool, TOOLS } from "../src/tools.ts";
import { assemble, stillGood } from "../tools/build.ts";

const load = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8")), registry = load("v2/registry.json") as Registry;
test("the registry on disk is what the data builds, and passes the schema", () => {
  const plans = readdirSync(new URL("../data/plans/", import.meta.url)).map((f) => load(`data/plans/${f}`)), x = assemble(plans, load("data/upstream.json"), load("data/needs.json"), {}, registry.built, undefined, { endings: load("data/endings.json"), ...(registry.looks ? { looks: registry.looks } : {}) });
  assert.deepEqual(x.problems, []); assert.deepEqual({ ...x.registry, changes: registry.changes }, registry); assert.deepEqual(check(registry, load("schema/registry.schema.json")), []);
});
test("the facts say what they may be used for, wherever they go", () => {
  assert.match(registry.note, /CC BY 4\.0/); for (const f of ["LICENSE-DATA.md", "NOTICE", "README.md", "THIRD-PARTY.md", "CONTRIBUTING.md", "site/docs/registry.md", "site/docs/licence.md"]) assert.match(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), /CC BY 4\.0|Attribution 4\.0/, f);
});
test("every plan that somebody has read has its own colour, and one that came in by itself does without", () => { const ids = registry.plans.map((p) => p.id); for (const p of registry.plans) assert.ok(p.id in COLOURS || unread(p), p.id); for (const k of Object.keys(COLOURS)) assert.ok(ids.includes(k), k); });
test("every model and plan held can be asked about on the day it was built, and three months on", () => {
  for (const days of [0, 90]) { const r = new Routes(registry, new Date(Date.parse(registry.built) + days * 86400000)); for (const m of new Set(r.all().flatMap((x) => Object.keys(x.route.models)))) { const x = runTool(r, "check_use", { model: m, application: "opencode", unattended: false, business: false, no_extra_spend: true }); assert.equal(x.error, false, m); } for (const p of registry.plans) for (const t of p.tiers) assert.equal(runTool(r, "find_alternatives", { to: t.id }).error, false, t.id); }
  assert.ok(TOOLS.length > 9);
});
test("building again never forgets that a company has changed its page", () => {
  const read = new Map([["a", "2026-12-30"], ["b", "2026-12-30"], ["c", "2026-12-31"]]), got = stillGood({ a: { doubt: "2026-12-30" }, b: { same: "2026-12-30" }, c: { doubt: "2026-12-30" }, gone: { doubt: "2026-12-30" } }, read);
  assert.deepEqual(got, { a: { doubt: "2026-12-30" }, b: { same: "2026-12-30" } }); assert.deepEqual(stillGood(undefined, read), {});
});
