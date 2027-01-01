// Turns answers into HTML. Used by the builder (so pages read without scripts) and by the page. No network, no state.
export const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const safe = (u) => /^(https:\/\/|\/)/.test(u ?? "") ? u : "#";
export const link = (u, words) => `<a href="${esc(safe(u))}"${/^https:/.test(u) ? ' rel="noopener noreferrer"' : ""}>${esc(words)}</a>`;
/** 2026-12-30 -> 30th December 2026 */
export function day(d) {
  const [y, m, n] = String(d).slice(0, 10).split("-").map(Number); if (!n) return esc(d);
  const end = n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${end} ${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1]} ${y}`;
}
const dollars = (s) => String(s).replace(/USD (?=\d)/g, "$");
/** $14.80, and $20. */
export const cents = (n) => Number.isInteger(n) ? String(n) : n.toFixed(2);
export const money = (p) => p.amount === null || p.amount === undefined ? "Price not held" : `${p.currency === "USD" ? "$" : `${p.currency} `}${cents(p.amount)} a ${p.per}`;
export const cite = (f) => f?.source ? ` <span class="src">${/^https:/.test(f.source) ? link(f.source, "Source") : "Our own note"}${f.read ? `, read ${day(f.read)}` : ""}</span>` : "";
export const STATUS = { ready: "Ready", requires_configuration: "Setup needed", uncertain: "Not certain", incompatible: "Ruled out" };
export const SPEND = { no: "Can't spend beyond the plan", yes: "Can spend beyond the plan", unless_set: "Can spend beyond the plan until a setting is made", unknown: "What it spends past the limit isn't known" };
export const TRAIT = { subscription: "A fixed monthly plan", "many-makers": "Several makers' models", "coding-tools": "Works in other coding tools", "own-software": "Your own software", "spending-stop": "Can be set never to spend extra", "usage-by-software": "Software can read what's left", "no-training": "Not used for training" };
export const HAS = { yes: "Yes", no: "No", varies: "It depends", not_known: "Not known" };
/** Each plan keeps one colour, on every page. */
import { COLOURS } from "../src/colours.ts";
export { COLOURS };
export const colour = (plan) => COLOURS[plan] ?? "#687888";

import { reach, ruledOut, standing_, WHAT_CHANGED as WHAT, BY_USE } from "../src/labels.ts";
/** One line on the map for each way in, always in the same order, so a change moves the line and not the page. */
export function ways(x) {
  const [name, sub] = [(n) => n.split(": ")[0], (n) => n.split(": ").slice(1).join(": ")], plan = (r) => r.route.split("/")[0];
  const live = (x.routes ?? []).map((r) => {
    const { state, label } = standing_(r);
    return { id: r.route, plan: plan(r), name: name(r.name), sub: sub(r.name), state, label, stop: reach(state, r.not_certain ?? []), owned: r.tiers.some((t) => t.owned), r };
  });
  const out = (x.ruled_out ?? []).map((r) => ({ id: r.route, plan: plan(r), name: name(r.name), sub: sub(r.name), state: "no", stop: reach("no", r.because), owned: !!r.owned, r, label: ruledOut(r.because) }));
  return [...live, ...out].sort((a, b) => a.name.localeCompare(b.name) || a.sub.localeCompare(b.sub));
}
const CAPS = { glm: "GLM", gpt: "GPT", oss: "OSS", deepseek: "DeepSeek", minimax: "MiniMax", mimo: "MiMo", longcat: "LongCat", ai21: "AI21", codex: "Codex", moe: "MoE", vl: "VL", tts: "TTS", asr: "ASR", o1: "o1", o3: "o3", o4: "o4" };
/** glm-5.4 -> GLM 5.4 */
export const modelName = (m) => m.replace(/-(20\d\d)-(\d\d)-(\d\d)$/, "-$1\u2011$2\u2011$3").replace(/-(\d{1,2})-(\d{1,2})(?=-|$)/, "-$1.$2").split("-").map((w) => CAPS[w.toLowerCase()] ?? w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
const APP = { opencode: "OpenCode", "claude-code": "Claude Code", codex: "Codex", "grok-build": "Grok Build", cursor: "Grok Build", antigravity: "Antigravity", custom: "Your own program" };
/** The map: every way in is a line that starts at the left edge and runs until something stops it. A list of buttons underneath. */
export function mapHtml(x, model, chosen, job = {}) {
  const rows = ways(x); if (!rows.length) return "";
  const heads = [`Carries ${modelName(model)}`, `${APP[job.application] ?? "This program"} allowed`, job.unattended ? "Nobody there" : "You there", job.business ? "For a business" : "For yourself", job.no_extra_spend === false ? "Spending" : "No extra spending", "Set up"];
  return `<div class="map"><ol class="stops" aria-hidden="true">${heads.map((h) => `<li>${esc(h)}</li>`).join(" ")}</ol><ul>${rows.map((r) => `<li class="p-${esc(r.plan)} ${r.state} s${r.stop}"><button type="button" data-way="${esc(r.id)}" aria-pressed="${r.id === chosen}"><span class="who"><b>${esc(r.name.replace(", Personal Edition", ""))}</b> <small>${r.owned ? "yours, " : ""}${esc(r.sub)}</small></span> <span class="band"></span> <span class="end">${esc(r.label)} <small class="which">${esc(r.sub)}</small></span></button></li>`).join("\n")}</ul></div>`;
}
/** One way in, in full: what it needs, or why it stops. */
export function wayHtml(row, live = true) {
  if (!row) return ""; const r = row.r, ask = (c) => `<li><p>${esc(c.ask)}${c.set ? `<small>Set ${esc(c.set)}. You'll find it in ${esc(c.where)}.</small>` : ""}${c.known_to_be_wrong ? "<small><b>You said no.</b></small>" : ""}</p>${live && !c.code.startsWith("allowance:") ? `<span class="yn"><button type="button" data-yes="${esc(c.code)}">Yes</button><button type="button" data-no="${esc(c.code)}">No</button></span>` : ""}</li>`;
  return `<section class="way"><h3>${esc(row.name)}<small>${esc(row.sub)}</small></h3><p class="state">${row.state === "stopped" ? "Stopped for now" : STATUS[r.status ?? "incompatible"]}${r.may_spend_more ? `. ${SPEND[r.may_spend_more]}` : ""}.${row.state === "ready" ? " That goes by what you've said: we haven't tried this way in ourselves." : ""}</p>
${(r.not_certain ?? []).map((n) => `<p>${esc(n.say)}${cite(n)}</p>`).join("")}${(r.because ?? []).map((n) => `<p>${esc(n.say)}${cite(n)}</p>`).join("")}${r.status && r.status !== "uncertain" && r.to_confirm?.length ? `<ul class="asks">${r.to_confirm.map(ask).join("")}</ul>` : ""}
<p><a href="/plans/${esc(row.plan)}/#${esc(r.route.split("/")[1])}">Its rules and sources</a></p></section>`;
}
const note = (x) => `${x.warning ? `<p class="warn">${esc(x.warning)}</p>` : ""}${x.not_recognised ? `<p class="warn">Not matched to a plan: ${esc(x.not_recognised.join(", "))}</p>` : ""}`;
/** The answer to check_use: the map, and the way that was picked. */
export function useHtml(x, model, chosen, live = true, job) {
  if (x.found === false) return `<p class="answer">${esc(x.answer)}</p>`;
  const rows = ways(x), row = rows.find((r) => r.id === chosen) ?? rows.find((r) => r.owned && r.id.endsWith(`/${job?.application}`)) ?? rows.find((r) => r.owned) ?? rows.find((r) => r.state === "if" || r.state === "ready") ?? rows[0];
  return `<p class="answer" role="status">${esc(x.answer)}</p>${note(x)}${mapHtml(x, model, row?.id, job)}<div class="picked">${wayHtml(row, live)}</div>`;
}

const FRACTION = [[.1, "a tenth"], [.2, "a fifth"], [.25, "a quarter"], [1 / 3, "a third"], [.5, "half"], [2 / 3, "two thirds"], [.75, "three quarters"]];
const part = (n) => FRACTION.find(([f]) => Math.abs(f - n) < .015)?.[1] ?? (n < 1 ? `${Math.round(n * 100)}%` : n === 1 ? "the same" : `${Math.round(n * 10) / 10} times`);
/** Allowances against the reference, in one sentence. This is said wherever two tiers are set side by side. */
export function allowanceWords(a, ref) {
  if (!a) return "How much it gives of each model isn't held.";
  const [lo, hi] = a.times, how = lo === hi ? part(lo) : `${part(lo)} to ${part(hi)}`, all = (n) => n === a.compared ? `all ${n}` : `${n} of ${a.compared}`;
  if (a.same === a.compared) return `The same allowance as ${ref} on ${all(a.same)} models compared.`;
  if (a.smaller && !a.larger) return `Less to use on ${all(a.smaller)} models compared: ${how} of what ${ref} gives.`;
  if (a.larger && !a.smaller) return `More to use on ${all(a.larger)} models compared: ${how} what ${ref} gives.`;
  return `More than ${ref} on ${a.larger} model${a.larger > 1 ? "s" : ""}, less on ${a.smaller}${a.same ? `, the same on ${a.same}` : ""}: ${how} what it gives.`;
}
/** The answer to find_alternatives, in words. */
export function likeHtml(x) {
  if (x.found === false || !x.alternatives) return `<p class="answer" role="status">${esc(x.answer)}</p>`;
  const ref = x.reference_name ?? "it";
  return `<p class="answer" role="status">${esc(dollars(x.answer))}</p>${note(x)}${[[x.alternatives.filter((a) => !a.asked_to_keep_but_not_certain), ""], [x.alternatives.filter((a) => a.asked_to_keep_but_not_certain), "Needs checking first"]].map(([group, head]) => !group.length ? "" : `${head ? `<h2>${head}</h2><p>Something you asked for isn't known for these.</p>` : ""}<ul class="like">${group.map((a) => `<li class="p-${esc(a.plan)}"><h3><a href="/plans/${esc(a.plan)}/">${esc(a.name)}</a></h3><div>
<ul class="tiers">${a.tiers.map((t) => `<li><b>${esc(t.name)}, ${esc(dollars(t.price))}</b>${t.owned ? ", yours" : ""}. ${esc(allowanceWords(t.allowance_against_reference, ref))} <a href="/compare/?a=${esc(x.reference.tier)}&amp;b=${esc(t.tier)}">Side by side</a></li>`).join("")}</ul>
<p>${a.same_plan ? `The same ${a.models.shared} models.` : `Carries ${a.models.shared} of ${ref}'s ${x.reference.models} models${a.models.lost === undefined ? `. ${esc(a.models.say)}` : `, and ${a.models.gained} it doesn't.`}`}</p>
${Object.keys(a.differs).length ? `<p>${Object.entries(a.differs).map(([k, v]) => `${TRAIT[k]}: <b>${HAS[v.here].toLowerCase()}</b>, against ${HAS[v.reference].toLowerCase()}`).join(". ")}.</p>` : ""}${a.not_known ? `<p class="quiet">Not known: ${a.not_known.map((k) => TRAIT[k].toLowerCase()).join("; ")}.</p>` : ""}</div></li>`).join("")}</ul>`).join("")}
${x.ruled_out.length ? `<details><summary>${x.ruled_out.length} tiers left out, and why</summary><ul class="why">${x.ruled_out.map((r) => `<li>${esc(r.name)}: ${esc(dollars(r.because))}</li>`).join("")}</ul></details>` : ""}<p class="quiet">${esc(x.performance)}</p>`;
}
/** Two tiers side by side. The lines are to scale. */
export function sideHtml(x, A, B) {
  if (x.found === false) return `<p class="answer" role="status">${esc(x.answer)}</p>`;
  const most = Math.max(1, ...x.by_model.flatMap((m) => [m.a ?? 0, m.b ?? 0])), bar = (n, p) => n === undefined ? "<td>Not held</td>" : `<td class="p-${esc(p)}"><span class="len"><svg width="100%" height="5" aria-hidden="true"><rect width="${Math.max(1, n / most * 100)}%" height="5" fill="currentColor"/></svg></span>$${n}</td>`;
  const row = (w, a, b) => `<tr><th scope="row">${w}</th><td>${a}</td><td>${b}</td></tr>`, m = x.models, same = Object.keys(TRAIT).filter((k) => x.traits.a[k] === x.traits.b[k]).map((k) => `${TRAIT[k].charAt(0).toLowerCase()}${TRAIT[k].slice(1)}, ${HAS[x.traits.a[k]].toLowerCase()}`);
  return `<p class="answer" role="status">${esc(B.name)} costs ${x.price_times ? x.price_times === 1 ? "the same as" : `${part(x.price_times)}${x.price_times < 1 ? " the price of" : " as much as"}` : "an amount that can't be set against"} ${esc(A.name)}. ${esc(allowanceWords(x.allowance_b_against_a, A.name))}</p>${note(x)}
<div class="scroll"><table class="side"><thead><tr><td></td><th scope="col" class="p-${esc(A.plan)}">${esc(A.name)}</th><th scope="col" class="p-${esc(B.plan)}">${esc(B.name)}</th></tr></thead><tbody>${row("Price", esc(dollars(x.a.price)), esc(dollars(x.b.price)))}${row("Models both carry", m.shared, m.shared)}${row("Models only here", m.only_a ?? "Not known", m.only_b ?? "Not known")}${Object.keys(TRAIT).filter((k) => x.traits.a[k] !== x.traits.b[k]).map((k) => row(TRAIT[k], HAS[x.traits.a[k]], HAS[x.traits.b[k]])).join("")}</tbody></table></div>${same.length ? `<p>The same on both: ${same.join("; ")}.</p>` : ""}
${x.by_model.length ? `<h2>What each gives, by model</h2><p>What you'd get in a month if you used only that model, at its list price.</p><div class="scroll"><table class="side amounts"><thead><tr><th scope="col">Model</th><th scope="col">${esc(A.name)}</th><th scope="col">${esc(B.name)}</th></tr></thead><tbody>${x.by_model.map((r) => `<tr><th scope="row"><a href="/models/${esc(r.model.split("/").pop().toLowerCase())}/">${esc(modelName(r.model.split("/").pop()))}</a></th>${bar(r.a, A.plan)}${bar(r.b, B.plan)}</tr>`).join("")}</tbody></table></div>` : `<p>Neither has allowances held by model, so how much each gives can't be set side by side.</p>`}`;
}
const MEANS = { price: "Compare it again with what you pay.", allowance: "A job may reach its limit sooner or later than before.", models: "Check any job that uses the model.", rules: "Check any job on this plan again before it runs.", connect: "Check where the key goes before using it.", spending: "Check the setting that stops extra spending.", dates: "Look at the dates before relying on it.", removed: "Move any job that used it.", added: "A new way in to consider.", offers: "It may change what you get for now." };
const val = (v) => v?.on ? `${v.is === "not_before" ? "no sooner than " : ""}${day(v.on)}` : /^20\d\d-\d\d-\d\d$/.test(v) ? day(v) : v === undefined || v === null ? "nothing" : typeof v === "object" ? "changed" : String(v).replaceAll("_", " ");
/** What changed, newest first: what it was, what it is, why it matters, and where to read it. */
export function changesHtml(changes, nameOf, sourceOf, urlOf = (id) => `/plans/${id.split("/")[0]}/`) {
  const kept = changes.filter((c) => c.kind !== "words"), days = [...new Set(kept.map((c) => c.day))].sort().reverse();
  return days.map((d) => `<section><h2>${day(d)}</h2><ul class="changes">${kept.filter((c) => c.day === d).map((c) => { const p = c.id.split("/")[0], src = sourceOf(c), url = urlOf(c.id); return `<li class="p-${esc(p)}"><h3>${url ? `<a href="${esc(url)}">${esc(nameOf(c.id))}</a>` : esc(nameOf(c.id))}</h3><div><p><b>${WHAT[c.kind] ?? "Changed"}</b>${c.kind === "added" || c.kind === "removed" ? "." : `${c.path.includes("/") && !c.path.startsWith(`endings.${c.id}`) ? ` for ${esc(c.path.split("/").pop().split(".").filter((s) => s !== "amount").join("."))}` : ""}${c.before === undefined && c.kind === "dates" ? `: ${esc(val(c.after))}, newly announced or newly found.` : `: was ${esc(val(c.before))}, now ${esc(val(c.after))}.`}`}</p><p>${MEANS[c.kind] ?? ""}${cite(src)}</p></div></li>`; }).join("")}</ul></section>`).join("");
}
/** What stops and when, soonest first. */
export function endingHtml(all, planOf) {
  // Models that stop on one day, for the same reason, are one entry.
  const by = new Map(); for (const e of all) { const k = e.what === "model" ? JSON.stringify([e.on, e.stops_at, e.carried_by, e.company_suggests, e.but, e.source]) : JSON.stringify(e); by.set(k, [...(by.get(k) ?? []), e]); }
  const rows = [...by.values()].map((g) => ({ ...g[0], names: g.map((e) => modelName(e.name.split("/").pop())).join(", ") }));
  return `<ul class="ends">${rows.map((e) => { const plans = (e.carried_by ?? []); return `<li><b class="when">${day(e.on)}</b><div><h3>${esc(e.what === "model" ? e.names : e.what === "offer" ? e.name.replace(/\.$/, "") : e.name)}</h3><p>${e.what === "model" ? `${e.days_left < 0 ? "Stopped" : "Stops"} at ${esc(e.stops_at)}.` : e.what === "offer" ? `An offer on ${esc(e.stops_at)}${e.days_left < 0 ? ", now over" : ""}.` : `A ${esc(e.what)} on ${esc(e.stops_at)}.`}${plans.length ? ` Carried here by ${plans.map((p) => { const id = planOf(p); return id ? `<a href="/plans/${esc(id)}/">${esc(p)}</a>` : esc(p); }).join(", ")}.` : ""}${e.company_suggests ? ` The company suggests ${e.company_suggests.map((m) => esc(modelName(m.split("/").pop()))).join(" or ")}.` : ""}${e.but ? ` ${esc(e.but)}` : ""}${cite(e)}</p></div></li>`; }).join("")}</ul>`;
}

const SAYS = { yes: ["ready", "Yes"], once_set: ["settle", "Yes, after a check"], not_known: ["unsure", "Not clear"], no: ["no", "No"] };
/** My AI: what is paid for, what can be done with it, what is paid for twice and what is ending. The same answer as `routes mine`. */
export function myAiHtml(x) {
  const paid = x.by_use?.length ? `<h2>Paid by use</h2><p class="on-top">${esc(BY_USE)}</p><ul class="twice">${x.by_use.map((a) => `<li><b>${esc(a.name)}</b><p>${a.say.map(esc).join(" ") || "Its prices are the seller's own."}${a.page ? ` <a href="${esc(a.page)}" rel="noopener noreferrer">Their page</a>` : ""}</p></li>`).join("")}</ul>` : "";
  if (!x.plans?.length) return paid || `<p class="answer" role="status">${esc(x.answer)}</p>`;
  const q = (id) => x.can.find((c) => c.id === id), why = (w) => `<li><b>${esc(w.name)}</b> ${w.in ? `In ${esc(w.in)}. ` : ""}${w.answer !== "yes" || !w.in ? w.say ? `${esc(w.say)} ` : "" : ""}${w.answer === "once_set" && w.settle ? w.settle.map((s) => `${esc(s.say)}${s.where ? ` <small>${esc(s.where)}.</small>` : ""}`).join(" ") : ""}${cite(w)}</li>`;
  const ask = (c) => `<section class="can"><h3>${esc(c.ask)}</h3><div><ul class="ways">${c.ways.map((w) => `<li class="${SAYS[w.answer][0]}"><span>${esc(w.name)}</span><i aria-hidden="true"></i><em>${c.id === "private" && w.answer === "once_set" ? "Only if you opt out" : SAYS[w.answer][1]}</em></li>`).join("")}</ul><details><summary>Why${c.ways.some((w) => w.answer === "once_set") ? ", and what to check" : ""}</summary><ul class="whys">${c.ways.map(why).join("")}</ul></details></div></section>`;
  const names = (l, n) => `${l.slice(0, n).map((m) => esc(modelName(m.split("/").pop()))).join(", ")}${l.length > n ? "" : ""}`;
  return `<div class="sum" role="status"><p><b>${x.cost.month ? `${x.cost.at_least && !x.cost.not_counted.length ? "From " : ""}$${esc(x.cost.month)}` : "Not known"}</b> a month at list price, before tax${x.cost.not_counted.length ? `, not counting ${esc(x.cost.not_counted.join(" and "))}` : ""}</p>${x.models.count ? `<p><b>${x.models.count}</b> model${x.models.count === 1 ? "" : "s"} held for ${x.plans.length === 1 ? "it" : "them"}, from ${x.models.makers.length} maker${x.models.makers.length === 1 ? "" : "s"}</p>` : "<p>Which models it has isn't known here yet.</p>"}</div>${paid}${x.warning ? '<p class="warn">A company has changed a page that some of this rests on. Those answers are held back until it is read again.</p>' : ""}
${x.worth_knowing?.length ? `<h2>Worth knowing</h2><ul class="twice">${x.worth_knowing.slice(0, 6).map((a) => `<li><b>${esc(a.name)}</b><p>${esc(a.say.startsWith(`${a.name}: `) ? a.say.slice(a.name.length + 2) : a.say)}${a.do ? ` ${esc(a.do)}` : ""}${a.source ? cite(a) : ""}</p></li>`).join("")}</ul>` : ""}<h2>In everyday use</h2>${["private", "work", "share", "no_extra"].map((id) => ask(q(id))).join("")}
<h2>With an agent, or a program of your own</h2>${["agent", "overnight", "own_program"].map((id) => ask(q(id))).join("")}
${x.twice.length ? `<h2>Paid for more than once</h2><ul class="twice">${x.twice.slice(0, 6).map((t) => `<li><b>${esc(t.names[0])} and ${esc(t.names[1])}</b><p>${esc(t.say)} ${t.shared > Math.min(5, t.models.length) ? "They include" : "They are"} ${names(t.models, 5)}.</p></li>`).join("")}</ul>` : ""}
${x.changed?.length ? `<h2>What has changed</h2><ul class="twice">${x.changed.slice(0, 6).map((c) => `<li><b>${day(c.day)}</b><p>${esc(c.name)}: ${esc(c.say)}</p></li>`).join("")}</ul>` : ""}
${x.ending?.length ? `<h2>What is ending</h2><ul class="twice">${x.ending.slice(0, 5).map((e) => `<li><b>${day(e.on)}</b><p>${esc(e.what === "model" ? modelName(e.name.split("/").pop()) : e.name.replace(/\.$/, ""))}, at ${esc(e.stops_at)}.${cite(e)}</p></li>`).join("")}</ul>` : ""}`;
}
