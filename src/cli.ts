#!/usr/bin/env node
// routes mcp            the MCP door, over this program's input and output
// routes <question> ... the same questions, from a command line: routes find_routes model=glm-5.4
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { session } from "./mcp.ts";
import { open } from "./open.ts";
import { runTool, TOOLS } from "./tools.ts";

const version: string = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const [word = "help", ...rest] = process.argv.slice(2), show = (v: unknown) => console.log(JSON.stringify(v, null, 2));

if (word === "mcp") {
  const live = await open();
  void live.settle();
  const talk = session(live, version, (m) => void process.stdout.write(`${JSON.stringify(m)}\n`)), lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.trim()) continue;
    let message: unknown;
    try { message = JSON.parse(line); } catch { process.stdout.write('{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Not JSON"}}\n'); continue; }
    void talk.receive(message);
  }
  await talk.close();
} else if (word === "refresh") {
  const { registry, ...r } = await (await open()).refresh(true); show({ ...r, built: registry?.built });
  if (r.state === "refused") process.exitCode = 1;
} else if (word === "rollback") {
  const ok = await (await open()).rollback(); show({ rolled_back: ok }); if (!ok) process.exitCode = 1;
} else if (["help", "--help", "-h", "--version"].includes(word)) {
  console.log(word === "--version" ? version : `routes ${version}\n\n  routes mcp        connect an AI program to Routes\n  routes refresh    fetch the newest registry now\n  routes rollback   go back to the registry before this one\n\n${TOOLS.map((t) => `  routes ${t.name} ${Object.keys(t.inputSchema.properties).map((k) => t.inputSchema.required?.includes(k) ? `${k}=...` : `[${k}=...]`).join(" ")}\n      ${t.title}`).join("\n")}\n\nLists are written with commas: owned_tiers=opencode-go,ollama-pro`);
} else {
  const name = word.replaceAll("-", "_"), t = TOOLS.find((x) => x.name === name), args: Record<string, unknown> = {};
  for (const x of rest) {
    const [k = "", ...v] = x.replace(/^--/, "").split("="), key = k.replaceAll("-", "_"), value = v.join("="), p = t?.inputSchema.properties[key];
    args[key] = p?.type === "boolean" ? value === "" || value === "true" || value === "yes" : p?.type === "number" ? Number(value) : p?.type === "array" ? value.split(",").filter(Boolean) : value;
  }
  const live = await open(); await live.settle();
  const r = runTool(live.routes, name, args); show(r.result);
  if (r.error || r.result.found === false) process.exitCode = 1;
}
