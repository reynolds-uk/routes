// Which AI tools another open project can add an MCP server to, by the word it takes for each. We don't keep up with where every tool keeps its settings:
// add-mcp, made by Neon (Apache 2.0), does, and writes them. This reads its own table into data/connections.json, and the Connect page makes one line from it.
// Use: node tools/connections.mjs <folder of add-mcp> <day it was fetched>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const [root, day] = process.argv.slice(2); if (!root || !/^\d{4}-\d\d-\d\d$/.test(day ?? "")) { console.error("Use: node tools/connections.mjs <add-mcp folder> <YYYY-MM-DD>"); process.exit(2); }
const table = readFileSync(join(root, "README.md"), "utf8").split("## Supported Agents")[1]?.split("**Aliases:**")[0] ?? "", tools = [...table.matchAll(/^\| ([^|]+?)\s*\| `([a-z0-9-]+)`\s*\|[^|]*\|\s*([^|]*?)\s*\|$/gm)].filter(([, name, , all]) => name !== "Agent" && all && all !== "-").map(([, name, id]) => ({ id, name }));
if (tools.length < 15) { console.error(`Only ${tools.length} tools were found, which is too few to be right. Nothing was changed.`); process.exit(1); }
writeFileSync(new URL("../data/connections.json", import.meta.url), `${JSON.stringify({ source: "https://github.com/neondatabase/add-mcp", maker: "Neon", licence: "Apache-2.0", read: day, tools }, null, 2)}\n`); console.log(`${tools.length} tools: ${tools.map((t) => t.name).join(", ")}`);
