// Reads the open registry of agents that speak the Agent Client Protocol, and writes the ones Routes can start into src/agents.ts.
// Use: node tools/agents.mjs <folder of agentclientprotocol/registry> <day it was fetched>
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const [root, day] = process.argv.slice(2); if (!root || !/^\d{4}-\d\d-\d\d$/.test(day ?? "")) { console.error("Use: node tools/agents.mjs <registry folder> <YYYY-MM-DD>"); process.exit(2); }
/** The registry says how to fetch each agent, and not what its owner types. So the command is written here, from each program's own package.
 *  Left out: those Routes hands over with already, adapters that aren't the agent itself, one its maker has ended, and those the registry itself has set aside. */
const COMMAND = JSON.parse(readFileSync(new URL("../data/agents.json", import.meta.url), "utf8"));
const json = (f) => JSON.parse(readFileSync(join(root, f), "utf8")), aside = json("quarantine.json"), out = [], bad = [];
for (const { id, command, name } of COMMAND.agents) {
  if (!existsSync(join(root, id, "agent.json"))) { bad.push(`${id} is no longer in the registry`); continue; } if (aside[id]) { bad.push(`${id} is set aside there: ${aside[id]}`); continue; }
  const a = json(`${id}/agent.json`), d = a.distribution, how = d.npx ?? Object.values(d.binary ?? {})[0] ?? d.uvx, site = [a.website, a.repository].find((s) => /^https:\/\/[^\s"<>]+$/.test(s ?? ""));
  if (!how || !site || !(how.args ?? []).every((w) => /^[\w./=:@-]{1,60}$/.test(w)) || !Object.entries(how.env ?? {}).every(([k, v]) => /^[A-Z][A-Z0-9_]*$/.test(k) && /^[\w.-]{1,40}$/.test(v))) { bad.push(`${id} is described in a way that isn't expected`); continue; }
  out.push({ id, name: name ?? a.name, command, args: how.args ?? [], ...(how.env ? { env: how.env } : {}), site });
}
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
const f = new URL("../src/agents.ts", import.meta.url), lines = out.sort((a, b) => a.name.localeCompare(b.name)).map((a) => `  ${JSON.stringify(a).replace(/"(\w+)":/g, (_, k) => `${k}: `).replace(/,(?=[a-z]+: |")/g, ", ")},`).join("\n");
writeFileSync(f, readFileSync(f, "utf8").replace(/(  \/\/ agents\n)[\s\S]*?(?=\];\n)/, (_, h) => `${h}${lines}\n`).replace(/read: "[\d-]+"/, `read: "${day}"`)); console.log(`${out.length} agents: ${out.map((a) => a.name).join(", ")}`);
