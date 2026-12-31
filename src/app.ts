// The screens a person moves about in with the arrow keys. They show what the engine answers and work nothing out themselves.
// Nothing typed or chosen here leaves the machine. What is kept, which is the plans paid for and what has been settled, is in mine.json.
import { spawn } from "node:child_process";
import { tierName } from "./alternatives.ts";
import { connect, disconnect, found, listening, type Place, type Step } from "./connect.ts";
import { add, type Found } from "./found.ts";
import { fromSignIn } from "./myai.ts";
import type { Plan, Routes } from "./index.ts";
import { askWith, writeMine, type Mine } from "./mine.ts";
import { explain, type Next, type Rules } from "./rules.ts";
import { accountName, common } from "./credits.ts";
import { alike, APPS, card, day, HOME, jobWords, modelsNamed, planName, plansNamed, PROMISE, waysIn, WHAT, wrap, type Job, type Way } from "./say.ts";
import { myLines } from "./mylines.ts";
import { clip, mark, pad, rgb, shade, until, view, wide, wordmark, type Key, type Screen } from "./screen.ts";
import { COLOURS } from "./colours.ts";

export interface World { /** The newest facts held. Asked for each time, because they may move on while a screen is open. */ readonly routes: Routes; mine: Mine; /** Plans the programs here say they are signed in to. */ signedIn?: Found[]; version: string; newer?: string; place: Place; /** What only the command line can find out. Left out, those lines aren't shown. */ extra?: { left: (width: number) => Promise<string[]>; /** Who can take work now. */ now?: (width: number) => Promise<string[]>; /** My AI, with what this machine has seen. */ my?: (width: number) => Promise<string[]>; jobs: () => { id: string; side: string; lines: string[]; open: boolean }[]; demo: (width: number) => Promise<string[]>;
    /** What happens when an AI runs out: the rules that hold here, what waits, and the choices for writing them. */
    out?: { now: () => { file?: string; agreed: boolean; faults: string[]; words: string[]; rules: Rules; waits: { id: string; label: string; side: string }[]; tells: string; hears: string[]; done: { id: string; label: string; side: string }[] }; story: (id: string, width: number) => string[]; page: (id: string) => string[]; sellers: () => { id: string; name: string }[]; nexts: () => { label: string; next: Next }[]; outlook: (r: Rules, width: number) => string[]; unsettled: (r: Rules) => { code: string; ask: string; name: string; where?: string }[]; met: (codes: string[]) => void; save: (r: Rules, everywhere: boolean) => string; agree: () => void; test: () => Promise<string[]> } }; /** Nobody has used it on this machine yet. */ first?: boolean; /** Run once from routes.sh/try, so it offers to stay. */ trying?: boolean; save?: (m: Mine) => void; open?: (url: string) => void }
/** What was last looked at, to be left on the ordinary screen afterwards; and whether the newer program was asked for. */
export interface After { answer?: { x: any; job: Job }; update?: boolean; /** A job to do once the screens are gone. */ run?: string; /** Work to go on with, by its record. */ resume?: string; /** Try a handover on a made-up job. */ rehearse?: boolean; /** What came of the last time programs were picked to be connected: their ids, or none if it was left alone. */ connected?: { well: { id: string; name: string }[]; bad: string[] } }
export type Start = { at: "home" } | { at: "job"; job: Job } | { at: "mine" } | { at: "connect"; only?: string[] } | { at: "disconnect" } | { at: "rules" };

const GO = ["#37da97", "#08754d"], QUIET = ["#93a09e", "#5b6765"], WARN = ["#f0b35a", "#9a5b00"];
function ink(s: Screen) {
  const by = (pair: string[], plain: string) => (t: string) => { if (!s.depth) return t; const c = shade(rgb(pair[s.light ? 1 : 0]!), s.depth); return c ? `${c}${t}\x1b[39m` : `${plain}${t}\x1b[39;22m`; };
  return { go: by(GO, "\x1b[32m"), quiet: by(QUIET, "\x1b[2m"), warn: by(WARN, "\x1b[33m"), bold: (t: string) => s.depth ? `\x1b[1m${t}\x1b[22m` : t, of: (plan: string, t: string) => { const c = COLOURS[plan] ? shade(rgb(COLOURS[plan]!), s.depth) : ""; return c ? `${c}${t}\x1b[39m` : t; } };
}
/** The plan each program is most often used with. Its tiers are only listed first: nothing is ticked. */
const OWN: Record<string, string> = { claude: "anthropic-claude", opencode: "opencode-go", codex: "openai-chatgpt", gemini: "google-ai", cursor: "x-subscription", grok: "x-subscription", copilot: "github-copilot" };
type Hint = [key: string, does: string];
const MOVE: Hint = ["↑ ↓", "move"], BACK: Hint = ["esc", "back"];
const usd = (t: string) => t.replace(/USD (?=\d)/g, "$"), tail = (m: string) => m.split("/").pop()!;

/** Text broken into lines. A colour that covers the whole of it covers each line. */
function lines(t: string, width: number): string[] { const [, on = "", inside = "", off = ""] = /^((?:\x1b\[[\d;]*m)*)([\s\S]*?)((?:\x1b\[[\d;]*m)*)$/.exec(t)!; return inside.includes("\x1b") ? [t] : inside.split("\n").flatMap((l) => wrap(l, width).split("\n")).map((l) => `${on}${l}${off}`); }

/** One screen: what stays at the top, what fills the middle, and the keys along the foot. */
function page(s: Screen, rows: number, top: string[], middle: string[], hints: Hint[]): string[] {
  const c = ink(s), foot: string[] = []; let line = "";
  for (const [k, w] of hints) { const one = `${c.bold(k)} ${c.quiet(w)}`; if (line && wide(line) + wide(one) + 6 > s.cols) { foot.push(`  ${line}`); line = one; } else line = line ? `${line}   ${one}` : one; }
  foot.push(`  ${line}`); if (rows < 12) foot.length = 1; const most = Math.max(1, rows - foot.length - 4); if (top.length > most) top = top.slice(-most);
  const room = Math.max(1, rows - top.length - foot.length - 1), body = middle.slice(0, room);
  return [...top, ...body, ...Array(room - body.length).fill(""), "", ...foot].slice(-Math.max(1, rows));
}
/** The small heading on every screen after the first: a line that gets there, the name, and where you are. */
const heading = (s: Screen, where: string) => { const c = ink(s), name = `  ${c.go("━━●")} ${c.bold("routes")}`; return ["", ...(!where ? [name] : wide(where) + 17 <= s.cols ? [`${name}   ${where}`] : [name, ...lines(where, s.cols - 4).map((l) => `  ${l}`)]), ""]; };
/** One line of a list: the pointer, the words, and what goes beside them, which starts at `col` on every line. */
const line = (s: Screen, on: boolean, left: string, right: string, width: number, col = 40) => { const c = ink(s), l = clip(left, right ? col - 2 : width - 6); return `  ${on ? c.go("❯") : " "} ${on ? c.bold(l) : l}${right ? `${" ".repeat(col - wide(l))}${c.quiet(clip(right, Math.max(8, width - col - 6)))}` : ""}`; };
const beside = (items: { label: string; side?: string; head?: boolean }[], width: number) => Math.min(Math.max(20, ...items.filter((i) => !i.head && i.side).map((i) => wide(i.label) + 4)), Math.floor(width * 0.55));

export interface Item<T> { label: string; side?: string; value: T; /** A heading, which can't be chosen. */ head?: boolean }
const step = (items: Item<unknown>[], at: number, by: number) => { const n = items.length; let i = at; for (let k = 0; k < n; k++) { i = (i + by + n) % n; if (!items[i]!.head) return i; } return at; };
interface ListAsk<T> { where: string; say?: string[]; items: (typed: string) => Item<T>[]; typing?: string; none?: string; hints?: Hint[]; at?: number; under?: (item: Item<T> | undefined, width: number, room: number) => string[]; /** What a key does here first: gives an answer, or "stay" when it has been dealt with. */ on?: (k: Key, item: Item<T> | undefined) => { v: T } | "stay" | undefined; enter?: string; back?: string }
const BACK_ = Symbol("back");
/** A list moved through with the arrows. With `typing`, letters narrow it down. Gives what was chosen, or nothing for back. */
async function list<T>(s: Screen, a: ListAsk<T>): Promise<T | undefined> {
  let typed = "", items = a.items(""), at = Math.max(0, a.at ?? items.findIndex((i) => !i.head)), top = 0;
  const r = await until<{ v: T } | typeof BACK_>(s, (cols, rows) => {
    const c = ink(s), width = Math.min(cols, 120), head = [...heading(s, a.where), ...(a.say ?? []).flatMap((l) => lines(l, width - 4)).map((l) => `  ${l}`), ...(a.say?.length ? [""] : []), ...(a.typing ? [`  ${c.go("›")} ${typed ? `${c.bold(typed)}${c.go("▏")}` : `${c.go("▏")}${c.quiet(a.typing)}`}`, ""] : [])];
    const room = Math.max(3, rows - head.length - 3), under = a.under?.(items[at], width - 4, Math.max(0, room - Math.min(items.length, Math.ceil(room / 2)) - 1)) ?? [], size = Math.max(3, room - (under.length ? under.length + 1 : 0) - (items.length > room - (under.length ? under.length + 1 : 0) ? 1 : 0));
    top = view(at, items.length, size, top); if (top === 1 && items[0]?.head) top = 0;
    const col = beside(items, width), shown = items.slice(top, top + size).map((i, n) => i.head ? `  ${i.label}` : line(s, top + n === at, i.label, i.side ?? "", width, col));
    return page(s, rows, head, [...(items.length ? shown : [`  ${c.quiet(a.none ?? "Nothing by that name.")}`]), ...(items.length > size ? [`    ${c.quiet(`${items.slice(0, at + 1).filter((i) => !i.head).length} of ${items.filter((i) => !i.head).length}`)}`] : []), ...(under.length ? ["", ...under.map((l) => `  ${l}`)] : [])], [MOVE, ["enter", a.enter ?? "choose"], ...(a.hints ?? []), ...(a.typing ? [["type", "to narrow it down"] as Hint] : []), typed ? ["esc", "clear"] : ["esc", a.back ?? "back"]]);
  }, (k) => {
    const own = a.on?.(k, items[at]); if (own) return own === "stay" ? undefined : own;
    const again = (t: string) => { typed = t; items = a.items(typed); at = Math.max(0, items.findIndex((i) => !i.head)); top = 0; };
    if (k.name === "up" && items.length) at = step(items, at, -1); else if ((k.name === "down" || k.name === "tab") && items.length) at = step(items, at, 1);
    else if (k.name === "pagedown" || k.name === "pageup") { const by = k.name === "pagedown" ? 1 : -1; for (let i = 0; i < Math.max(1, s.rows - 10); i++) { const n = step(items, at, by); if (by > 0 ? n <= at : n >= at) break; at = n; } }
    else if (k.name === "home") at = Math.max(0, items.findIndex((i) => !i.head)); else if (k.name === "end") at = Math.max(0, items.length - 1);
    else if (k.name === "enter" || (k.name === "right" && !a.typing)) { const i = items[at]; if (i && !i.head) return { v: i.value }; }
    else if (k.name === "esc" || (k.name === "left" && !a.typing)) { if (typed) again(""); else return BACK_; }
    else if (a.typing && k.name === "text" && (k.text !== " " || typed)) again(typed + k.text); else if (a.typing && k.name === "back") again([...typed].slice(0, -1).join("")); else if (a.typing && k.name === "clear") again("");
    return undefined;
  });
  return r === BACK_ ? undefined : (r as { v: T }).v;
}
/** A list with a box by each line. Space ticks. Gives what is ticked, or nothing if left without saving. */
async function ticks(s: Screen, a: { where: string; say: string[]; items: (typed: string) => Item<string>[]; on: Set<string>; typing?: string; enter: string }): Promise<Set<string> | undefined> {
  const on = new Set(a.on), c = ink(s);
  const r = await list<string>(s, { where: a.where, say: a.say, ...(a.typing ? { typing: a.typing } : {}), enter: a.enter, hints: [["space", "tick"]], items: (t) => a.items(t).map((i) => i.head ? i : { ...i, get label() { return `${on.has(i.value) ? c.go("■") : c.quiet("□")} ${i.label}`; } } as Item<string>),
    on: (k, i) => { if (k.name === "enter") return { v: "" }; if (k.name !== "text" || k.text !== " ") return undefined; if (i && !i.head) { if (on.has(i.value)) on.delete(i.value); else on.add(i.value); } return "stay"; }, back: "leave as it was" });
  return r === undefined ? undefined : on;
}
/** Words to read, moved with the arrows, with a few keys that do something. */
async function read<T extends string>(s: Screen, where: string, text: (width: number) => string[], keys: [string, string, T][]): Promise<T | undefined> {
  let top = 0, most = 0;
  const r = await until<T | typeof BACK_>(s, (cols, rows) => {
    const all = text(Math.min(cols, 120)), head = heading(s, where), room = rows - head.length - 2; most = Math.max(0, all.length - room); top = Math.min(top, most);
    return page(s, rows, head, all.slice(top), [...(most ? [["↑ ↓", top < most ? "more below" : "move"] as Hint] : []), ...keys.map(([k, w]): Hint => [k, w]), BACK]);
  }, (k) => {
    if (k.name === "up") top = Math.max(0, top - 1); else if (k.name === "down") top = Math.min(most, top + 1); else if (k.name === "pagedown" || (k.name === "text" && k.text === " ")) top = Math.min(most, top + s.rows - 8); else if (k.name === "pageup") top = Math.max(0, top - s.rows + 8); else if (k.name === "home") top = 0; else if (k.name === "end") top = most;
    else if (k.name === "esc" || k.name === "left" || k.name === "back") return BACK_;
    return keys.find(([key]) => key === (k.name === "text" ? k.text!.toLowerCase() : k.name))?.[2];
  });
  return r === BACK_ ? undefined : r as T;
}

type Part = "application" | "unattended" | "business" | "no_extra_spend";
const ASK: [Part, string, [string, unknown][]][] = [
  ["application", "Which program will use it?", [["OpenCode", "opencode"], ["Claude Code", "claude-code"], ["Codex", "codex"], ["Grok Build, which was Cursor", "grok-build"], ["My own program or script", "custom"]]],
  ["unattended", "Will you be there while it runs?", [["Yes, I'll be there", false], ["No, it runs by itself", true]]],
  ["business", "Who is it for?", [["Myself", false], ["A business, or paid work", true]]],
  ["no_extra_spend", "If the plan runs out, may it go on and cost you more?", [["No, it must stop there", true], ["Yes, it may cost more", false]]],
];
const SHORT = ["model", "tool", "alone", "work", "spend", "set up"], SPEND: Record<string, string> = { no: "It can't spend beyond the plan.", yes: "It can spend beyond the plan.", unless_set: "It can spend beyond the plan until a setting is made.", unknown: "What it spends past the limit isn't known." };
const STATE: Record<Way["state"], string> = { ready: "Ready", if: "Allowed, once this is settled", stopped: "Stopped for now", maybe: "Not certain", no: "Ruled out" };

const WIDE = 108, naming = (width: number) => Math.max(16, Math.min(38, Math.floor(width * 0.32)));
/** The lines: each runs through the six questions a job must pass, and ends at the one that stops it. */
export function drawWays(s: Screen, ways: Way[], o: { width: number; at?: number; part?: number; vague?: boolean; /** Only the line and its end, for a way already named. */ alone?: boolean }): string[] {
  const c = ink(s), who = o.alone ? -1 : naming(o.width), each = o.width >= WIDE ? 6 : o.width >= 96 ? 4 : o.width >= 66 ? 3 : o.width >= 56 ? 2 : 1, run = each * 6, room = Math.max(8, o.width - who - run - 9);
  return ways.map((w, i) => {
    const on = o.at === i, name = o.alone ? "" : pad(clip(w.name, who), who), full = w.state === "ready" ? run : Math.max(1, w.stop * each + (w.state === "if" || w.state === "stopped" ? Math.ceil(each / 2) : 1)), n = Math.max(0, Math.round(full * (o.part ?? 1))), done = n >= full, end = !done ? "" : w.state === "ready" ? "●" : w.state === "maybe" ? "┄" : w.state === "if" ? "○" : "┫";
    const track = `${c.of(w.plan, "━".repeat(n))}${w.state === "ready" ? c.go(end) : c.of(w.plan, end)}`, label = !done ? "" : o.vague && w.rank < 2 ? w.price : w.label;
    return `${o.alone ? "  " : `  ${on ? c.go("❯") : " "} ${on || w.mine ? c.bold(name) : name} `}${pad(track, run + 2)}${w.state === "ready" ? c.go(clip(label, room)) : on ? clip(label, room) : c.quiet(clip(label, room))}`;
  });
}
const stations = (s: Screen, width: number, job: Job) => width < WIDE ? [] : [`    ${" ".repeat(naming(width))} ${ink(s).quiet(SHORT.map((w, i) => (i === 2 && job.unattended === false ? "there" : i === 3 && job.business === false ? "self" : w).padEnd(6)).join(""))}`];

export async function app(s: Screen, w: World, start: Start, after: After = {}): Promise<After> {
  const keep = () => { (w.save ?? writeMine)(w.mine); };
  const q = (name: string, args: Record<string, unknown>) => askWith(w.routes, name, args, w.mine).result as any, use = (job: Job, more: Record<string, unknown> = {}) => q("check_use", { ...job, conditions_met: w.mine.met, ...more });
  const tiers = () => w.routes.registry.plans.flatMap((plan) => plan.tiers.map((tier) => ({ plan, tier, name: tierName(plan, tier) }))), nameOf = (id: string) => tiers().find((t) => t.tier.id === id)?.name ?? id;
  const look = (width: number) => ({ colour: s.depth > 0, width: width - 2, depth: s.depth });
  const browse = w.open ?? ((url: string) => { if (!/^https:\/\//.test(url)) return; const [cmd, ...a] = process.platform === "darwin" ? ["open", url] : process.platform === "win32" ? ["cmd", "/c", "start", "", url] : ["xdg-open", url]; const p = spawn(cmd!, a, { stdio: "ignore", detached: true }); p.on("error", () => {}); p.unref(); });

  /** My AI: what is paid for, and what can be done with it. The first time, and on "c", the plans are picked. */
  async function my(): Promise<void> {
    if (!w.mine.tiers.length && !w.mine.accounts?.length && !w.signedIn?.length && !await pays()) return;
    for (;;) {
      const width = Math.min(s.cols, 110) - 2, x = { ...w.mine, ...(w.signedIn ? { found: w.signedIn } : {}) }, l = w.extra?.my ? await w.extra.my(width) : myLines(askWith(w.routes, "my_ai", {}, x).result as any, look(width)).split("\n");
      const k = await read(s, "My AI", () => l, [["c", "change what you pay for", "change"]]);
      if (k === "change") await pays(); else return;
    }
  }

  /** Which plans are paid for. */
  async function pays(only?: Plan, first = false): Promise<boolean> {
    const c = ink(s), all = tiers().filter((t) => !only || t.plan === only), plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "");
    const inHere = new Map((w.signedIn ?? []).map((f) => [w.routes.registry.plans.find((p) => f.tier === `plan:${p.id}` || p.tiers.some((t) => t.id === f.tier))?.id, f.by])), here = new Set(only ? [] : [...found(w.place).map((f) => OWN[f.id]), ...inHere.keys()]), order = (p: Plan) => (p.tiers.some((t) => w.mine.tiers.includes(t.id)) ? 0 : here.has(p.id) ? 1 : 2);
    const items = (typed: string): Item<string>[] => { const hit = all.filter((t) => plain(`${t.plan.company} ${t.plan.name} ${t.tier.name} ${t.name}`).includes(plain(typed))), out: Item<string>[] = []; let last: Plan | undefined; for (const t of [...hit].sort((a, b) => order(a.plan) - order(b.plan) || planName(a.plan).localeCompare(planName(b.plan)))) { if (t.plan !== last && !only) out.push({ label: `${c.of(t.plan.id, "━━")} ${c.bold(planName(last = t.plan))}${inHere.has(t.plan.id) ? c.quiet(`  you're signed in to it, in ${inHere.get(t.plan.id)}${(w.signedIn ?? []).some((f) => fromSignIn(f) && t.plan.tiers.some((x) => x.id === f.tier)) ? ". Check the size: it is from when you signed in" : ""}`) : here.has(t.plan.id) ? c.quiet("  its program is on this machine") : ""}`, value: "", head: true }); out.push({ label: t.tier.name, side: t.tier.price.amount === null ? "" : `$${t.tier.price.amount} a ${t.tier.price.per}`, value: t.tier.id }); } return out; };
    // Accounts paid by use stand after the plans. Typing finds any of them; otherwise only the common ones are shown.
    const cr = w.routes.credits, by = "by:", few = common(cr, w.routes.registry.plans.map((p) => p.routes.flatMap((x) => Object.keys(x.models)))).filter((x) => x.first), plans = items; const every = (typed: string): Item<string>[] => { const l = plans(typed); if (only || !cr) return l; const own = w.mine.accounts ?? [], t = plain(typed).replace(/api$/, ""), show = t ? Object.keys(cr.sellers).map((id) => ({ id, name: accountName(cr, id) })).filter((x) => plain(x.name).includes(t) || x.id.includes(t)).slice(0, 12) : [...own.filter((id) => !few.some((f) => f.id === id)).map((id) => ({ id, name: accountName(cr, id) })), ...few]; return show.length ? [...l, { label: `${c.bold("Paid by use")}${c.quiet("  an API or credits, charged on top of any plan. No key is asked for")}`, value: "", head: true }, ...show.map((x) => ({ label: x.name, side: "", value: `${by}${x.id}` }))] : l; };
    const r = await ticks(s, { where: first ? `Set up${c.quiet(", 1 of 2")}` : only ? planName(only) : "What you pay for", say: [c.bold(only ? `Which ${only.name} do you pay for?` : "Which AI do you pay for?"), c.quiet(only ? "Your own plans come first in every answer." : w.trying ? "Your own plans come first in every answer. They're forgotten when you leave, unless you keep Routes." : "Your own plans come first in every answer. This is kept on this machine and goes nowhere else.")], items: every, on: new Set([...w.mine.tiers, ...(only ? [] : (w.mine.accounts ?? []).map((a) => `${by}${a}`)), ...(first ? add(w.routes, w.mine.tiers, w.signedIn ?? []).map((f) => f.tier).filter((t) => !t.startsWith("plan:")) : [])]), ...(only ? {} : { typing: "Type a name, such as claude" }), enter: first ? "next" : "save" });
    if (!r) return false; w.mine.tiers = [...r].filter((x) => !x.startsWith(by)); if (!only) { const a = [...r].filter((x) => x.startsWith(by)).map((x) => x.slice(by.length)); if (a.length) w.mine.accounts = a; else delete w.mine.accounts; } keep(); return true;
  }

  /** Puts Routes into the AI programs on this machine, after showing every change. */
  async function join(only?: string[], first = false): Promise<void> {
    const c = ink(s), here = found(w.place), where = first ? `Set up${c.quiet(", 2 of 2")}` : "Let your AI ask for itself";
    if (!here.length) { await read(s, where, (width) => ["  " + c.bold("No AI program that Routes knows was found here."), "", ...lines("It looks for Claude Code, OpenCode, Codex, GitHub Copilot, Grok Build, Hermes and Gemini CLI. Anything else that speaks MCP can use it too: start `routes mcp`.", width - 4).map((l) => `  ${l}`), "", `  ${c.quiet(`${HOME}/docs/mcp/`)}`], [["enter", "carry on", "on"]]); return; }
    const picked = await ticks(s, { where, say: [c.bold("Which of your AIs may ask Routes for themselves?"), c.quiet("They then check a plan's rules before a job, and look for another way when one runs out, without you.")], items: () => here.map((h) => ({ label: h.name, side: w.mine.connected?.includes(h.id) ? ["claude", "codex", "opencode"].includes(h.id) && !listening(w.place, h.id) ? "connected, but can't say yet when it runs out" : "connected" : "found on this machine", value: h.id })), on: new Set(only?.length ? only : here.map((h) => h.id)), enter: "see what will change" });
    after.connected = { well: [], bad: [] }; if (!picked?.size) return;
    const bad = await change(where, connect(w.place, [...picked])); if (!bad) return;
    const well = [...picked].filter((id) => !bad.includes(here.find((h) => h.id === id)!.name)); w.mine.connected = [...new Set([...w.mine.connected ?? [], ...well])]; keep(); after.connected = { well: here.filter((h) => well.includes(h.id)).map((h) => ({ id: h.id, name: h.name })), bad };
    if (well.length) await read(s, where, (width) => [`  ${c.bold("Done.")}`, "", ...lines("Start your AI again, then ask it something like this:", width - 4).map((l) => `  ${l}`), "", `  ${c.go("Which of my plans can run GLM overnight, for work?")}`, "", ...lines("It asks Routes, on this machine. You needn't mention Routes: it's told when to ask.", width - 4).map((l) => `  ${c.quiet(l)}`)], [["enter", "carry on", "on"]]);
  }
  /** Shows every change, asks once, and makes them. Gives the programs where one didn't work, or nothing if it was left alone. */
  async function change(where: string, all: Step[]): Promise<string[] | undefined> {
    const c = ink(s); let at = 0, top = 0;
    const go = await until<boolean>(s, (cols, rows) => { const width = Math.min(cols, 120), head = [...heading(s, where), `  ${c.bold("This is everything that will change")}`], what: string[] = []; let last = ""; for (const x of all) { if (x.program !== last) what.push("", `  ${c.bold(last = x.program)}`); what.push(...lines(x.say, width - 6).map((l) => `    ${c.quiet(l)}`)); } const room = Math.max(1, rows - head.length - 5); top = Math.max(0, Math.min(top, what.length - room)); return page(s, rows, head, [...what.slice(top, top + room), "", ...["Go ahead", "Leave it"].map((t, i) => line(s, i === at, t, "", width))], [MOVE, ["enter", "choose"], ...(what.length > room ? [["page down", "see the rest"] as Hint] : []), BACK]); },
      (k) => { if (["up", "down", "tab"].includes(k.name)) at = 1 - at; else if (k.name === "pagedown" || (k.name === "text" && k.text === " ")) top += 8; else if (k.name === "pageup") top = Math.max(0, top - 8); else if (k.name === "enter") return at === 0; else if (k.name === "esc" || k.name === "left") return false; return undefined; });
    if (!go) return undefined;
    const done: [Step, string | undefined][] = [], told = (width: number) => done.flatMap(([d, e]) => [`  ${e ? c.warn("✕") : c.go("●")} ${d.program}`, ...lines(e ?? d.say, width - 6).map((l) => `    ${e ? l : c.quiet(l)}`)]);
    for (const x of all) { s.paint(page(s, s.rows, [...heading(s, where), `  ${c.bold("Working")}`, ""], [...told(Math.min(s.cols, 120)), `  ${c.quiet("○")} ${x.program}`].slice(-Math.max(1, s.rows - 9)), [["", ""]])); await new Promise((r) => setTimeout(r, 30)); done.push([x, x.do()]); }
    const bad = done.filter(([, e]) => e); if (bad.length || where === "Take it out") await read(s, where, (width) => [`  ${c.bold(bad.length ? `${done.length - bad.length} of ${done.length} done. The rest is yours to finish:` : "Taken out.")}`, "", ...told(width)], [["enter", "carry on", "on"]]);
    return bad.map(([d]) => d.program);
  }

  /** The job, one question at a time. The lines underneath move with the answer the pointer is on. */
  async function describe(job: Job, from: Part[] = ASK.map(([p]) => p)): Promise<Job | undefined> {
    const c = ink(s), out: Job = { ...job };
    for (let i = 0; i < from.length;) {
      const [part, words, choices] = ASK.find(([p]) => p === from[i])!, items: Item<unknown>[] = [...choices.map(([label, value]) => ({ label, value: { set: value } })), { label: "I don't know yet", value: { set: undefined } }], was = choices.findIndex(([, v]) => v === out[part]);
      const given = (v: any): Job => { const j: any = { ...out }; if (v?.set === undefined) delete j[part]; else j[part] = v.set; return j; };
      const r = await list<any>(s, { where: jobWords(out), say: [`${c.bold(words)}${from.length > 1 ? `  ${c.quiet(`${i + 1} of ${from.length}`)}` : ""}`], items: () => items, at: was >= 0 ? was : 0,
        under: (item, width, room) => { if (room < 5) return []; const next = given(item?.value), ways = waysIn(use(next), next.application), left = ways.filter((y) => y.rank < 2).length, un = ways.filter((y) => y.rank === 2).length, no = ways.length - left - un; return [c.quiet(`${left ? `${left} way${left === 1 ? "" : "s"} still open` : "None sure yet"}${un ? `, ${un} not certain` : ""}${no ? `, ${no} ruled out` : ""}`), ...drawWays(s, ways.slice(0, room - 2), { width, vague: true }).map((l) => l.slice(2))]; } });
      if (r === undefined) { if (i === 0) return undefined; i--; continue; }
      Object.assign(out, given(r)); if (r.set === undefined) delete (out as any)[part]; i++;
    }
    return out;
  }

  /** One way in: what to settle, what it allows, how to connect it, and where that was read. */
  async function way(job: Job, id: string): Promise<Job> {
    let at = 0, top = 0, from = -1;
    for (;;) {
      const c = ink(s), x = use(job), row = waysIn(x, job.application).find((y) => y.route === id); if (!row) return job;
      const r = row.r, all = (use(job, { conditions_met: [], owned_tiers: [] }).routes as any[]).find((y) => y.route === id)?.to_confirm as any[] ?? [], plan = w.routes.registry.plans.find((p) => p.id === row.plan)!, held = plan.tiers.filter((t) => w.mine.tiers.includes(t.id));
      const done = (code: string) => code.startsWith("own:") ? plan.tiers.some((t) => w.mine.tiers.includes(t.id)) || w.mine.met.includes(code) : w.mine.met.includes(code), how = q("get_connection", { route: id }), srcs = [...new Map([...(r.not_certain ?? []), ...(r.because ?? []), ...(r.evidence ?? [])].filter((e: any) => /^https:/.test(e.source ?? "")).map((e: any) => [e.source, e])).values()] as any[];
      const before = from < 0 ? row.stop : from; from = -1;
      const pick = await until<string>(s, (cols, rows, part) => {
        const width = Math.min(cols, 120), out: string[] = [], spot: number[] = [], para = (t: string, dim = false) => out.push(...lines(usd(t), width - 6).map((l) => `  ${dim ? c.quiet(l) : l}`)), say = (t: string) => { if (out.length) out.push(""); out.push(`  ${c.bold(t)}`); };
        for (const n of [...r.not_certain ?? [], ...r.because ?? []]) para(n.say);
        if (all.length && row.state !== "no") { say(row.state === "ready" ? "Settled" : row.state === "maybe" ? "Even then, these would need settling" : "To settle"); all.forEach((a, i) => { spot.push(out.length); const box = done(a.code) ? c.go("■") : a.code.startsWith("say:") ? c.quiet("?") : c.quiet("□"), text = lines(a.ask, width - 10); out.push(...text.map((l, n) => `  ${n ? "   " : `${at === i ? c.go("❯") : " "} ${box}`} ${at === i ? c.bold(l) : l}`)); if (a.set && at === i) out.push(...lines(`Set ${a.set}. It's in ${a.where}.`, width - 12).map((l) => `       ${c.quiet(l)}`)); }); }
        const named = Math.min(44, Math.max(...plan.tiers.map((t) => wide(nameOf(t.id)))) + 3); say("What it costs"); for (const t of r.tiers ?? plan.tiers.map((t) => ({ tier: t.id, price: t.price.amount === null ? "price not held" : `$${t.price.amount} a ${t.price.per}` }))) out.push(`  ${pad(clip(nameOf(t.tier), named - 2), named)}${usd(t.price)}${held.some((h) => h.id === t.tier) ? c.go("  yours") : ""}`);
        if (r.may_spend_more) para(SPEND[r.may_spend_more] ?? "", true);
        if (how?.steps?.length && row.state !== "no") { say("How to connect it"); how.steps.forEach((t: any, i: number) => lines(t.do, width - 9).forEach((l, n) => out.push(`  ${n ? "  " : `${i + 1}.`} ${l}`))); }
        if (srcs.length) { say("Read at"); for (const e of srcs) out.push(`  ${c.quiet(`${clip(e.source.replace("https://", ""), Math.max(20, width - 34))}${e.read ? `, ${day(e.read)}` : ""}`)}`); }
        const shown = { ...row, stop: before + (row.stop - before) * part }, head = [...heading(s, jobWords(job)), `  ${c.bold(row.r.name.replace(", Personal Edition", ""))}`, "", ...drawWays(s, [part < 1 ? { ...shown, state: "if", label: "" } : { ...row, label: STATE[row.state] }], { width, alone: true }), ""];
        const room = rows - head.length - 2, line_ = spot[at] ?? 0; top = Math.max(0, Math.min(out.length - room, line_ < top ? Math.max(0, line_ - 1) : line_ >= top + room - 1 ? line_ - room + 3 : top)); most = Math.max(0, out.length - room);
        return page(s, rows, head, out.slice(top), [...(spot.length ? [["↑ ↓", "move"], ["space", "yes, it's so"]] as Hint[] : most ? [MOVE] : []), ["o", "open the page"], ["p", "the whole plan"], BACK]);
      }, (k) => {
        const n = row.state === "no" ? 0 : all.length, l = k.name === "text" ? k.text!.toLowerCase() : k.name;
        if (l === "down" || l === "tab") { if (at < n - 1) at++; else top = Math.min(most, top + 1); } else if (l === "up") { if (top > 0 && at === n - 1 && n) { const t = top; top = Math.max(0, top - 1); if (t === top || top === 0) at = Math.max(0, at - 1); } else if (at > 0) at--; else top = Math.max(0, top - 1); }
        else if (l === "pagedown") top = Math.min(most, top + 8); else if (l === "pageup") top = Math.max(0, top - 8);
        else if ((l === " " || l === "enter") && n) return `set ${at}`; else if (l === "o" && srcs[0]) browse(srcs[0].source); else if (l === "p") return "plan"; else if (l === "esc" || l === "left" || l === "back") return "back";
        return undefined;
      }, before !== row.stop ? 9 : 0);
      if (pick === "back") return job;
      if (pick === "plan") { await about(plan); continue; }
      const code = all[at]?.code as string | undefined; if (!code) continue; from = row.stop;
      if (code.startsWith("say:")) { job = await describe(job, [code.slice(4) as Part]) ?? job; continue; }
      if (code.startsWith("own:") && plan.tiers.length > 1) { await pays(plan); continue; }
      if (code.startsWith("own:")) { const id_ = plan.tiers[0]!.id; w.mine.tiers = held.length ? w.mine.tiers.filter((t) => t !== id_) : [...w.mine.tiers, id_]; } else w.mine.met = done(code) ? w.mine.met.filter((m) => m !== code) : [...w.mine.met, code];
      if (done(code)) { const next = [...all.keys()].map((i) => (at + 1 + i) % all.length).find((i) => !done(all[i]!.code)); if (next !== undefined) at = next; }
      keep();
    }
  }
  let most = 0;

  /** The answer: every way in, with the one the pointer is on spelt out below. */
  async function answer(job: Job, fresh = true): Promise<void> {
    let chosen: string | undefined, top = 0, frames = fresh ? 12 : 0;
    for (;;) {
      const c = ink(s), x = use(job), ways = waysIn(x, job.application); after.answer = { x, job };
      if (!ways.length) { await read(s, jobWords(job), (width) => lines(x.answer, width - 4).map((l) => `  ${l}`), []); return; }
      let at = Math.max(0, ways.findIndex((y) => y.route === chosen));
      const end = q("whats_ending", { model: job.model, owned_tiers: [] }), gone = [...end.ended_lately ?? [], ...end.ending ?? []][0] as any;
      const r = await until<string>(s, (cols, rows, part) => {
        const width = Math.min(cols, 120), said = usd(String(x.answer).replace(/^For [^:]+: ?/, "")), lead = said.charAt(0).toUpperCase() + said.slice(1), head = [...heading(s, jobWords(job)), ...lines(x.left_out?.length ? "Some of the job wasn't said, so nothing can be called ready." : lead, width - 4).map((l) => `  ${c.bold(l)}`), ...(gone ? lines(`${gone.stops_at === "its maker" ? "Its maker" : gone.stops_at} ${gone.days_left < 0 ? "stopped" : "stops"} it on ${day(gone.on)}.${gone.company_suggests ? ` They suggest ${gone.company_suggests.map(tail).join(" or ")}.` : ""}`, width - 4).map((l) => `  ${c.warn(l)}`) : []), "", ...stations(s, width, job)];
        const y = ways[at]!, room = rows - head.length - 3, info = [`  ${c.of(y.plan, "━━")} ${c.bold(y.r.name.replace(", Personal Edition", ""))}${y.mine ? c.go("  yours") : ""}`, ...(y.price ? [`     ${c.quiet(`${y.mine ? "" : "from "}${y.price}`)}`] : []), ...(y.state === "ready" ? ["Everything it needs has been settled. That goes by what you've said: Routes hasn't tried this way in itself."] : y.state === "maybe" ? (y.r.not_certain ?? []).map((n: any) => n.say) : y.state === "no" ? y.r.because.map((n: any) => n.say) : (y.r.to_confirm ?? []).map((n: any) => `□ ${n.ask}`)).flatMap((t: string) => lines(t, width - 9).map((l, i) => `     ${i && t.startsWith("□") ? "  " : ""}${l}`))];
        const size = Math.max(3, Math.min(ways.length, room - Math.min(info.length + 1, Math.max(5, Math.floor(room * 0.42))))), low = view(at, ways.length, size, top); top = low;
        const below = info.slice(0, Math.max(0, room - size - 1 - (ways.length > size ? 1 : 0)));
        return page(s, rows, head, [...drawWays(s, ways.slice(top, top + size), { width, at: at - top, part, vague: !!x.left_out?.length }), ...(ways.length > size ? [`    ${c.quiet(`${at + 1} of ${ways.length}`)}`] : []), "", ...(part < 1 ? [] : below)], [MOVE, ["enter", { no: "see why", maybe: "see why", if: "settle it", stopped: "settle it", ready: "how to connect it" }[ways[at]!.state]], ["e", "change the job"], ["m", "what you pay for"], BACK]);
      }, (k) => {
        const l = k.name === "text" ? k.text!.toLowerCase() : k.name; if (l === "up" || l === "k") at = (at - 1 + ways.length) % ways.length; else if (l === "down" || l === "j" || l === "tab") at = (at + 1) % ways.length; else if (l === "home") at = 0; else if (l === "end") at = ways.length - 1; else if (l === "pagedown") at = Math.min(ways.length - 1, at + 6); else if (l === "pageup") at = Math.max(0, at - 6);
        else if (l === "enter" || l === "right" || l === " ") return "open"; else if (l === "e" || l === "m") return l; else if (l === "esc" || l === "left" || l === "back") return "back"; return undefined;
      }, frames);
      chosen = ways[at]!.route; frames = 0;
      if (r === "back") return; if (r === "open") job = await way(job, chosen); if (r === "m") { if (await pays()) { chosen = undefined; frames = 12; } } if (r === "e") { const n = await describe(job); if (n) { job = n; frames = 12; chosen = undefined; } }
    }
  }
  async function toModel(model: string, job: Omit<Job, "model"> = {}): Promise<void> { const short = tail(model).toLowerCase(), first: Job = { ...job, model: w.routes.model(short) === w.routes.model(model) ? short : model }, left = ASK.map(([p]) => p).filter((p) => first[p] === undefined), said = left.length ? await describe(first, left) : first; if (said) await answer(said); }

  /** One plan, with what else is like it. */
  async function about(plan: Plan): Promise<void> {
    for (;;) {
      const r = await read(s, "Plan", (width) => card(w.routes, plan, look(width)).split("\n").slice(0, -3).map((l) => clip(l, width)), [["p", w.mine.tiers.some((t) => plan.tiers.some((x) => x.id === t)) ? "yours: change it" : "I pay for this", "pay"], ["l", "what else is like it", "like"], ["o", "open the page", "open"]]);
      if (!r) return; if (r === "pay") await pays(plan); if (r === "open") browse(plan.price.source ?? `${HOME}/plans/${plan.id}/`);
      if (r === "like") { const own = plan.tiers.find((t) => w.mine.tiers.includes(t.id)) ?? plan.tiers[0]!, x = q("find_alternatives", { to: own.id }); await read(s, `Like ${tierName(plan, own)}`, (width) => (x.found === false ? `  ${x.answer}` : alike(x, look(width), true)).split("\n"), []); }
    }
  }
  /** Models and plans by name, narrowed as you type. */
  const named = (typed: string): Item<{ model: string } | { plan: Plan }>[] => { const c = ink(s), p = plansNamed(w.routes, typed), m = typed.trim() ? modelsNamed(w.routes, typed) : []; return [...(p.length ? [{ label: c.quiet("Plans"), value: { model: "" }, head: true }, ...p.map((plan) => ({ label: `${c.of(plan.id, "━━")} ${planName(plan)}`, side: "its price, rules and limits", value: { plan } }))] : []), ...(m.length ? [{ label: c.quiet(p.length ? "Models" : "Models, newest first"), value: { model: "" }, head: true }, ...m.map((x) => ({ label: tail(x.model), side: `on ${x.plans} plan${x.plans === 1 ? "" : "s"}`, value: { model: x.model } }))] : [])]; };
  const every = (): Item<{ model: string }>[] => modelsNamed(w.routes, "").sort((a, b) => b.plans - a.plans).map((m) => ({ label: tail(m.model), side: `on ${m.plans} plan${m.plans === 1 ? "" : "s"}`, value: { model: m.model } }));
  async function ending(): Promise<void> {
    let kept = "";
    for (;;) {
      const c = ink(s), x = q("whats_ending", { owned_tiers: [] }), all = [...x.ending ?? [], ...x.ended_lately ?? []] as any[], key = (e: any) => `${e.name} ${e.on} ${e.stops_at}`, yours = new Set(w.mine.tiers.length ? [...(q("whats_ending", {}).ending ?? []), ...(q("whats_ending", {}).ended_lately ?? [])].filter((e: any) => e.stops_at !== "its maker").map(key) : []), own = all.filter((e) => yours.has(key(e))), rest = all.filter((e) => !yours.has(key(e)));
      const one = (e: any): Item<any> => ({ label: `${pad(day(e.on).replace(/ 20\d\d$/, ""), 16)} ${tail(e.name)}`, side: e.stops_at === "its maker" ? "everywhere: its maker stops it" : `${e.what === "model" ? "at" : `${e.what} on`} ${e.stops_at}`, value: e }), items: Item<any>[] = own.length ? [{ label: c.quiet("On what you pay for"), value: 0, head: true }, ...own.map(one), { label: c.quiet("Everywhere else"), value: 0, head: true }, ...rest.map(one)] : all.map(one);
      const r = await list<any>(s, { where: "What's ending", say: [c.bold(usd(String(x.answer)).replace(/\b20\d\d-\d\d-\d\d\b/g, (d) => day(d)))], ...(kept ? { at: Math.max(0, items.findIndex((i) => i.value && key(i.value) === kept)) } : {}), items: () => items, enter: "see ways to carry on",
        under: (i, width) => { const e = i?.value; return e ? [...lines(tail(e.name), width).map(c.bold), ...lines([e.days_left < 0 ? "It has already gone." : e.days_left === 0 ? "It stops today." : `${e.days_left} day${e.days_left === 1 ? "" : "s"} left.`, e.company_suggests ? `They suggest ${e.company_suggests.map(tail).join(" or ")}.` : "", e.but ?? ""].filter(Boolean).join(" "), width), c.quiet(clip(`${e.source.replace("https://", "")}, read ${day(e.read)}`, width))] : []; } });
      if (!r) return; kept = key(r); const to = r.what === "model" ? (r.company_suggests?.find((m: string) => w.routes.model(m)) ?? r.name) : undefined;
      if (to && w.routes.model(to)) await toModel(to); else { const p = w.routes.registry.plans.find((y) => planName(y) === r.stops_at || r.stops_at.startsWith(planName(y)) || y.tiers.some((t) => tierName(y, t) === r.stops_at)); if (p) await about(p); } }
  }

  /** The first screen of all: the logo, what this is, and either a set-up in two steps or straight in. */
  async function welcome(): Promise<void> {
    let at = 0; const c = ink(s), items = ["Set it up", "Look around first"], side = ["what you pay for, then which of your AIs may ask", "you can set it up at any time"];
    const go = await until<number>(s, (cols, rows, part) => { const width = Math.min(cols, 120); return page(s, rows, masthead(cols, rows, part, []), part < 1 && rows > 20 ? [] : [`  ${c.bold("Welcome.")}`, ...lines(`${WHAT} When one hits its limit, you say yes, and another goes on from where it stopped.`, width - 6).map((l) => `  ${l}`), "", ...lines("It runs on this machine. Your work goes only to the AIs you use, and no key is ever seen.", width - 6).map((l) => `  ${c.quiet(l)}`), "", ...items.map((t, i) => line(s, i === at, t, side[i]!, width, 24))], [MOVE, ["enter", "choose"], ["esc", "leave"]]); },
      (k) => { if (["up", "down", "tab"].includes(k.name)) at = 1 - at; else if (k.name === "enter" || k.name === "right") return at; else if (k.name === "esc") return 2; return undefined; }, 16);
    if (go === 2) { leaving = true; return; } if (go === 0) { await pays(undefined, true); await join(undefined, true); } keep();
  }
  let leaving = false;
  /** The logo and the name, as large as the window allows. */
  function masthead(cols: number, rows: number, part: number, right: string[]): string[] {
    const c = ink(s), m = mark(s, part), tag = PROMISE;
    if (rows >= 22 && cols >= 72) { const name = wordmark(), show = Math.round(49 * Math.min(1, part * 1.4)), r = ["", ...name.map((l) => [...l].slice(0, show).join("")), "", part < 1 ? "" : c.bold(tag), part < 1 ? "" : right[0] ?? c.quiet(`Version ${w.version}`)]; return ["", ...m.map((l, i) => `  ${l}   ${clip(r[i]!, cols - 22)}`), ""]; }
    if (rows >= 20 && cols >= 40) { const r = ["", "", c.bold("routes"), "", ...lines(tag, cols - 24), ""]; return ["", ...m.map((l, i) => `  ${l}   ${r[i] ?? ""}`), ""]; }
    return [...heading(s, ""), ...lines(tag, cols - 4).map((l) => `  ${c.quiet(l)}`), ""];
  }

  async function home(first: boolean): Promise<void> {
    let typed = "", at = 0, top = 0, frames = first ? 16 : 0;
    for (;;) {
      const r = await until<any>(s, (cols, rows, part) => {
        const c = ink(s), width = Math.min(cols, 120), reg = w.routes.registry, next = (q("whats_ending", {}).ending ?? [])[0], here = found(w.place), items = typed ? named(typed) : menu(here, next, reg); at = Math.min(at, Math.max(0, items.length - 1)); while (items[at]?.head) at++;
        const field = `  ${c.go("›")} ${typed ? `${c.bold(typed)}${c.go("▏")}` : `${c.go("▏")}${c.quiet("Type a model or a plan, such as glm-5.4 or claude")}`}`, head = [...masthead(cols, rows, part, [c.quiet(`Version ${w.version}, with facts from ${day(reg.built)}`)]), field, `  ${c.quiet("─".repeat(Math.max(10, width - 4)))}`];
        const room = Math.max(3, rows - head.length - 2), size = items.length > room ? room - 1 : room; top = view(at, items.length, size, top); if (top === 1 && items[0]?.head) top = 0;
        return page(s, rows, head, part < 1 && first ? [] : items.length ? [...items.slice(top, top + size).map((i, n) => i.head ? `  ${i.label}` : line(s, top + n === at, i.label, i.side ?? "", width, beside(items, width))), ...(items.length > size ? [`    ${c.quiet(`${items.slice(0, at + 1).filter((i) => !i.head).length} of ${items.filter((i) => !i.head).length}`)}`] : [])] : [`  ${c.quiet(`Nothing held is called “${typed}”. Try part of the name.`)}`], [MOVE, ["enter", "open"], ...(typed ? [["esc", "clear"] as Hint] : [["type", "to search"], ["esc", "leave"]] as Hint[])]);
      }, (k) => {
        const items: Item<any>[] = typed ? named(typed) : menu(found(w.place), undefined, w.routes.registry), n = (by: number) => { if (items.length) at = step(items, at, by); };
        if (k.name === "up") n(-1); else if (k.name === "down" || k.name === "tab") n(1); else if (k.name === "pagedown") for (let i = 0; i < 6; i++) n(1); else if (k.name === "pageup") for (let i = 0; i < 6; i++) n(-1);
        else if (k.name === "enter") { const i = items[at]; if (i && !i.head) return i.value; } else if (k.name === "esc") { if (!typed) return "leave"; typed = ""; at = 0; } else if (k.name === "back") { typed = [...typed].slice(0, -1).join(""); at = 0; } else if (k.name === "clear") { typed = ""; at = 0; } else if (k.name === "text" && (typed || k.text !== " ")) { typed += k.text; at = 0; top = 0; }
        return undefined;
      }, frames);
      frames = 0; first = false;
      if (r === "leave") return; if (r === "update") { after.update = true; return; }
      if (r === "model") { const m = await list(s, { where: "Models", say: [ink(s).bold("Which model?")], items: (t) => t.trim() ? modelsNamed(w.routes, t).map((x) => ({ label: tail(x.model), side: `on ${x.plans} plan${x.plans === 1 ? "" : "s"}`, value: { model: x.model } })) : every(), typing: "Type part of its name" }); if (m) await toModel(m.model); }
      else if (r === "plan") for (let last = 0;;) { const all = [...w.routes.registry.plans].sort((a, b) => planName(a).localeCompare(planName(b))), p = await list(s, { where: "Plans", say: [ink(s).bold("Every plan held"), ink(s).quiet("In order of name, not of merit, and not the whole market.")], at: last, items: () => all.map((x) => { const a = x.tiers.map((t) => t.price.amount).filter((n): n is number => n !== null); return { label: `${ink(s).of(x.id, "━━")} ${planName(x)}`, side: `${a.length ? `$${Math.min(...a)}${a.length > 1 ? ` to $${Math.max(...a)}` : ""} a month` : "price not held"}${x.tiers.some((t) => w.mine.tiers.includes(t.id)) ? ", yours" : ""}`, value: x }; }), enter: "open" }); if (!p) break; last = all.indexOf(p); await about(p); }
      else if (r === "mine") await my(); else if (r === "ending") await ending(); else if (r === "now") { const l = await w.extra!.now!(Math.min(s.cols, 110) - 2); await read(s, "Which AI here can take work", () => l, []); } else if (r === "left") { const l = await w.extra!.left(Math.min(s.cols, 110) - 2); await read(s, "What is left of your plans", () => [...(l.some((x) => x.trim()) ? l : ["  No plans are known here yet. Say what you pay for first."]), "", `  ${ink(s).quiet("Codex says so itself. Limits that jobs ran into are remembered. For the others: routes left <plan>")}`], []); } else if (r === "out") { await runsOut(); if (after.resume) return; } else if (r === "jobs") { await jobs(); if (after.run) return; } else if (r === "connect") await join(); else if (r?.model) await toModel(r.model); else if (r?.plan) await about(r.plan);
    }
  }
  /** The jobs written down in this folder, and how one is carried on. */
  async function jobs(): Promise<void> {
    for (let at = 0;;) {
      const c = ink(s), all = w.extra!.jobs(), r = await list<string>(s, { where: "Carry a job on", at, say: [c.bold("A job runs on a plan you pay for. When that runs out, it moves to the next one you allow."), c.quiet(all.length ? "These are written in routes.json, in this folder." : "None are written in this folder yet. The quickest way to begin is one line in your terminal.")], items: () => [...all.map((j) => ({ label: j.id, side: j.side, value: `job ${j.id}` })), { label: "See one carried on", side: "made-up limits, and no AI is asked", value: "demo" }, { label: "How to begin one", side: "one line, or a file", value: "how" }], enter: "open" });
      if (!r) return; at = r === "demo" ? all.length : r === "how" ? all.length + 1 : all.findIndex((j) => `job ${j.id}` === r);
      if (r === "demo") { const l = await w.extra!.demo(Math.min(s.cols, 104) - 2); await read(s, "Carry a job on", () => l.slice(1, -2), []); continue; }
      if (r === "how") { await read(s, "Carry a job on", (width) => [`  ${c.bold("In one line")}`, "", ...['routes do "Tidy the tests" \\', "  --models glm-5.4,claude-opus-5-6 \\", '  --for me --check "npm test"'].map((l) => `    ${c.go(l)}`), "", ...lines("Models go smallest first. The check is any command that ends well only if the work is good: leave it out and the first answer is taken. What you don't say, it asks.", width - 4).map((l) => `  ${l}`), "", `  ${c.bold("In a file, to use again")}`, "", ...lines("Write it in routes.json, then: routes run tidy-tests. Your AI can write that file for you.", width - 4).map((l) => `  ${l}`), "", `  ${c.quiet(`${HOME}/docs/carry-on/`)}`], []); continue; }
      const j = all[at]!, k = await read(s, j.id, () => [`  ${c.quiet("What it could use now. Nothing is running.")}`, "", ...j.lines], j.open ? [["enter", "do it now", "go"]] : []); if (k === "go") { after.run = j.id; return; }
    }
  }
  /** When an AI runs out: what waits, what happens then, and writing it down. */
  async function runsOut(): Promise<void> {
    const out = w.extra!.out!; for (let at = 0;;) {
      const c = ink(s), n = out.now(), items: Item<string>[] = [...n.waits.map((x) => ({ label: x.label, side: x.side, value: `wait ${x.id}` })), { label: "What happens then", side: n.file && !n.agreed ? "written, but not agreed to" : { tell: "you are told", ask: "you are asked", go: "it goes on by itself" }[n.rules.when], value: "rules" }, { label: n.file ? "Change that" : "Write your own rules", side: n.file ? "" : "a few questions", value: "write" }, ...(n.done.length ? [{ label: "What happened", side: n.done[0]!.label, value: "done" }] : []), { label: "Try it first", side: "a small made-up job, moved to your next AI", value: "rehearse" }, { label: "How you are told", side: n.tells, value: "tell" }, { label: "Which programs say so", side: n.hears.length ? n.hears.join(", ") : "none yet: connect one", value: "hear" }];
      const r = await list<string>(s, { where: "When an AI runs out", at, say: [c.bold("You are told, and the work can go on in another AI, from where it stopped."), c.quiet(n.waits.length ? "What is at the top was left part of the way through." : "Nothing waits now.")], items: () => items, enter: "open" }); if (!r) return; at = Math.max(0, items.findIndex((i) => i.value === r));
      if (r.startsWith("wait ")) { const id = r.slice(5), k = await read(s, "Go on with this", (width) => [`  ${c.quiet("This is the whole of what the next AI is given. Nothing has been sent.")}`, "", ...out.page(id).flatMap((l) => lines(l, width - 4)).map((l) => `  ${l}`)], [["enter", "go on with it", "go"]]); if (k === "go") { after.resume = id; return; } }
      else if (r === "rehearse") { after.rehearse = true; return; } else if (r === "done") { for (let k = 0;;) { const id = await list<string>(s, { where: "What happened", at: k, say: [c.bold("Each time one AI took over from another here."), c.quiet("The record holds none of the work.")], items: () => n.done.map((x) => ({ label: x.label, side: x.side, value: x.id })), enter: "open" }); if (!id) break; k = n.done.findIndex((x) => x.id === id); await read(s, "What happened", (width) => [...out.story(id, width - 2), "", `  ${c.quiet("To put the files back as they were:")}  ${c.go(`routes work back ${id}`)}`], []); } } else if (r === "hear") await join(); else if (r === "tell") { const k = await read(s, "How you are told", (width) => [`  ${c.bold(n.tells[0]!.toUpperCase() + n.tells.slice(1))}`, "", ...lines("It says which AI, the name of the folder and what happens next. Never the work itself.", width - 4).map((l) => `  ${l}`), "", `  On your phone too:  ${c.go("routes tell phone")}`, `  Not at all:         ${c.go("routes tell off")}`], [["enter", "try it now", "try"]]); if (k) { const l = await out.test(); await read(s, "How you are told", () => l.map((x) => `  ${x}`), []); } }
      else if (r === "write") await writeRules();
      else { const k = await read(s, "What happens then", (width) => [...(n.file ? [`  ${c.quiet(n.file)}`, ""] : []), ...(n.faults.length ? [...n.faults, "", "Until that is put right, none of it is followed."] : n.words).flatMap((l) => lines(l, width - 4)).map((l) => `  ${l}`), ...(n.file && !n.agreed && !n.faults.length ? ["", `  ${c.warn("Not agreed to on this machine yet, so for now you are asked each time.")}`] : [])], n.file && !n.agreed && !n.faults.length ? [["enter", "agree to it", "yes"]] : []); if (k) out.agree(); }
    }
  }
  async function writeRules(): Promise<void> {
    const out = w.extra!.out!, where = "Your rules", r: Rules = structuredClone(out.now().rules), ask = <T>(t: string, quiet: string, items: Item<T>[], at = 0) => list<T>(s, { where, at, say: [ink(s).bold(t), ink(s).quiet(quiet)], items: () => items, enter: "next" });
    const when = await ask("When an AI runs out here, what should happen?", "You can change this at any time.", [{ label: "Ask me", side: "it goes on only with your yes", value: "ask" as const }, { label: "Go on by itself", side: "and tell me", value: "go" as const }, { label: "Only tell me", side: "", value: "tell" as const }], Math.max(0, ["ask", "go", "tell"].indexOf(r.when))); if (!when) return; r.when = when;
    if (when !== "tell") {
      const all = out.nexts(), key = (n: Next) => JSON.stringify([n.program, n.model]), had = new Set(r.next.map(key)), picked = await ticks(s, { where, say: [ink(s).bold("What may it go on with?"), ink(s).quiet("The first that is open is used, from the top. None ticked: any AI program you're signed in to.")], items: () => all.map((x) => ({ label: x.label, value: key(x.next) })), on: had, enter: "next" }); if (!picked) return; r.next = [...r.next.filter((n) => picked.has(key(n)) || !all.some((x) => key(x.next) === key(n))), ...all.map((x) => x.next).filter((n) => picked.has(key(n)) && !had.has(key(n)))];
      if (when === "go") { const may = await ask("With nobody there, what may the next AI do?", "It works in this folder. Use one with version control, so that you can look back.", [{ label: "Only read", side: "it can plan and answer", value: "read" as const }, { label: "Change files", side: "in this folder", value: "change" as const }], r.may === "change" ? 1 : 0); if (!may) return; r.may = may; }
      const money = await ask("Once your plans are out, may it spend credits?", "Credits are paid by use, with a key you hold at a seller. Without this, nothing is spent.", [{ label: "No", side: "never", value: 0 }, ...[2, 5, 10, 20].map((n) => ({ label: `Up to $${n} a month`, side: "", value: n }))]); if (money === undefined) return; r.credits = {};
      if (money) { const sellers = out.sellers(), seller = await list<string>(s, { where, say: [ink(s).bold("With whom?"), ink(s).quiet("Only the one you pick is used. Routes doesn't vouch for any of them.")], items: (t) => sellers.filter((x) => `${x.name} ${x.id}`.toLowerCase().includes(t.toLowerCase())).map((x) => ({ label: x.name, side: x.id, value: x.id })), typing: "Type a name, such as openrouter", enter: "next" }); if (!seller) return; r.credits = { [seller]: money }; }
    }
    const work = await ask("Is the work here for yourself, or for work?", "Plans allow some uses and not others.", [{ label: "For myself", value: false }, { label: "For work", value: true }], r.business ? 1 : 0); if (work === undefined) return; r.business = work;
    // With nobody there nothing can be asked, so it is asked now.
    if (when === "go") for (const seen = new Set<string>();;) { const q = out.unsettled(r).find((x) => !seen.has(x.code)); if (!q) break; seen.add(q.code); const silent = q.code.startsWith("accept:"), a = await ask(silent ? `${q.name}: use it although this isn't said?` : `${q.name}: ${q.ask}`, silent ? q.ask : q.where ? `It's in ${q.where}. A yes is remembered.` : "A yes is remembered.", [{ label: "No", side: "then it is left out", value: false }, { label: "Yes", side: silent ? "that is your decision" : "", value: true }]); if (a === undefined) return; if (a) { if (silent) r.accept = [...new Set([...r.accept, q.code.slice(7)])]; else out.met([q.code]); } }
    const all = out.now().file ? false : await ask("Where should this hold?", "A project's own rules win over the ones for everywhere.", [{ label: "In this folder", side: "ROUTES.md, which can go in version control", value: false }, { label: "Everywhere", side: "in your own Routes folder", value: true }]); if (all === undefined) return;
    const k = await read(s, where, (width) => [...explain(r).flatMap((l) => lines(l, width - 4)).map((l) => `  ${l}`), ...(when === "go" ? ["", `  ${ink(s).bold("What it could use now, with nobody there")}`, "", ...out.outlook(r, width - 2)] : [])], [["enter", "agree and save", "yes"]]); if (k) { const f = out.save(r, all); await read(s, where, () => [`  ${ink(s).go("●")} Saved in ${f}, and agreed to on this machine.`, "", `  ${ink(s).quiet("If anything changes those settings, you are asked again before they count.")}`], []); }
  }
  function menu(here: { id: string; name: string }[], next: any, reg: { plans: Plan[] }): Item<string>[] {
    const own = w.mine.tiers.map(nameOf), on = here.filter((h) => w.mine.connected?.includes(h.id));
    return [
      ...(!w.trying ? (w.extra?.out?.now().waits ?? []).slice(0, 1).map((x) => ({ label: `Go on: ${x.label}`, side: x.side, value: "out" })) : []),
      ...(w.extra?.out && !w.trying ? [{ label: "When an AI runs out", side: { tell: "you are told", ask: "you are asked, and it goes on in another", go: "it goes on in another by itself" }[w.extra.out.now().rules.when], value: "out" }] : []),
      { label: "My AI", side: own.length ? `what you can do with ${own.slice(0, 2).join(", ")}${own.length > 2 ? ` and ${own.length - 2} more` : ""}` : "say what you pay for, and see what you can do with it", value: "mine" },
      w.trying ? { label: "Keep Routes on this machine", side: "then your AI can say when it runs out", value: "update" } : { label: "Connect your AIs", side: on.length ? `connected: ${on.map((h) => h.name).join(", ")}` : here.length ? `${here.map((h) => h.name).join(", ")} found` : "no AI program found here", value: "connect" },
      ...(w.extra && !w.trying ? [...(w.extra.now ? [{ label: "Who can take work now", side: "which AI here is allowed, signed in and open", value: "now" }] : []), { label: "See what's left", side: "of the plans you pay for", value: "left" }, { label: "Carry a job on", side: "when a plan runs out, the work goes on", value: "jobs" }] : []),
      { label: "Check a job before it begins", side: "pick a model, and see what allows it", value: "model" }, { label: "Look up a plan", side: `${reg.plans.length} held, with prices and rules`, value: "plan" },
      { label: "See what's ending", side: next ? `next: ${next.what === "model" ? tail(next.name) : `an offer on ${next.stops_at}`}, ${day(next.on).replace(/ 20\d\d$/, "")}` : "", value: "ending" },
      ...(w.newer && !w.trying ? [{ label: "Update Routes", side: `${w.newer} is out`, value: "update" }] : []),
    ];
  }

  if (start.at === "job") { await toModel(start.job.model, start.job); return after; }
  if (start.at === "rules") { await writeRules(); return after; }
  if (start.at === "mine") { await my(); return after; }
  if (start.at === "connect") { await join(start.only); return after; }
  if (start.at === "disconnect") { const all = disconnect(w.place); if (!all.length) await read(s, "Take it out", () => ["  Nothing of Routes was found in an AI program here."], []); else if (await change("Take it out", all)) { w.mine.connected = []; keep(); } return after; }
  const first = !!w.first; if (first) await welcome();
  if (!leaving) await home(!first);
  return after;
}
