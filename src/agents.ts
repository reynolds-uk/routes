// Coding agents that speak the Agent Client Protocol, an open way for one program to drive another: https://agentclientprotocol.com
// Which they are, and the words that start each, are from its open registry (Apache 2.0), read by tools/agents.mjs. The list is fixed into each release:
// nothing is fetched when an agent is started, nothing is installed, and only a program that its owner already has is ever run.
import type { Plug } from "./plugs.ts";
import { dirname, join } from "node:path";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export interface Agent { id: string; name: string; command: string; args: string[]; env?: Record<string, string>; site: string }
export const SOURCE = { at: "https://github.com/agentclientprotocol/registry", licence: "Apache-2.0", read: "2026-12-31" };
export const AGENTS: Agent[] = [
  // agents
  {id: "auggie", name: "Auggie", command: "auggie", args: ["--acp"], env: {AUGMENT_DISABLE_AUTO_UPDATE: "1"}, site: "https://www.augmentcode.com/"},
  {id: "autohand", name: "Autohand Code", command: "autohand", args: ["--acp"], site: "https://github.com/autohandai/code-cli/blob/main/docs/guides/ACP.md"},
  {id: "cline", name: "Cline", command: "cline", args: ["--acp"], site: "https://cline.bot/cli"},
  {id: "codebuddy-code", name: "CodeBuddy", command: "codebuddy", args: ["--acp"], site: "https://www.codebuddy.cn/cli/"},
  {id: "devin", name: "Devin", command: "devin", args: ["acp"], site: "https://docs.devin.ai/cli"},
  {id: "dirac", name: "Dirac", command: "dirac", args: ["--acp"], site: "https://dirac.run"},
  {id: "factory-droid", name: "Factory Droid", command: "droid", args: ["exec", "--output-format", "acp-daemon"], env: {DROID_DISABLE_AUTO_UPDATE: "true",FACTORY_DROID_AUTO_UPDATE_ENABLED: "false"}, site: "https://factory.ai/product/cli"},
  {id: "gemini", name: "Gemini CLI", command: "gemini", args: ["--acp"], site: "https://geminicli.com"},
  {id: "goose", name: "Goose", command: "goose", args: ["acp"], site: "https://block.github.io/goose/"},
  {id: "bob", name: "IBM Bob", command: "bob", args: ["acp"], site: "https://bob.ibm.com"},
  {id: "junie", name: "Junie", command: "junie", args: ["--acp=true"], site: "https://junie.jetbrains.com"},
  {id: "kilo", name: "Kilo Code", command: "kilo", args: ["acp"], site: "https://kilo.ai/"},
  {id: "kimchi", name: "Kimchi", command: "kimchi", args: ["--mode", "acp"], site: "https://kimchi.dev"},
  {id: "kimi-code", name: "Kimi Code", command: "kimi", args: ["acp"], site: "https://moonshotai.github.io/kimi-code/"},
  {id: "kiro", name: "Kiro CLI", command: "kiro-cli", args: ["acp"], site: "https://kiro.dev/docs/cli/acp/"},
  {id: "mistral-vibe", name: "Mistral Vibe", command: "vibe-acp", args: [], site: "https://mistral.ai/products/vibe"},
  {id: "muse-code", name: "Muse Code", command: "muse", args: ["acp"], env: {MUSE_EXPERIMENTAL_ACP: "on"}, site: "https://dev.meta.ai/docs/muse-code"},
  {id: "qoder", name: "Qoder CLI", command: "qodercli", args: ["--acp"], site: "https://qoder.com"},
  {id: "qwen-code", name: "Qwen Code", command: "qwen", args: ["--acp"], site: "https://qwenlm.github.io/qwen-code-docs/en/users/overview"},
  {id: "stakpak", name: "Stakpak", command: "stakpak", args: ["acp"], site: "https://stakpak.dev"},
];
const cli = () => join(dirname(realpathSync(fileURLToPath(import.meta.url))), `cli.${import.meta.url.endsWith(".ts") ? "ts" : "js"}`);
/** In the same form as any other tool. Its window is one that Routes draws, so Routes hears by itself when it runs out. */
export const SPEAKING: Plug[] = AGENTS.map((a) => ({ routes_plug: "0.1", id: a.id, name: a.name, site: a.site, command: a.command, start: { open: [process.execPath, cli(), "open", a.id, "--handed", ["--model", "{model}"], "{task}"] }, stop: "close", tells: ["ran_out", "working"] }));
export const agent = (id: string) => AGENTS.find((a) => a.id === id || a.command === id);
