// Imported first by every test of the program: it then begins from the kept facts beside this file, not from today's.
// A program that a test starts goes by the real clock, so every day in the kept facts is moved on with it. They were kept on the 30th of December 2026, and to the program it is always that day. Without this, each fact would pass its day and the tests with it.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const DAY = 864e5, KEPT = Date.parse("2026-12-30"), on = (Math.floor(Date.now() / DAY) * DAY - KEPT), dir = mkdtempSync(join(tmpdir(), "routes-held-")), file = join(dir, "registry.json");
/** The kept facts, as if they had been read today. */
export const held = readFileSync(new URL("./v2/registry.json", import.meta.url), "utf8").replace(/"(\d{4}-\d\d-\d\d)(?=[T"])/g, (_, d: string) => `"${new Date(Date.parse(d) + on).toISOString().slice(0, 10)}`);
writeFileSync(file, held); process.env.ROUTES_SEED = file; process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
// When what we hold grows, copy data/ and v2/ here again, and put its day in KEPT.
