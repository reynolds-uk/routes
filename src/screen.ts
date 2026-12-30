// The screen a person sees: keys in, lines out, and the terminal put back as it was however it ends.
// No package is used. What a key means and what a screen shows are kept apart from the terminal, so both can be tested without one.
import { StringDecoder } from "node:string_decoder";

/** What a key press is, whatever the terminal sends for it. A letter arrives as { name: "text", text: "g" }. */
export interface Key { name: "up" | "down" | "left" | "right" | "enter" | "esc" | "tab" | "back" | "home" | "end" | "pageup" | "pagedown" | "delete" | "clear" | "quit" | "suspend" | "text" | "ground" | "resize" | "tick"; text?: string }
const CSI: Record<string, Key["name"]> = { A: "up", B: "down", C: "right", D: "left", H: "home", F: "end", Z: "up", "1~": "home", "7~": "home", "4~": "end", "8~": "end", "5~": "pageup", "6~": "pagedown", "3~": "delete" };
const ONE: Record<string, Key["name"]> = { "\r": "enter", "\n": "enter", "\t": "tab", "\x7f": "back", "\b": "back", "\x03": "quit", "\x04": "quit", "\x15": "clear", "\x1a": "suspend", "\x10": "up", "\x0e": "down" };
/** Reads keys out of what the terminal sent. What isn't complete yet is given back, to go in front of the next lot. */
export function readKeys(s: string): { keys: Key[]; rest: string } {
  const keys: Key[] = [];
  while (s) {
    if (s[0] === "\x1b") {
      const ground = /^\x1b\]11;(?:rgba?:)?([^\x07\x1b]*)(?:\x07|\x1b\\)/.exec(s), other = /^\x1b[\]P][^\x07\x1b]*(?:\x07|\x1b\\)/.exec(s), m = /^\x1b(?:\[([\d;?<>=]*[@-~])|O([@-~]))/.exec(s);
      if (ground) { keys.push({ name: "ground", text: ground[1]! }); s = s.slice(ground[0].length); }
      else if (other) s = s.slice(other[0].length);
      else if (m) { const c = m[1] ?? m[2]!, name = CSI[c.replace(/^1;\d+(?=[A-H])/, "").replace(/;\d+~$/, "~")]; if (name) keys.push({ name }); s = s.slice(m[0].length); }
      else if (s === "\x1b" || /^\x1b(?:\[[\d;?<>=]*|O|[\]P][^\x07]*)$/.test(s)) return { keys, rest: s };
      else { keys.push({ name: "esc" }); s = s.slice(1); }
    } else {
      const c = String.fromCodePoint(s.codePointAt(0)!); s = s.slice(c.length);
      if (ONE[c]) keys.push({ name: ONE[c] }); else if (c >= " ") keys.push({ name: "text", text: c });
    }
  }
  return { keys, rest: "" };
}

export type Depth = 0 | 4 | 8 | 24;
/** How many colours may be used: none, the terminal's own sixteen, 256, or all of them. */
export function depthOf(env: Record<string, string | undefined>, tty: boolean): Depth {
  if (!tty || env.NO_COLOR || env.TERM === "dumb") return 0;
  if (/^(truecolor|24bit)$/i.test(env.COLORTERM ?? "") || /direct|kitty|ghostty|alacritty/.test(env.TERM ?? "")) return 24;
  return /256/.test(env.TERM ?? "") ? 8 : 4;
}
type RGB = [number, number, number];
export const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const far = (a: RGB, b: RGB) => a.reduce((n, v, i) => n + (v - b[i]!) ** 2, 0);
/** The nearest of the 256 colours: the six-step cube, or the greys. */
export function near([r, g, b]: RGB): number {
  const STEP = [0, 95, 135, 175, 215, 255], at = (v: number) => STEP.reduce((best, s, i) => Math.abs(s - v) < Math.abs(STEP[best]! - v) ? i : best, 0), c = [at(r), at(g), at(b)] as RGB, grey = Math.max(0, Math.min(23, Math.round(((r + g + b) / 3 - 8) / 10)));
  return far([r, g, b], c.map((i) => STEP[i]!) as RGB) <= far([r, g, b], [8 + grey * 10, 8 + grey * 10, 8 + grey * 10]) ? 16 + 36 * c[0] + 6 * c[1] + c[2] : 232 + grey;
}
/** The code that starts a colour: 38 for the letters, 48 for what is behind them. Nothing where there are only sixteen. */
export const shade = (c: RGB, depth: Depth, of: 38 | 48 = 38) => depth === 24 ? `\x1b[${of};2;${c.join(";")}m` : depth === 8 ? `\x1b[${of};5;${near(c)}m` : "";

const CODE = /\x1b\[[\d;]*m/g;
export const bare = (s: string) => s.replace(CODE, "");
export const wide = (s: string) => [...bare(s)].length;
/** Cuts a line to `n` letters, keeping its colours, and says with … that it was cut. */
export function clip(s: string, n: number): string {
  if (wide(s) <= n) return s;
  let out = "", used = 0, i = 0;
  while (i < s.length && used < n - 1) { CODE.lastIndex = i; const m = CODE.exec(s); if (m && m.index === i) { out += m[0]; i += m[0].length; } else { const c = String.fromCodePoint(s.codePointAt(i)!); out += c; i += c.length; used++; } }
  return `${out.trimEnd()}…\x1b[0m`;
}
export const pad = (s: string, n: number) => s + " ".repeat(Math.max(0, n - wide(s)));

/** Whoever is at the other end: a real terminal, or a test. */
export interface Screen { readonly cols: number; readonly rows: number; depth: Depth; light: boolean; still: boolean; paint(lines: string[]): void; /** The next key, or a tick if none comes in `ms`. */ key(ms?: number): Promise<Key>; aside<T>(f: () => T): T }
/** Thrown by Ctrl+C from anywhere, so that leaving is one thing and always tidy. */
export class Left extends Error { constructor() { super("left"); } }

/** Takes over the terminal while `use` runs, then gives it back: the old screen, the cursor and the keys, even after a fault. */
export async function onScreen<T>(use: (s: Screen) => Promise<T>, env: Record<string, string | undefined> = process.env): Promise<T | undefined> {
  const input = process.stdin, output = process.stdout, text = new StringDecoder("utf8"), waiting: Key[] = []; let held = "", timer: NodeJS.Timeout | undefined, wake: ((k: Key) => void) | undefined, on = false;
  const enter = () => { if (on) return; on = true; input.setRawMode(true); input.resume(); output.write("\x1b[?1049h\x1b[?25l\x1b[2J\x1b[H"); }, leave = () => { if (!on) return; on = false; output.write("\x1b[0m\x1b[?25h\x1b[?1049l"); try { input.setRawMode(false); } catch { /* The terminal has gone. */ } };
  const give = (k: Key) => { if (k.name === "ground") { const v = (k.text ?? "").split("/").map((h) => parseInt(h.slice(0, 2), 16)); if (v.length >= 3 && v.every((n) => n >= 0)) screen.light = v[0]! * 0.3 + v[1]! * 0.59 + v[2]! * 0.11 > 140; k = { name: "resize" }; } if (wake) { const w = wake; wake = undefined; w(k); } else if (k.name !== "resize" || waiting.at(-1)?.name !== "resize") waiting.push(k); };
  const heard = (b: Buffer) => { clearTimeout(timer); const r = readKeys(held + text.write(b)); held = r.rest; for (const k of r.keys) give(k); if (held) timer = setTimeout(() => { held = ""; give({ name: "esc" }); }, 40); };
  const resized = () => { output.write("\x1b[2J"); give({ name: "resize" }); }, ended = () => { leave(); process.exit(143); };
  const screen: Screen = {
    get cols() { return output.columns || 80; }, get rows() { return output.rows || 24; }, depth: depthOf(env, true), light: /;(7|15)$/.test(env.COLORFGBG ?? ""), still: !!env.ROUTES_STILL,
    paint(lines) { const w = this.cols; output.write(`\x1b[?2026h\x1b[H${lines.slice(0, this.rows).map((l) => `${clip(l, w)}\x1b[0m\x1b[K`).join("\r\n")}\x1b[J\x1b[?2026l`); },
    async key(ms) {
      const k = waiting.shift() ?? await new Promise<Key>((done) => { const t = ms === undefined ? undefined : setTimeout(() => { wake = undefined; done({ name: "tick" }); }, ms); wake = (x) => { clearTimeout(t); done(x); }; });
      if (k.name === "quit") throw new Left();
      if (k.name === "suspend") { if (process.platform === "win32") return this.key(ms); leave(); const back = new Promise<void>((r) => process.once("SIGCONT", () => r())); process.kill(process.pid, "SIGTSTP"); await back; enter(); return { name: "resize" }; }
      return k;
    },
    aside(f) { leave(); try { return f(); } finally { enter(); } },
  };
  process.on("exit", leave); process.on("SIGTERM", ended); process.on("SIGHUP", ended); output.on("resize", resized); input.on("data", heard);
  try { enter(); output.write("\x1b]11;?\x07"); return await use(screen); }
  catch (e) { if (e instanceof Left) return undefined; throw e; }
  finally { clearTimeout(timer); leave(); input.off("data", heard); output.off("resize", resized); process.off("SIGTERM", ended); process.off("SIGHUP", ended); process.off("exit", leave); input.pause(); }
}

/** Draws, waits for a key, and draws again, until a key gives an answer. `frames` is how many steps the first drawing is brought in over; any key ends that. */
export async function until<T>(s: Screen, draw: (cols: number, rows: number, part: number) => string[], on: (k: Key) => T | undefined | Promise<T | undefined>, frames = 0): Promise<T> {
  let step = s.still ? frames : 0;
  for (;;) {
    s.paint(draw(s.cols, s.rows, frames ? Math.min(1, step / frames) : 1));
    const k = await s.key(step < frames ? 35 : undefined);
    if (k.name === "tick") { step++; continue; }
    if (k.name === "resize") continue;
    step = frames; const r = await on(k); if (r !== undefined) return r;
  }
}

/** Which part of a long list is in view, so that the chosen line always is. */
export const view = (at: number, count: number, size: number, top: number) => count <= size ? 0 : Math.max(0, Math.min(count - size, at < top ? at : at >= top + size ? at - size + 1 : top));

// The logo, sixteen by sixteen: 0 to 9 is how much of a line covers the tile, A to E how much of the green dot.
const MARK = [".00000000000000.", "0000000000000000", "00000001100BDB00", "0000001970AEEE00", "0000019930BEEE10", "000019920297CB00", "0001992029920000", "0018920299101000", "0029402991039300", "0029307920398100", "0029306801981000", "0029307901940000", "0016204601630000", "0000000000000000", "0000000000000000", ".00000000000000."];
const LETTERS: Record<string, string[]> = { r: [".......", ".......", "##.###.", "######.", "###....", "##.....", "##.....", "##....."], o: ["........", "........", ".######.", "##....##", "##....##", "##....##", "##....##", ".######."], u: ["........", "........", "##....##", "##....##", "##....##", "##....##", "##....##", ".#######"], t: [".##...", ".##...", "######", ".##...", ".##...", ".##...", ".##...", "..####"], e: ["........", "........", ".######.", "##....##", "########", "##......", "##......", ".#######"], s: [".......", ".......", ".######", "##.....", ".#####.", ".....##", ".....##", "######."] };
const PAPER = rgb("#eef2f1"), INK = rgb("#101617"), GREEN = rgb("#0fb877"), mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => Math.round(v + (b[i]! - v) * t)) as RGB;
/** The logo in eight lines of sixteen. Its three lines run up from the foot as `part` goes from 0 to 1, and the dot lights last. */
export function mark(s: Pick<Screen, "depth" | "light">, part = 1): string[] {
  const [tile, line] = s.light ? [INK, PAPER] : [PAPER, INK], from = 14 - Math.round(Math.min(1, part * 1.25) * 13), lit = part > 0.85;
  const cell = (y: number, x: number): RGB | undefined => { const c = MARK[y]![x]!; if (c === ".") return undefined; if (c >= "A") return lit ? mix(tile, GREEN, (c.charCodeAt(0) - 64) / 5) : tile; return y >= from || c < "2" ? mix(tile, line, Number(c) / 9) : tile; };
  return Array.from({ length: 8 }, (_, r) => Array.from({ length: 16 }, (_, x) => {
    const a = cell(r * 2, x), b = cell(r * 2 + 1, x);
    if (s.depth < 8) { const up = "56789".includes(MARK[r * 2]![x]!) && r * 2 >= from, down = "56789".includes(MARK[r * 2 + 1]![x]!) && r * 2 + 1 >= from, dot = lit && ("DE".includes(MARK[r * 2]![x]!) || "DE".includes(MARK[r * 2 + 1]![x]!)); return dot ? s.depth ? "\x1b[32m█\x1b[39m" : "█" : up && down ? "█" : up ? "▀" : down ? "▄" : " "; }
    return !a && !b ? " " : !a ? `${shade(b!, s.depth)}▄\x1b[39m` : !b ? `${shade(a, s.depth)}▀\x1b[39m` : `${shade(a, s.depth)}${shade(b, s.depth, 48)}▀\x1b[39;49m`;
  }).join(""));
}
/** "routes", drawn four lines high and forty-nine letters wide. */
export const wordmark = (): string[] => Array.from({ length: 4 }, (_, r) => [..."routes"].map((c) => [...LETTERS[c]![r * 2]!].map((v, x) => { const d = LETTERS[c]![r * 2 + 1]![x]; return v === "#" ? d === "#" ? "█" : "▀" : d === "#" ? "▄" : " "; }).join("")).join(" "));
