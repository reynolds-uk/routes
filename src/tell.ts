// Tells the owner something: on this computer, and at one address of their choice, such as an ntfy topic on their phone.
// What it says is which AI, which folder's name and what happens next. Never the work, a question, an answer or a key.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export interface Telling { here: boolean; /** An https address. Whoever knows it can read what is sent there, so it is kept in this file only. */ away?: string }
const file = () => join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "tell.json");
export function telling(): Telling { try { const o = JSON.parse(readFileSync(file(), "utf8")); return { here: o.here !== false, ...(typeof o.away === "string" && sound(o.away) ? { away: o.away } : {}) }; } catch { return { here: true }; } }
export function setTelling(t: Telling): void { if (!existsSync(dirname(file()))) mkdirSync(dirname(file()), { recursive: true, mode: 0o700 }); writeFileSync(file(), `${JSON.stringify(t, null, 2)}\n`, { mode: 0o600 }); }
export const sound = (u: string) => { try { const x = new URL(u); return x.protocol === "https:" || (x.protocol === "http:" && ["127.0.0.1", "localhost"].includes(x.hostname)); } catch { return false; } };
/** A new topic nobody could guess. ntfy.sh needs no account: whoever knows the topic can read it. */
export const newTopic = () => `https://ntfy.sh/routes-${randomBytes(12).toString("hex")}`;

const has = (cmd: string) => (process.env.PATH ?? "").split(":").some((d) => d && existsSync(join(d, cmd)));
const quietly = (cmd: string, args: string[], ms = 15_000) => new Promise<{ ok: boolean; out: string }>((done) => { let out = ""; const p = spawn(cmd, args, { stdio: ["ignore", "pipe", "ignore"] }), t = setTimeout(() => p.kill(), ms); p.stdout.on("data", (d) => { out += d; }); p.on("error", () => { clearTimeout(t); done({ ok: false, out: "" }); }); p.on("close", (c) => { clearTimeout(t); done({ ok: c === 0, out: out.trim() }); }); });
/** The words go in as arguments, never as part of the script, so nothing in them can be run. */
const osa = (script: string[], args: string[], ms?: number) => quietly("osascript", [...["on run argv", ...script, "end run"].flatMap((l) => ["-e", l]), ...args], ms);
export async function tellHere(title: string, text: string): Promise<boolean> {
  if (process.env.ROUTES_TELL === "off") return false;
  if (has("osascript")) return (await osa(["display notification (item 2 of argv) with title (item 1 of argv)"], [title, text])).ok;
  return has("notify-send") ? (await quietly("notify-send", ["--app-name=Routes", title, text])).ok : false;
}
/** Asks on the screen, with one or two ways to say yes. The words of the one pressed; false: not now. With two, neither is pressed for them by the return key. undefined: there is no way to ask here, or nobody answered within the time. */
export async function askHere(title: string, text: string, yes: [string] | [string, string], minutes = 60): Promise<string | false | undefined> {
  if (process.env.ROUTES_TELL === "off") return undefined;
  if (has("osascript")) { const x = await osa([`set a to display dialog (item 2 of argv) with title (item 1 of argv) buttons {"Not now", ${yes.map((_, i) => `(item ${i + 3} of argv)`).join(", ")}} ${yes.length === 1 ? "default button 2 " : ""}giving up after ${Math.round(minutes * 60)}`, 'if gave up of a then return "none"', "return button returned of a"], [title, text, ...yes], (minutes * 60 + 30) * 1000); return !x.ok || x.out === "none" ? undefined : yes.find((y) => y === x.out) ?? false; }
  if (has("zenity") && process.env.DISPLAY) { const x = await quietly("zenity", ["--question", `--title=${title}`, `--text=${text}`, `--ok-label=${yes[0]}`, ...(yes[1] ? [`--extra-button=${yes[1]}`] : []), "--cancel-label=Not now", "--no-markup", `--timeout=${Math.round(minutes * 60)}`], (minutes * 60 + 30) * 1000); return x.ok ? yes[0] : yes[1] && x.out === yes[1] ? yes[1] : undefined; }
  return undefined;
}
/** Sends the same words to the owner's address. ntfy gets its own form; anything else gets JSON that Slack, Discord and most others read. */
export async function tellAway(address: string, title: string, text: string, o: { get?: typeof fetch } = {}): Promise<boolean> {
  if (!sound(address) || process.env.ROUTES_TELL === "off") return false; const u = new URL(address), ntfy = /(^|\.)ntfy\./.test(u.hostname) || u.hostname === "ntfy.sh";
  try { const r = await (o.get ?? fetch)(address, { method: "POST", redirect: "error", signal: AbortSignal.timeout(15_000), ...(ntfy ? { headers: { Title: title.replace(/[^\x20-\x7e]/g, "-") }, body: text } : { headers: { "content-type": "application/json" }, body: JSON.stringify({ title, text: `${title}. ${text}`, content: `${title}. ${text}`, message: text }) }) }); return r.ok; } catch { return false; }
}
export async function tell(title: string, text: string, t = telling()): Promise<{ here: boolean; away: boolean }> { const [here, away] = await Promise.all([t.here ? tellHere(title, text) : false, t.away ? tellAway(t.away, title, text) : false]); return { here, away }; }
