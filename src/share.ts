// A handover as a picture that its owner can post. It is made on their machine and sent nowhere.
// It says which AI ran out, which went on, the time it took and how their check ended. Never the folder, a file's name, the check's command or a word of the work.
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { nameOf } from "./rules.ts";
import { times, when, type Work } from "./work.ts";

export interface Shown { first: string; then: string; facts: string[]; rehearsal: boolean; text: string }
const span = (s: number) => s < 1 ? "Under a second" : s < 60 ? `${Math.round(s)} second${Math.round(s) === 1 ? "" : "s"}` : `${Math.round(s / 60)} minute${Math.round(s / 60) === 1 ? "" : "s"}`;
/** What may be shown, from what was seen. Undefined where nothing was seen of the second one at work: then there is nothing to show yet. */
export function shown(w: Work): Shown | undefined {
  if (!w.to || !(when(w, "working") ?? (w.check || w.since ? 1 : undefined))) return undefined;
  const t = times(w), n = w.since ? w.since.changed + w.since.added : 0, first = `${nameOf(w.from)} ${when(w, "ran_out") ? "ran out" : "stopped"}.`, then = `${nameOf(w.to)} carried on.`;
  const facts = [...(t.to_start !== undefined ? [`${span(t.to_start)} to hand over`] : []), ...(n ? [`${n} file${n === 1 ? "" : "s"} changed since`] : []), ...(w.check ? [w.check.passed ? "The check passed" : "The check didn't pass"] : [])], rehearsal = !!w.rehearsal;
  return { first, then, facts, rehearsal, text: `${rehearsal ? "A rehearsal: " : ""}${first} ${then}${facts.length ? ` ${facts.join(". ")}.` : ""} routes.sh` };
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function picture(s: Shown): string {
  const size = Math.min(88, Math.floor(1060 / (Math.max(s.first.length, s.then.length) * 0.53))), col = 1060 / Math.max(3, s.facts.length);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="${esc(s.text)}"><rect width="1200" height="630" fill="#f8f7f2"/><g font-family="Helvetica, Arial, sans-serif" fill="#191b19"><g font-size="${size}" font-weight="700" letter-spacing="-2"><text x="70" y="${100 + size / 2}">${esc(s.first)}</text><text x="70" y="${112 + size * 1.55}">${esc(s.then)}</text></g>
<path d="M0 372H520" stroke="#191b19" stroke-width="10" fill="none"/><circle cx="520" cy="372" r="15" fill="#c93411"/><path d="M440 372L492 424H1200" stroke="#09654d" stroke-width="10" fill="none" stroke-linejoin="round"/>
<g font-size="28">${s.facts.map((f, i) => `<text x="${Math.round(70 + i * col)}" y="506">${esc(f)}</text>`).join("")}</g>
<g transform="translate(70 548) scale(1.2)"><rect width="36" height="36" rx="9" fill="#191b19"/><path d="M8 28V18L19 7M16 28V21L28 9M24 28V24L29 19" stroke="#f8f7f2" fill="none" stroke-width="3.7"/><circle cx="28" cy="9" r="3.35" fill="#ee4922"/></g><text x="130" y="579" font-size="28" font-weight="700">routes.sh</text>${s.rehearsal ? '<text x="1130" y="579" font-size="28" text-anchor="end" fill="#565a55">A rehearsal, with a small made-up job</text>' : ""}</g></svg>`;
}
/** One file that needs nothing from outside: the picture, a button that saves it, and the words. */
export const sharePage = (s: Shown) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src blob: data:"><title>Share a handover</title><style>body{margin:0;padding:5vh 24px;background:#fff;color:#191b19;font:18px/1.5 Helvetica,Arial,sans-serif}main{max-width:900px;margin:auto}svg{width:100%;height:auto;border:1px solid #cbcfc6}button{font:inherit;background:#191b19;color:#fff;border:0;padding:12px 20px;margin:22px 10px 0 0;cursor:pointer}button:focus-visible{outline:3px solid #1a5fd0;outline-offset:2px}p{max-width:40em}</style><main>${picture(s)}<button id="save">Save the picture</button><button id="copy">Copy the words</button><p id="words">${esc(s.text)}</p><p>This page is on your machine. Nothing has been sent. The picture holds no name of your project or your files, and none of the work.</p></main><script>
const el=(i)=>document.getElementById(i);el("save").onclick=()=>{const u=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(document.querySelector("svg"))],{type:"image/svg+xml"})),i=new Image();i.onload=()=>{const c=document.createElement("canvas");c.width=2400;c.height=1260;c.getContext("2d").drawImage(i,0,0,2400,1260);c.toBlob((b)=>{const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="handover.png";a.click();el("save").textContent="Saved"},"image/png")};i.src=u};
el("copy").onclick=async()=>{try{await navigator.clipboard.writeText(el("words").textContent);el("copy").textContent="Copied"}catch{getSelection().selectAllChildren(el("words"))}};</script></html>
`;
/** Writes the page and says where it is. */
export function share(w: Work): { file: string; text: string } | undefined { const s = shown(w); if (!s) return undefined; const d = join(process.env.ROUTES_HOME ?? join(homedir(), ".routes"), "shared"), file = join(d, `${w.id}.html`); mkdirSync(d, { recursive: true, mode: 0o700 }); writeFileSync(file, sharePage(s), { mode: 0o600 }); return { file, text: s.text }; }
