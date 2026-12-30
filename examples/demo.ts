// A small, separate program using Routes. No network, no key, no AI. The owner's plans and the change below are SIMULATED.
import { readFileSync } from "node:fs";
import { affected, Routes, type Registry } from "../src/index.ts";
const reg = JSON.parse(readFileSync(new URL("../v2/registry.json", import.meta.url), "utf8")) as Registry;
const r = new Routes(reg, new Date("2026-12-30T12:00:00Z")), say = (s = "") => console.log(s);

say("1. Who can give me GLM 5.4?");
const to = r.to("glm-5.4"); for (const a of to.routes) say(`   ${a.name}`); say(`   (${to.coverage.say})`);

say("\n2. My own program, running at night, for my business, never spending beyond the plan");
const need = { model: "glm-5.4", application: "custom", unattended: true, business: true, noExtraSpend: true, have: ["plan:vercel-pro"] };
for (const a of r.evaluate(need)) if (a.no.every((x) => x.about !== "model")) {
  say(`   ${{ fits: "FITS  ", unsure: "UNSURE", does_not_fit: "NO    " }[a.verdict]} ${a.name}`);
  for (const x of [...a.no, ...a.unsure].slice(0, 3)) say(`            ${x.about}: ${x.say}`);
  if (a.verdict === "fits") for (const m of a.must_do) say(`            set "${m.setting}" to ${m.value}`);
}
say("\n3. Is Go Plus four times Go?");
const c = r.compare("opencode-go", "opencode-go-plus")!; say(`   Price: ${c.price_times} times.`);
for (const m of c.models.filter((x) => /glm|kimi/.test(x.model))) say(`   ${m.model}: $${m.a!.amount} to $${m.b!.amount} (${m.times} times)`);

say("\n4. SIMULATED: Vercel stops allowing unattended use. Which of my jobs does that touch?");
const next = structuredClone(reg); for (const x of next.plans.find((p) => p.id === "vercel-token-pass")!.routes) x.rules = { ...x.rules, unattended: { is: "no", text: "SIMULATED", source: "https://example.test/", read: "2026-12-30" } };
for (const h of affected(reg, next, [{ id: "nightly review", route: "vercel-token-pass/restricted-key", need }, { id: "coding by hand", route: "opencode-go/opencode", need: { application: "opencode" } }], new Date("2026-12-30T12:00:00Z"))) say(`   "${h.flow}": ${h.before} -> ${h.after}. Others that fit: ${h.others_that_fit.join(", ") || "none"}`);

say("\n5. The same question in March, if nobody has read the pages again");
const late = new Routes(reg, new Date("2027-03-01T12:00:00Z")).evaluate(need).find((a) => a.route === "vercel-token-pass/restricted-key")!;
say(`   ${late.verdict}: ${late.unsure.map((x) => `${x.about}, ${x.say}`).join(" ")}`);
