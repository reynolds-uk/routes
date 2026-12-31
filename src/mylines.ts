// My AI as lines of text: the same for `routes mine` and for the screen. It works nothing out: that is myai.ts.
import type { Advice } from "./advice.ts";
import { BY_USE, type MyAi, type Says, type Way } from "./myai.ts";
import { first } from "./short.ts";
import { day, pen, wrap, type Look } from "./say.ts";
import { clock } from "./run.ts";

const MARK: Record<Says, string> = { yes: "●", once_set: "○", not_known: "┄", no: "┫" };
const tail = (m: string) => m.split("/").pop()!, cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** What a way comes to, in words: where it works, what it still wants, or why not. */
export const wayWords = (w: Way, brief = false) => [w.in ? cap(w.in) : "", ...(w.answer === "once_set" && w.settle?.length ? [`Check first: ${w.settle.map((s) => s.say).join(" ")}`] : w.say && (w.answer !== "yes" || !w.in) ? [brief ? first(w.say) : w.say] : [])].filter(Boolean).join(". ") || "Yes";
/** What is worth knowing: what it is, what could be done, and what it rests on. */
export function worthLines(l: Advice[], o: Look, all = false): string[] { const c = pen(o), n = all ? l.length : 5; return [...l.slice(0, n).map((a) => `  ${c.of(a.plan, "━")} ${wrap(`${a.say}${a.do ? ` ${a.do}` : ""}`, o.width - 4, "    ").trimStart()}\n    ${c.dim(wrap(`${a.rests_on}${a.read ? `, read ${day(a.read)}` : ""}.`, o.width - 4, "    ").trimStart())}`), ...(l.length > n ? [`  ${l.length - n} more: ${c.bold("routes advice")}`] : [])]; }
/** @param brief only what is had, as after a change to it. */
export function myLines(x: MyAi & { ending?: any[] }, o: Look, brief = false): string {
  const c = pen(o), w = Math.min(34, Math.max(10, ...x.plans.map((p) => p.name.length), ...x.by_use.map((a) => a.name.length))), put = (lead: string, n: number, words: string) => `${lead}${wrap(words, o.width - 2, " ".repeat(n)).trimStart()}`, head = (s: string) => `\n  ${c.bold(s)}`;
  if (!x.plans.length && !x.by_use.length) return `  ${x.answer}`;
  const left = (p: MyAi["plans"][number]) => p.left.is === "out" ? `shut until ${clock(p.left.until!)}` : p.left.is === "reported" ? `${Math.round(p.left.left! * 100)}% left${p.left.window ? ` of the ${p.left.window}` : ""}` : "what's left: not reported";
  const out = [`  ${c.bold("What you have")}`, ...x.plans.map((p) => `  ${c.of(p.plan, "━━━")} ${p.name.slice(0, w).padEnd(w)}  ${(p.price ? `${p.price.at_least ? "from " : ""}$${p.price.amount} a ${p.price.per}` : "size not known").padEnd(18)}  ${c.dim(`${p.signed_in.is === "yes" ? `signed in (${p.signed_in.by})` : "no sign-in seen"}, ${left(p)}`)}`), ...x.by_use.map((a) => `  ${"━━━"} ${a.name.slice(0, w).padEnd(w)}  ${"paid by use".padEnd(18)}  ${c.dim(a.key_here ? "its key is set here (not read)" : "you said so")}`), ...(x.plans.length ? [`  ${wrap(`${x.cost.say}${x.by_use.length ? ` What you use on ${x.by_use.map((a) => a.name).join(", ").replace(/, ([^,]*)$/, " and $1")} comes on top.` : ""}`, o.width - 2, "  ").trimStart()}`] : [])];
  if (x.by_use.length) out.push(head("Paid by use"), `  ${put("", 2, BY_USE)}`, ...x.by_use.flatMap((a) => [...(a.say.length ? [`  ${put("", 2, `${a.name}: ${a.say.join(" ")}`)}`] : []), ...(a.careful ? [`  ${c.bold(put("", 2, `Careful, ${a.name}: ${a.careful.say}`))}`] : [])]));
  if (!x.plans.length || brief) return out.join("\n");
  out.push(head("What you can do"));
  for (const q of x.can) out.push(`\n  ${q.ask}`, ...q.ways.map((y) => `    ${put(`${c.of(y.plan, MARK[y.answer])} ${y.name.slice(0, w).padEnd(w)}  `, w + 8, wayWords(y, q.id !== "private"))}${y.ready?.is === "yes" ? c.bold("  Ready now") : y.ready?.is === "likely" ? c.bold("  Looks ready") : ""}`));
  out.push("", `  ${c.dim(wrap("● allowed   ○ allowed once it's checked   ┄ not clear   ┫ not allowed. Allowed is the company's word. Signed in and left are what this machine has seen. Ready now is the company's own yes at this moment; looks ready is only a meter with some left.", o.width - 2, "  ").trimStart())}`);
  if (x.worth_knowing?.length) out.push(head("Worth knowing"), ...worthLines(x.worth_knowing, o));
  if (x.twice.length) out.push(head("Paid for more than once"), ...x.twice.slice(0, 4).map((t) => `  ${put("", 2, `${t.say.replace(/\.$/, t.shared > 3 && !t.say.startsWith("Every") ? ", such as" : ":").replace(/(Every .*):$/, "$1. They are")} ${t.models.slice(0, 3).map(tail).join(", ")}.`)}`));
  if (x.changed.length) out.push(head("What has changed"), ...x.changed.slice(0, 5).map((e) => `  ${put(day(e.day).padEnd(22), 24, `${e.name}: ${e.say}`)}`));
  if (x.ending?.length) out.push(head("What is ending"), ...x.ending.slice(0, 3).map((e) => `  ${put(day(e.on).padEnd(22), 24, `${e.what === "model" ? tail(e.name) : e.name.replace(/\.$/, "")}, at ${e.stops_at}`)}`), ...(x.ending.length > 3 ? [`  All of them: ${c.bold("routes ending")}`] : []));
  out.push(head("Not known"), ...x.not_known.map((n) => `  ${put("", 2, n)}`));
  return out.join("\n");
}
