// What the live page shows, put together from what this machine knows: who is at work, who can go on, what is left, what waits for a yes, and what happened. It decides nothing: that is now.ts, resume.ts and advice.ts.
import { basename } from "node:path";
import { existsSync } from "node:fs";
import { whole, type Advice } from "./advice.ts";
import { changeHandover, folder, handover, handovers, type Left } from "./handover.ts";
import { history } from "./history.ts";
import type { Routes } from "./index.ts";
import { fileLedger } from "./ledger.ts";
import { adviceHere, known, type Mine } from "./mine.ts";
import { whoCan } from "./now.ts";
import { choice, ranked, startNext, why } from "./resume.ts";
import { explain, nameOf, rulesFor, type Rules } from "./rules.ts";
import { clock } from "./run.ts";
import { tooWide } from "./safe.ts";
import { told } from "./show.ts";
import { day } from "./say.ts";
import { event, readLately, works } from "./work.ts";
import type { Shown } from "./local.ts";

export interface Deps { routes: () => Routes; mine: () => Mine; cwd: string; /** The rules that hold here, and how they are kept. */ rules: () => { rules: Rules; file?: string; agreed: boolean }; save: (r: Rules) => string }
const SAY = { tell: "You are told, and nothing else happens.", ask: "You are asked, on this computer. Nothing goes on without your yes.", go: "Nobody is asked. It keeps to your rules and to what each company allows, and the files are copied first." };
/** Pressed a moment ago, so not asked again while the next one starts. */
const begun = new Map<string, number>();
const waits = (): Left[] => handovers().filter((h) => h.state === "waiting" && Date.now() - Date.parse(h.at) < 3 * 864e5 && Date.now() - (begun.get(h.id) ?? 0) > 6e4 && existsSync(h.cwd) && !tooWide(h.cwd)).slice(0, 4);

export function shown(d: Deps, now = Date.now()): Shown {
  const r = d.routes(), s = fileLedger().read(), mine = known({ ...d.mine(), state: s }, s), { rules, file, agreed } = d.rules(), at = readLately(now), hist = history().readings;
  const x = whoCan(r, mine, { unattended: false, business: rules.business, no_extra_spend: true }, { rules, by: ranked }), out = waits(), busy = new Map<string, string[]>(); for (const w of at) if (!out.some((h) => h.program === w.program && basename(h.cwd) === basename(w.folder))) busy.set(w.program, [...new Set([...(busy.get(w.program) ?? []), basename(w.folder)])]);
  const programs = x.workers.map((w) => { const work = busy.get(w.program), ends = w.plan ? whole(hist.filter((y) => y.plan === w.plan), now).filter((y) => ["week", "7 days", "month"].includes(y.window)).slice(-8) : [], unit = ends[0]?.window === "month" ? "month" : "week";
    return { id: `${w.program} ${w.plan ?? w.account ?? ""}`, name: w.plan_name && x.workers.filter((y) => y.program === w.program).length > 1 ? `${w.name}, ${w.plan_name}` : w.name, is: work ? "now" : w.can === "no" ? "no" : w.left === undefined ? "dim" : "",
      say: [work ? `At work in ${work.join(" and ")}.` : "", w.can === "no" ? `${w.why}${w.until ? ` Opens ${clock(w.until)}.` : ""}` : w.left !== undefined ? `${w.plan_name ? `${w.plan_name}. ` : ""}${w.window === "requests" || w.window === "tokens" ? "" : `Of the ${w.window}`}${w.resets ? `, which starts again ${clock(w.resets)}` : ""}.` : w.why].filter(Boolean).join(" "), ...(w.left !== undefined && w.can !== "no" ? { left: w.left } : { none: w.can === "no" ? "Not now" : w.pays ? "Paid by use" : "Left: not known" }), ...(ends.length >= 2 ? { weeks: ends.map((y) => y.most), weeks_say: `Used in the last ${ends.length} ${unit}s` } : {}) }; }).sort((a, b) => Number(b.is === "now") - Number(a.is === "now"));
  const asks = out.map((h) => { const c = choice(r, h, rulesFor(h.cwd).rules, mine, s), l = (c.first ? [c.first] : c.pick).slice(0, 4); return { id: h.id, head: `In ${folder(h)}`, why: `${nameOf(h.program)} ${why(h)}.`, say: `${h.until && Date.parse(h.until) > now ? `It opens again ${clock(h.until)}. ` : ""}${l.length ? `${c.first ? `Go on with ${c.first.name}?` : "Which should go on?"} ${nameOf(h.program)} is closed first, and the files are copied so that you can go back.` : "Nothing else you allow is open now."}`, on: l.map((o) => ({ to: o.program, name: o.name })) }; });
  const working = [...busy.keys()], next = asks.length ? undefined : x.workers.filter((w) => (w.can === "yes" || w.can === "likely") && !busy.has(w.program)), named = rules.next.find((n) => next?.some((w) => w.program === n.program))?.program;
  const head = asks.length ? `${asks[0]!.why} ${asks[0]!.on.length === 1 ? `Shall ${asks[0]!.on[0]!.name} go on?` : asks[0]!.on.length ? "Which should go on?" : "Nothing else is open."}` : `${working.length ? `${working.map(nameOf).join(" and ")} ${working.length > 1 ? "are" : "is"} at work.` : "Nothing is at work just now."}${!next?.length ? working.length ? " Nothing else is known to be open." : "" : named ? ` ${nameOf(named)} is next.` : new Set(next.map((w) => w.program)).size === 1 ? ` ${next[0]!.name} ${working.length ? "is next" : "can take work"}.` : working.length ? " When it runs out, you pick who goes on." : ` ${new Set(next.map((w) => w.program)).size} can take work.`}`;
  return { head, programs, asks, worth: adviceHere(r, mine).slice(0, 5).map((a: Advice) => ({ say: `${a.say}${a.do && !a.do.includes("routes ") ? ` ${a.do}` : ""}`, rests_on: `${a.rests_on}${a.read ? `, read ${day(a.read)}` : ""}.` })),
    when: { is: rules.when, say: `${SAY[rules.when]}${agreed ? "" : " This folder has rules you haven't agreed to yet: routes rules"}${file ? ` From ${file}.` : ""}` },
    done: works().slice(0, 8).map((w) => ({ id: w.id, head: `${nameOf(w.from)} to ${w.to ? nameOf(w.to) : "nobody"}, in ${basename(w.folder)}${w.check ? w.check.passed ? ". Check passed" : ". Check not passed" : ""}${w.rehearsal ? " (a rehearsal)" : ""}`, when: clock(w.events[0]!.at), steps: w.events.map((e) => { const t = new Date(e.at); return [`${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`, told(w, e)]; }) })),
    foot: "This page is made on your machine, for you alone. Nothing on it is sent anywhere. It ends when you close it." };
}
/** What a press on the page does. Each is what `routes resume` or `routes rules` would do, and no more. */
export function pressed(d: Deps, what: string, about: Record<string, string>): string | undefined {
  if (what === "later" || what === "go") {
    const h = /^[a-z0-9]+$/.test(about.id ?? "") ? handover(about.id!) : undefined; if (!h || h.state !== "waiting") return "That one has been settled already.";
    if (what === "later") { event(h.id, "no", { say: "on your page" }); changeHandover(h.id, (y) => { y.state = "left"; }); return `Left as it is. To go on after all: routes resume, in ${folder(h)}.`; }
    const s = fileLedger().read(), o = choice(d.routes(), h, rulesFor(h.cwd).rules, known({ ...d.mine(), state: s }, s), s).pick.find((y) => y.program === about.to); if (!o) return "That one isn't open any more. Look again.";
    if (!startNext(h, o)) return `No terminal window could be opened from here. In ${h.cwd}, type: routes resume --with ${o.program}`; begun.set(h.id, Date.now()); return `${o.name} is starting in a window of its own. It may ask you something there first.`;
  }
  if (what === "when" && (about.to === "tell" || about.to === "ask" || about.to === "go")) { const { rules, agreed } = d.rules(); if (!agreed) return "This folder has rules that you haven't agreed to. Read them first: routes rules"; const next: Rules = { ...rules, when: about.to }, f = d.save(next); return `${explain(next)[0]!} Kept in ${f}.${about.to === "go" ? ` ${explain(next).find((l) => /may (?:only )?(?:read|change)/.test(l)) ?? ""}` : ""}`.trim(); }
  return "That isn't something this page can do.";
}
