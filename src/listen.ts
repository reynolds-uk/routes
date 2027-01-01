// What the AI programs call when something happens: a turn ended because the plan ran out, or a turn is going on. `routes connect` puts it there.
// It is small and quick, because it runs often. It never stops, changes or answers for the program that called it, and it never fails loudly.
// From what it is told it keeps which program, which folder and when. Not the words: those stay where the program itself keeps them.
import { spawn, spawnSync } from "./later.ts";
import { existsSync, mkdirSync, readFileSync, readSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { changeHandover, handovers, ownFolder, recordLeft, transcript, type Left } from "./handover.ts";
import { busy } from "./history.ts";
import { fileLedger } from "./ledger.ts";
import { plug } from "./plugs.ts";
import { nameOf, rulesFor } from "./rules.ts";
import { tooWide } from "./safe.ts";
import { left, meters, paceOf, signal, type Meter, type Signal } from "./signals.ts";
import { atWork, keepTalk, seen } from "./work.ts";
import { caller, processes, type Proc } from "./writer.ts";

/** The plan each program draws on when it is signed in the ordinary way. */
const planOf = (program: string) => plug(program)?.draws_on;
const beside = (name: string) => { const me = realpathSync(fileURLToPath(import.meta.url)); return join(me, "..", `${name}.${me.endsWith(".ts") ? "ts" : "js"}`); };
/** A program opened from the desktop knows few places to look for others. These are where the AI programs and Node are usually put. */
const places = () => [process.env.PATH, join(process.execPath, ".."), ...[".local/bin", ".opencode/bin", ".bun/bin", ".npm-global/bin", ".volta/bin"].map((d) => join(homedir(), d)), "/opt/homebrew/bin", "/usr/local/bin"].filter(Boolean).join(delimiter);
/** Goes on after this has ended, so that the program that called isn't kept waiting. */
export const later = (args: string[]) => spawn(process.execPath, [beside("cli"), ...args], { detached: true, stdio: "ignore", env: { ...process.env, PATH: places(), ROUTES_HEARD: "1" } }).unref();
const HOUR = 36e5, clock = (t: string) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
/** A forecast, to the half hour, with the day if it isn't today. */
const soon = (t: number) => { const d = new Date(Math.round(t / 18e5) * 18e5); return `${d.toDateString() === new Date().toDateString() ? "" : `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()]} `}${clock(d.toISOString())}`; };
const foot = (m: Meter[], l: NonNullable<ReturnType<typeof left>>) => `${Math.round(l.left * 100)}% left of the ${l.window}${l.resets ? `, starts again ${clock(l.resets)}` : ""}${((f) => f ? `. At this pace the ${f.m.window === l.window ? "last of it goes" : `${f.m.window} ends`} at about ${soon(f.out_at)}` : "")(paceOf(m))}\n`;
/** Once for each thing: the first to ask is the only one told yes. */
const first = (key: string) => { const d = join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "handovers"); mkdirSync(d, { recursive: true, mode: 0o700 }); try { mkdirSync(join(d, `.${key.replace(/[^\w-]/g, "_").slice(-120)}`)); return true; } catch { return false; } };

/** Which process spoke. If the number it gave has gone already, that is kept too: nothing running now can match it, so it is known to have stopped. */
function who(pid: number, command: string): Proc | undefined { const all = processes(); if (!all) return undefined; return caller(pid, command, all) ?? (all.some((x) => x.pid === pid) ? undefined : { pid, started: "", command }); }
/** Copilot can be set to somebody else's model, by its owner's own key. A limit there is nothing to do with the plan. */
const ownKey = (o: { session?: string; transcript?: string }) => /"surface":"[^"]*byok|"isByok":true/.test(transcript({ program: "copilot", cwd: "", ...o } as Left));
/** A turn that ended badly. Returns the record's id, if the owner should hear of it. */
export function ended(program: string, x: Signal, o: { cwd: string; session?: string; transcript?: string; provider?: string; pid?: number }, now = Date.now()): string | undefined {
  if (!["limit", "pay", "no_model", "sign_in", "busy", "refused"].includes(x.kind)) return undefined;
  const plan = planOf(program) ?? (o.provider && /^[\w-]+$/.test(o.provider) ? o.provider : undefined);
  // Only a limit says something of the plan itself. A bill refused may be for credits, which are apart from it.
  if (plan && x.kind === "limit" && !(program === "claude-code" && process.env.ANTHROPIC_API_KEY) && !(program === "copilot" && ownKey(o))) fileLedger().change((s) => { s.out[plan] = { until: x.until ?? new Date(now + HOUR).toISOString(), why: "limit", ...(x.until ? {} : { guessed: true as const }) }; });
  if (plan && x.kind === "busy") busy(plan, now);
  const proc = o.pid ? who(o.pid, plug(program)?.command ?? program) : undefined;
  return recordLeft({ program, cwd: o.cwd, ...(proc ? { proc } : {}), ...(o.session ? { session: o.session } : {}), ...(o.transcript ? { transcript: o.transcript } : {}), why: x.kind, ...(x.until ? { until: x.until } : {}) }, now)?.id;
}
/** What a note is for: that which nobody can see from the files. */
const NOTE = "what is wanted, what was decided and why, what was tried and didn't work, what is left, and how to check it";
/** The first note is asked for once work is well under way, so that a small question never brings one. Then again when much has been done since it was last written. */
export const PACE = { first: 12, minutes: 4, again: 30, stale: 20 };
/** One more thing was done in this conversation. Says whether the note should be written now, or brought up to date. */
export function pace(cwd: string, session: string, now = Date.now()): "write" | "again" | undefined {
  const d = join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "handovers"), f = join(d, `.pace-${session.replace(/[^\w-]/g, "_").slice(-100)}`); let p = { n: 0, at: now, asked: 0 }; try { const o = JSON.parse(readFileSync(f, "utf8")); if (Number.isFinite(o?.n) && Number.isFinite(o.at) && Number.isFinite(o.asked)) p = o; } catch { mkdirSync(d, { recursive: true, mode: 0o700 }); }
  p.n++; let written = 0; try { written = statSync(join(cwd, ".routes/note.md")).mtimeMs; } catch { /* there is none */ }
  // One from another day, by another AI, isn't this one's. One that it has just written by itself isn't asked for again.
  const own = written >= p.at, out = !p.asked ? p.n >= PACE.first && now - p.at >= PACE.minutes * 6e4 && !own ? "write" as const : undefined : p.n - p.asked >= PACE.again && now - Math.max(written, p.at) >= PACE.stale * 6e4 ? "again" as const : undefined; if (out || (own && !p.asked)) p.asked = p.n; writeFileSync(f, JSON.stringify(p), { mode: 0o600 }); return out;
}
/** What the AI at work should be told now, if anything: that another went on with its work, or that little is left and it should write down where it is. */
export function context(program: string, cwd: string, session: string | undefined, now = Date.now(), working = false): { say?: string; tell?: [string, string] } {
  if (session) { const h = handovers().find((y) => y.session === session && y.state === "taken" && !y.told); if (h) { changeHandover(h.id, (y) => { y.told = true; }); return { say: `While you were stopped, ${h.to ? nameOf(h.to) : "another AI"} went on with this work in the same folder, from ${clock(h.taken_at ?? h.at)}. Before you change anything, look at what it did (.routes/note.md, the files, the history of the folder), and look up what was said with Routes' recall if you need it. Then ask the person whether you or it should go on. Don't do the same work twice.` }; } }
  const low = little(program, cwd, session, now); if (low.say || !working || !session) return low;
  const { rules } = rulesFor(cwd), p = rules.note && !tooWide(cwd) ? pace(cwd, session, now) : undefined; if (!p) return low; try { ownFolder(cwd); } catch { return low; }
  return { ...low, say: p === "write" ? `For whoever may have to carry this on, now write .routes/note.md in this folder, in under 40 lines: ${NOTE}. Only what can't be seen from the files. No keys or passwords in it. Then go on with the work at once. There is no need to speak of it to the person.` : `Much has been done since .routes/note.md was written. Bring it up to date now, in under 40 lines: ${NOTE}. Then go on with the work at once. There is no need to speak of it to the person.` };
}
function little(program: string, cwd: string, session: string | undefined, now: number): { say?: string; tell?: [string, string] } {
  const plan = planOf(program), m = plan ? fileLedger().read().left[plan] : undefined; if (!m || now - Date.parse(m.at) > 2 * HOUR) return {};
  const l = left(m.meters, now); if (!l || l.left > 0.5 || (l.resets && Date.parse(l.resets) <= now)) return {}; const { rules } = rulesFor(cwd); if (!rules.warn || (1 - l.left) * 100 < rules.warn) return {};
  const used = Math.round((1 - l.left) * 100), till = l.resets ? `, which starts again at ${clock(l.resets)}` : "", say = session && first(`warned-${session}-${l.window}-${l.resets ?? ""}`) ? (() => { try { ownFolder(cwd); } catch { return undefined; } return `${used}% of the ${l.window} of this plan is used${till}. It may run out before you finish. Now, before you go on, write .routes/note.md in this folder for whoever carries on: ${NOTE}. No keys or passwords in it. Then go on with the work, and bring the note up to date after each part. Say in one line that you did.`; })() : undefined;
  return { ...(say ? { say } : {}), ...(first(`told-${plan}-${l.window}-${l.resets ?? ""}`) ? { tell: [`${nameOf(program)}: ${used}% used`, `Of the ${l.window}${till}. In ${cwd.split(/[\\/]/).pop()} it was asked to write down where it has got to.`] as [string, string] } : {}) };
}

export async function main(program = "", ...more: string[]): Promise<void> {
  const got: Buffer[] = [], b = Buffer.alloc(65_536); try { for (let n; (n = readSync(0, b, 0, b.length, null)) > 0;) got.push(Buffer.from(b.subarray(0, n))); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "EOF") for await (const d of process.stdin) got.push(d); } // At once where it can be, because that needs less of Node.js. What came already is kept if it can't.
  const text = Buffer.concat(got).toString(); if (text.length > 20_000_000) return;
  if (program === "line") { // The line at the foot of Claude Code: what is left is kept, and the owner's own line, if they had one, is shown as before.
    let o: any = {}; try { o = JSON.parse(text); } catch { /* their line may still know what to do with it */ } const m = meters(o); if (m.length) try { fileLedger().change((s) => { s.left["anthropic-claude"] = { meters: m, at: new Date().toISOString() }; }); } catch { /* the line matters more */ }
    const old = more[0] === "--before" && more[1] ? Buffer.from(more[1], "base64url").toString() : ""; if (old) { const r = spawnSync("/bin/sh", ["-c", old], { input: text, encoding: "utf8", timeout: 10_000 }); process.stdout.write(r.stdout ?? ""); return; }
    const l = left(m); if (l) process.stdout.write(foot(m, l)); return;
  }
  if (program === "foot") { // The same for a program that isn't told what is left, and so can't pass it on: what it last said when it was asked.
    const old = more[1] === "--before" && more[2] ? Buffer.from(more[2], "base64url").toString() : ""; if (old) { const r = spawnSync("/bin/sh", ["-c", old], { input: text, encoding: "utf8", timeout: 10_000 }); process.stdout.write(r.stdout ?? ""); return; }
    const m = fileLedger().read().left[planOf(more[0] ?? "") ?? ""], l = m && Date.now() - Date.parse(m.at) < 6 * HOUR ? left(m.meters) : undefined; if (l) process.stdout.write(foot(m!.meters, l)); return;
  }
  // A job that Routes itself runs already moves on by itself. Nobody needs to hear of it twice.
  // Grok Build runs what is in Claude Code's own settings too. It isn't Claude Code, and what is left of Claude's plan is nothing to it.
  if (process.env.GROK_HOOK_EVENT && program !== "grok-build") return;
  if (process.env.ROUTES_RUN || process.env.ROUTES_LISTEN === "off") return; let e: any; try { e = JSON.parse(text); } catch { return; } if (!e || typeof e !== "object") return;
  const cwd = typeof e.cwd === "string" && existsSync(e.cwd) ? e.cwd : process.cwd(), session = typeof e.session_id === "string" ? e.session_id : undefined, pid = Number(process.env.ROUTES_PARENT ?? e.pid ?? process.ppid), about = { cwd, ...(pid > 1 ? { pid } : {}), ...(session ? { session } : {}), ...(typeof e.transcript_path === "string" ? { transcript: e.transcript_path } : {}), ...(typeof e.provider === "string" ? { provider: e.provider } : {}) }, name = e.hook_event_name;
  const bad = name === "StopFailure" ? signal({ code: e.error, message: `${e.last_assistant_message ?? ""} ${e.error_details ?? e.errorDetails ?? ""}` }) : name === "PostModelRequest" && e.status === "failed" ? signal({ message: String(e.error ?? "") }) : name === "SessionError" ? signal(e.error) : name === "ErrorOccurred" ? signal({ message: String(e.error?.message ?? "") }) : undefined;
  if (bad) { if (["codex", "copilot", "hermes"].includes(program) && bad.kind !== "limit" && bad.kind !== "pay") return; const id = ended(program, bad, about); if (id) later(["heard", id]); return; }
  if (/^PostTool/.test(name) || name === "PostModelRequest") try { seen(cwd, program); atWork(cwd, program); } catch { /* the work matters more than its record */ }
  if (name === "PostModelRequest") { const at = fileLedger().read().left["openai-chatgpt"]?.at; if (!at || Date.now() - Date.parse(at) > 5 * 6e4) later(["heard", "codex-left"]); return; }
  // The three that are asked by a command of their own: at most every ten minutes, and after this has ended, so that nobody waits for it.
  if (/^PostTool/.test(name) && (program === "copilot" || program === "grok-build")) { const at = fileLedger().read().left[planOf(program)!]?.at; if ((!at || Date.now() - Date.parse(at) > 6e5) && first(`asked-${program}-${Math.floor(Date.now() / 6e5)}`)) later(["heard", "left", program]); }
  if (e.agent_id) return; if (session) try { keepTalk({ program, cwd, session, ...(about.transcript ? { transcript: about.transcript } : {}), ...(pid > 1 ? { pid } : {}) }); } catch { /* the work matters more than its record */ }
  const c = context(program, cwd, session, Date.now(), /^PostTool/.test(name)); if (c.tell) later(["heard", "say", ...c.tell]);
  if (c.say) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: name, additionalContext: c.say } }));
}
