// ROUTES.md: what its owner wants done when an AI runs out here. Plain words for people and AIs, and one small block that this program obeys.
// An AI that has run out can't read anything, so the block is read by ordinary code, and a line it doesn't know is told, never guessed at.
// Settings only count once the owner has agreed to them on this machine: a project fetched from somebody else, or an AI at work in it, can't grant itself more.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { named, plug, plugs } from "./plugs.ts";

/** Somewhere to go on: a program, a model in it, or both. A model may carry its seller: "openrouter/z-ai/glm-5.4". */
export interface Next { program?: string; model?: string }
export interface Rules {
  /** Say so and nothing more; ask, and go on with a yes; or go on without asking. */
  when: "tell" | "ask" | "go";
  next: Next[]; business: boolean;
  /** What the next AI may do when nobody is there: only read, or change files in this folder. */
  may: "read" | "change";
  /** Warn once this share of a plan is used. 0: never. */
  warn: number;
  /** Once work is well under way, ask the AI to keep a short note of decisions and dead ends beside it. */
  note: boolean;
  check?: string;
  /** Sellers of credits that may be used, and the most to spend with each in a month, in US dollars. */
  credits: Record<string, number>;
  /** Ways in to use although the company doesn't say. */
  accept: string[];
}
export const DEFAULT: Rules = { when: "ask", next: [], business: false, may: "read", warn: 80, note: true, credits: {}, accept: [] };
export interface Held { rules: Rules; /** Where they came from. Not there: nobody wrote any, and the default holds. */ file?: string; /** The settings are there, but not agreed to on this machine. They are left alone. */ unagreed?: true; faults: string[] }

/** A program by the name people know it by. */
export const nameOf = (id: string) => plug(id)?.name ?? id;
const program = (s: string) => ({ claude: "claude-code", "claude code": "claude-code", "claude-code": "claude-code", codex: "codex", chatgpt: "codex", opencode: "opencode", "open code": "opencode" })[s.trim().toLowerCase()] ?? plugs().find((p) => [p.id, p.name.toLowerCase(), p.command.toLowerCase()].includes(s.trim().toLowerCase()))?.id;
const list = (v: string) => v.split(/\s*(?:,|;|\bthen\b)\s*/i).map((x) => x.trim()).filter(Boolean);
const KNOWN = ["when it runs out", "go on with", "for", "may", "warn me at", "keep a note", "check", "credits", "use although it isn't said"];

/** Reads the block. Every line it can't read is told, with its number. */
export function parse(text: string): { rules?: Rules; faults: string[]; block: string } {
  const lines = text.replace(/\r/g, "").split("\n"), from = lines.findIndex((l) => /^\s*(```|~~~)\s*routes\s*$/i.test(l)); if (from < 0) return { faults: [], block: "" };
  const mark = /^\s*(```|~~~)/.exec(lines[from]!)![1]!, len = lines.slice(from + 1).findIndex((l) => l.trim() === mark), faults: string[] = []; if (len < 0) return { faults: ["The block of settings isn't closed."], block: "" };
  const rules: Rules = structuredClone(DEFAULT), body = lines.slice(from + 1, from + 1 + len), seen = new Set<string>();
  body.forEach((raw, i) => {
    const l = raw.replace(/\s+#.*$|^\s*#.*$/, "").trim(), bad = (s: string) => faults.push(`Line ${from + 2 + i}: ${s}`); if (!l) return;
    const m = /^([^:]+):\s*(.*)$/.exec(l); if (!m) return bad(`"${l}" needs a name, a colon and a value.`);
    const k = m[1]!.trim().toLowerCase().replace(/’/g, "'"), v = m[2]!.trim(), low = v.toLowerCase(); if (!KNOWN.includes(k)) return bad(`"${k}" isn't a setting. There are: ${KNOWN.join(", ")}.`); if (seen.has(k)) return bad(`"${k}" is there twice.`); seen.add(k); if (!v) return bad(`"${k}" says nothing.`);
    if (k === "when it runs out") { const w = /^tell(?: me)?$/.test(low) ? "tell" : /^ask(?: me)?$/.test(low) ? "ask" : /^(?:go|carry) on$/.test(low) ? "go" : undefined; if (w) rules.when = w; else bad('"when it runs out" is one of: tell me, ask me, go on.'); }
    else if (k === "go on with") for (const x of list(v)) { const [, a = "", b] = /^(.+?)(?:\s+with\s+(\S+))?$/i.exec(x)!, p = program(a); if (b && !p) bad(`"${a}" isn't a program Routes can start: ${named()}.`); else if (!p && /\s/.test(a)) bad(`"${a}" isn't a program or a model.`); else rules.next.push(p ? { program: p, ...(b ? { model: b } : {}) } : { model: a }); }
    else if (k === "for") { if (/^(?:me|myself)$/.test(low)) rules.business = false; else if (/^(?:work|business|a business)$/.test(low)) rules.business = true; else bad('"for" is one of: me, work.'); }
    else if (k === "may") { if (/^(?:only )?read$/.test(low)) rules.may = "read"; else if (/^change files$/.test(low)) rules.may = "change"; else bad('"may" is one of: read, change files.'); }
    else if (k === "warn me at") { const n = /^never$/.test(low) ? 0 : Number(/^(\d{1,2})\s*%$/.exec(low)?.[1] ?? NaN); if (Number.isNaN(n)) bad('"warn me at" is a share such as 80%, or never.'); else rules.warn = n; }
    else if (k === "keep a note") { if (/^(?:yes|on)$/.test(low)) rules.note = true; else if (/^(?:no|never|off)$/.test(low)) rules.note = false; else bad('"keep a note" is one of: yes, no.'); }
    else if (k === "check") rules.check = v;
    else if (k === "use although it isn't said") for (const x of list(v)) /^[a-z0-9-]+\/[a-z0-9-]+$/.test(x) ? rules.accept.push(x) : bad(`"${x}" isn't a way in, such as opencode-go/opencode.`);
    else if (k === "credits" && !/^(?:never|no|none)$/.test(low)) for (const x of list(v)) { const c = /^([\w.-]+)\s+up to\s+\$\s?(\d+(?:\.\d{1,2})?)\s+a month$/i.exec(x); if (!c || !(Number(c[2]) > 0)) bad(`"${x}" should read like: openrouter up to $5 a month.`); else rules.credits[c[1]!.toLowerCase()] = Number(c[2]); }
  });
  return { rules, faults, block: body.map((l) => l.trim()).filter(Boolean).join("\n") };
}

const home = () => process.env.ROUTES_HOME ?? join(homedir(), ".routes"), agreedFile = () => join(home(), "agreed.json");
/** One name for one file, however it was reached. */
const real = (f: string) => { try { return realpathSync(f); } catch { return resolve(f); } };
const mark = (block: string) => createHash("sha256").update(block).digest("hex");
const agreed = (): Record<string, string> => { try { const o = JSON.parse(readFileSync(agreedFile(), "utf8")); return o && typeof o === "object" ? o : {}; } catch { return {}; } };
/** The nearest ROUTES.md, from the folder up to the top of the project. Then the owner's own, for every project. */
export function rulesFile(cwd: string): string | undefined {
  for (let d = resolve(cwd); ; d = dirname(d)) { const f = join(d, "ROUTES.md"); if (existsSync(f)) return f; if (existsSync(join(d, ".git")) || d === dirname(d) || d === homedir()) break; }
  const own = join(home(), "ROUTES.md"); return existsSync(own) ? own : undefined;
}
export function rulesFor(cwd: string): Held {
  const file = rulesFile(cwd); if (!file) return { rules: structuredClone(DEFAULT), faults: [] };
  let text = ""; try { text = readFileSync(file, "utf8").slice(0, 200_000); } catch { return { rules: structuredClone(DEFAULT), file, faults: ["It couldn't be read."] }; }
  const p = parse(text); if (!p.rules) return { rules: structuredClone(DEFAULT), file, faults: p.faults };
  // One wrong line and none of it is obeyed: it might be the line that forbids something.
  if (p.faults.length || agreed()[real(file)] !== mark(p.block)) return { rules: structuredClone(DEFAULT), file, unagreed: true, faults: p.faults };
  return { rules: p.rules, file, faults: [] };
}
/** The owner says yes to the settings as they now stand. Any later change to them needs a new yes. */
export function agree(file: string): void {
  const p = parse(readFileSync(file, "utf8")); if (!p.rules || p.faults.length) throw new Error("There is nothing sound to agree to.");
  mkdirSync(home(), { recursive: true, mode: 0o700 }); const part = `${agreedFile()}.${process.pid}.new`; writeFileSync(part, `${JSON.stringify({ ...agreed(), [real(file)]: mark(p.block) }, null, 2)}\n`, { mode: 0o600 }); renameSync(part, agreedFile());
}

const nameNext = (n: Next) => n.program ? `${nameOf(n.program)}${n.model ? ` with ${n.model}` : ""}` : n.model!;
export const nextWords = (l: Next[]) => l.map(nameNext).join(", then ");
/** What the settings mean, in whole sentences. */
export function explain(r: Rules): string[] {
  const money = Object.entries(r.credits).map(([s, n]) => `up to $${n} a month with ${s}`), out = [r.when === "tell" ? "When an AI runs out here, you are told, and nothing else happens." : r.when === "ask" ? "When an AI runs out here, you are asked, and it goes on only with your yes." : "When an AI runs out here, the work goes on by itself, and you are told."];
  if (r.when !== "tell") out.push(r.next.length ? `It goes on with ${nextWords(r.next)}, the first that is open.` : "It goes on with another AI program you're signed in to here. With more than one open, the one that has passed your own check more often goes first; until there is enough to go by, you pick.");
  if (r.when !== "tell") out.push("Before that, the one that ran out is closed if it is still open, and the files are copied so that they can be put back.");
  out.push(money.length ? `Credits may be spent: ${money.join(", ")}.` : "Nothing is spent beyond what you already pay for.");
  if (r.when === "go") out.push(r.may === "change" ? "The next AI may change files in this folder with nobody there." : "With nobody there, the next AI may only read, so it can plan and answer but not change files.");
  if (r.check) out.push(`The work counts as done when this ends well: ${r.check}`);
  if (r.accept.length) out.push(`Used although the company doesn't say it may be: ${r.accept.join(", ")}.`);
  out.push(`This is for ${r.business ? "work" : "yourself"}.`, r.warn ? `At ${r.warn}% used, the AI is asked to write down where it has got to, and you are told.` : "Nobody is warned before the end.", r.note ? "Once work is well under way, the AI is asked to keep a short note of what was decided and what didn't work, for whoever goes on." : "The AI isn't asked to keep a note as it works.");
  return out;
}
/** The same file with other settings: every word its owner wrote around them stays. */
export function rewrite(text: string, r: Rules): string { const block = /```routes\n[\s\S]*?\n```/, next = block.exec(write(r))![0], old = /^[ \t]*(```|~~~)[ \t]*routes[ \t]*\r?\n[\s\S]*?^[ \t]*\1[ \t]*$/im; return old.test(text) ? text.replace(old, () => next) : `${text.trimEnd()}\n\n${next}\n`; }
/** A ROUTES.md to begin from. */
export function write(r: Rules): string {
  const s = [["when it runs out", { tell: "tell me", ask: "ask me", go: "go on" }[r.when]], ["go on with", r.next.map((n) => n.program ? `${{ "claude-code": "claude code" }[n.program] ?? n.program}${n.model ? ` with ${n.model}` : ""}` : n.model!).join(", ")], ["for", r.business ? "work" : "me"], ["may", r.may === "change" ? "change files" : "read"], ["warn me at", r.warn ? `${r.warn}%` : "never"], ["keep a note", r.note ? "yes" : "no"], ["credits", Object.entries(r.credits).map(([k, n]) => `${k} up to $${n} a month`).join(", ") || "never"], ["check", r.check ?? ""], ["use although it isn't said", r.accept.join(", ")]].filter(([, v]) => v);
  return `# When an AI runs out here

For whoever works in this folder, people and AIs alike.

- When you are asked to, keep a short note in \`.routes/note.md\`: what is wanted, what was decided and why, what was tried and didn't work, what is left, and how to check it. Then go on, and keep it up to date.
- If you begin and there is a \`.routes/handover.md\`, another AI was here before you. Read it, look at what is already done, and don't do it twice.
- Leave the settings below to the owner.

\`\`\`routes
${s.map(([k, v]) => `${k}: ${v}`).join("\n")}
\`\`\`

Routes reads those settings. \`routes rules\` says what they mean, and they count only once you have agreed to them: https://routes.sh/docs/when-it-runs-out/
`;
}
