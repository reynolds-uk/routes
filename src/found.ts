// Which plans the AI programs on this machine are signed in to, so that nobody has to be asked. Each program is asked with its own
// status command. Only the name of the plan is taken from what it says: no key, address or name of a person is read or kept.
import { aside } from "./aside.ts";
import { spawn } from "./later.ts";
import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import type { Routes } from "./index.ts";
import { has, openCodeIs } from "./plugs.ts";
import { openCodeSays, says, SAYS_LEFT } from "./programs.ts";
import { background } from "./writer.ts";

/** `tier` as it goes into owned_tiers: a tier's id, or "plan:<id>" where the program doesn't say which size. */
export interface Found { tier: string; by: string }
const bare = (s: string) => s.replace(/\x1b\[[\d;]*m/g, "");
/** OpenCode names each sign-in. Only a name that can mean nothing but a subscription counts: a plain API key says nothing about a plan. */
const OPENCODE: [RegExp, string][] = [[/\bopencode go\b/i, "opencode-go"], [/\bgithub copilot\b/i, "github-copilot"], [/\bz\.?ai coding plan\b/i, "zai-glm-coding-plan"], [/\bkimi for coding\b/i, "kimi-code"], [/\bopenai\b.*\boauth\b/i, "openai-chatgpt"]];
/** The size, in the program's own words. Claude Code says "max" for Max and for Ultra alike, and tells them apart in `planTier`. Codex says its size when it is asked what is left. */
const SIZE: Record<string, string> = { max_5x: "anthropic-claude-max", max_20x: "anthropic-claude-ultra" }, CODEX: Record<string, string> = { go: "openai-chatgpt-go", plus: "openai-chatgpt-plus", pro: "openai-chatgpt-pro", prolite: "openai-chatgpt-pro", promax: "openai-chatgpt-pro" };
/** What was found, with the size put in where the program has said it since. */
export const sized = (found: Found[], size?: string): Found[] => found.map((f) => f.tier === "plan:openai-chatgpt" && CODEX[size?.replace("_", "") ?? ""] ? { ...f, tier: CODEX[size!.replace("_", "")]! } : f);
/** What each program's answer means. Nothing recognised is nothing found, never a guess. */
export const SAYS: { cmd: string[]; by: string; read: (said: string, r: Routes) => string[] }[] = [
  { cmd: ["claude", "auth", "status", "--json"], by: "Claude Code", read: (s, r) => { let o: any; try { o = JSON.parse(s); } catch { return []; } if (!o?.loggedIn || typeof o.subscriptionType !== "string") return []; const p = r.registry.plans.find((x) => x.id === "anthropic-claude"), t = p?.tiers.find((x) => x.id === SIZE[String(o.planTier)] || (o.subscriptionType !== "max" && x.name.toLowerCase() === String(o.subscriptionType).toLowerCase())); return t ? [t.id] : /^(?:pro|max|ultra)/i.test(o.subscriptionType) ? ["plan:anthropic-claude"] : []; } },
  { cmd: ["codex", "login", "status"], by: "Codex", read: (s) => /using chatgpt/i.test(s) ? ["plan:openai-chatgpt"] : [] },
  { cmd: ["opencode", "auth", "list"], by: "OpenCode", read: (s) => OPENCODE.filter(([re]) => s.split("\n").some((l) => re.test(l))).map(([, id]) => `plan:${id}`) },
];
const run = (cmd: string[], path: string, ms: number) => new Promise<string>((done) => {
  const p = spawn(cmd[0]!, cmd.slice(1), { cwd: aside(), env: { ...process.env, PATH: path, NO_COLOR: "1" }, stdio: ["ignore", "pipe", "pipe"] }); let out = "";
  const t = setTimeout(() => { p.kill(); done(""); }, ms); p.on("error", () => { clearTimeout(t); done(""); }); p.on("close", (c) => { clearTimeout(t); done(c === 0 ? bare(out).slice(0, 20_000) : ""); }); for (const s of [p.stdout, p.stderr]) s.on("data", (d) => { out += d; });
});
/** Asks every program that is here, all at once. ROUTES_LOOK=off: asks none. */
export async function look(r: Routes, path = process.env.PATH ?? "", ms = 5000): Promise<Found[]> {
  if (process.env.ROUTES_LOOK === "off") return [];
  // OpenCode 2 would start its server in the background to answer, and leave it running. Where it isn't running already, it answers from one of its own that ends with the question.
  const alone = has("opencode", path) && openCodeIs(path) >= 2 && !background(["opencode"]).length;
  const here = SAYS.filter((s) => path.split(delimiter).some((d) => d && existsSync(join(d, s.cmd[0]!)))), all = await Promise.all(here.map(async (s) => {
    const said = await run(alone && s.by === "OpenCode" ? [s.cmd[0]!, s.cmd[1]!, "--standalone", ...s.cmd.slice(2)] : s.cmd, path, ms), tiers = s.read(said, r);
    // A sign-in to OpenCode's Console may have Go with it. Only its own report of what is left says so.
    if (s.by === "OpenCode" && !tiers.includes("plan:opencode-go") && /^\s*opencode\b.*\bstored\b/im.test(said) && (await openCodeSays(path)).meters.length) tiers.push("plan:opencode-go");
    return tiers.map((tier) => ({ tier, by: s.by })); }));
  // These three have no command that names a plan. Their own answer on what is left does, and is asked for once.
  const more = await Promise.all(Object.entries(SAYS_LEFT).filter(([, x]) => has(x.command, path)).map(async ([id, x]) => ((await says(id, path)).plans ?? []).map((tier) => ({ tier, by: x.by }))));
  return [...all.flat(), ...more.flat()].filter((f, i, l) => l.findIndex((x) => x.tier === f.tier && x.by === f.by) === i);
}
/** What was found, less anything the owner has already told us about the same plan. */
export function add(r: Routes, said: string[], found: Found[]): Found[] {
  const planOf = (t: string) => t.startsWith("plan:") ? t.slice(5) : r.registry.plans.find((p) => p.tiers.some((x) => x.id === t))?.id, have = new Set(said.map(planOf)); return found.filter((f) => !have.has(planOf(f.tier)));
}
