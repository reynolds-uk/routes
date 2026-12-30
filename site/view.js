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
export const money = (p) => p.amount === null || p.amount === undefined ? "Price not held" : `${p.currency === "USD" ? "$" : `${p.currency} `}${p.amount} a ${p.per}`;
export const cite = (f) => f?.source ? ` <span class="src">${/^https:/.test(f.source) ? link(f.source, "Source") : "Our own note"}${f.read ? `, read ${day(f.read)}` : ""}</span>` : "";
export const STATUS = { ready: "Ready", requires_configuration: "Setup needed", uncertain: "Not certain", incompatible: "Ruled out" };
export const SPEND = { no: "Can't spend beyond the plan", yes: "Can spend beyond the plan", unless_set: "Can spend beyond the plan until a setting is made", unknown: "What it spends past the limit isn't known" };
export const TRAIT = { subscription: "A fixed monthly plan", "many-makers": "Several makers' models", "coding-tools": "Works in other coding tools", "own-software": "Your own software", "spending-stop": "Can be set never to spend extra", "usage-by-software": "Software can read what's left", "no-training": "Not used for training" };
export const HAS = { yes: "Yes", no: "No", varies: "It depends", not_known: "Not known" };
/** Each plan keeps one colour, on every page. */
import { COLOURS } from "../src/colours.ts";
export { COLOURS };
export const colour = (plan) => COLOURS[plan] ?? "#687888";

const ABOUT = { own_software: "your own software", unattended: "unattended use", business: "business use", spending: "spending past the limit", model: "this model", tool: "this program" };
const list = (a) => [...new Set(a)].join(", ").replace(/, ([^,]*)$/, " and $1");
/** The questions a job must pass, in order. A line runs as far as the first it doesn't. */
const STOP = { route: 0, model: 0, plan: 0, tool: 1, own_software: 1, unattended: 2, business: 3, spending: 4, allowance: 4 };
const reach = (state, why) => state === "ready" ? 6 : state === "if" || state === "stopped" ? 5 : Math.min(...why.map((w) => STOP[w.about] ?? 0));
/** One line on the map for each way in, always in the same order, so a change moves the line and not the page. */
export function ways(x) {
  const [name, sub] = [(n) => n.split(": ")[0], (n) => n.split(": ").slice(1).join(": ")], plan = (r) => r.route.split("/")[0];
  const live = (x.routes ?? []).map((r) => {
    const wrong = (r.to_confirm ?? []).filter((c) => c.known_to_be_wrong), n = (r.to_confirm ?? []).length, why = r.not_certain?.[0]?.why, about = list((r.not_certain ?? []).map((u) => ABOUT[u.about] ?? u.about));
    const state = r.status === "ready" ? "ready" : r.status === "uncertain" ? "maybe" : wrong.length ? "stopped" : "if";
    const label = state === "ready" ? "Ready" : state === "stopped" ? wrong[0].code.startsWith("allowance:") ? "Nothing left until it starts again" : wrong[0].set ? `Set ${wrong[0].set.replace(/ \(.*?\)/, "")}` : wrong[0].code.startsWith("own:") ? "You don't pay for this" : "Not connected yet" : state === "if" ? `${n} thing${n > 1 ? "s" : ""} to settle` : { ending: "Leaving: ", page_changed: "Page changed: ", not_said: "Silent on ", not_checked: "Not checked: ", old: "Due to be read again: ", conflict: "Sources disagree on ", secondhand: "Only second-hand on " }[why] + about;
    return { id: r.route, plan: plan(r), name: name(r.name), sub: sub(r.name), state, label, stop: reach(state, r.not_certain ?? []), owned: r.tiers.some((t) => t.owned), r };
  });
  const out = (x.ruled_out ?? []).map((r) => { const w = r.because[0]; return { id: r.route, plan: plan(r), name: name(r.name), sub: sub(r.name), state: "no", stop: reach("no", r.because), owned: !!r.owned, r, label: w.why === "used_up" ? "Nothing left until it starts again" : w.why === "not_owned" ? "You don't pay for this" : w.why === "ended" ? w.about === "model" ? "Has left this plan" : "This has ended" : w.why === "spends" ? "Goes on to spend more" : `Not for ${list(r.because.map((b) => ABOUT[b.about] ?? b.about))}` }; });
  return [...live, ...out].sort((a, b) => a.name.localeCompare(b.name) || a.sub.localeCompare(b.sub));
}
const CAPS = { glm: "GLM", gpt: "GPT", oss: "OSS", deepseek: "DeepSeek", minimax: "MiniMax", mimo: "MiMo", longcat: "LongCat" };
/** glm-5.4 -> GLM 5.4 */
export const modelName = (m) => m.split("-").map((w) => CAPS[w.toLowerCase()] ?? w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
const APP = { opencode: "OpenCode", "claude-code": "Claude Code", codex: "Codex", cursor: "Cursor", custom: "Your own program" };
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
  const most = Math.max(1, ...x.by_model.flatMap((m) => [m.a ?? 0, m.b ?? 0])), bar = (n, p) => n === undefined ? "<td>Not held</td>" : `<td class="p-${esc(p)}"><span class="len"><svg width="100%" height="5" aria-hidden="true"><rect width="${Math.max(1, n / most * 100)}%" height="5" fill="${colour(p)}"/></svg></span>$${n}</td>`;
  const row = (w, a, b) => `<tr><th scope="row">${w}</th><td>${a}</td><td>${b}</td></tr>`, m = x.models, same = Object.keys(TRAIT).filter((k) => x.traits.a[k] === x.traits.b[k]).map((k) => `${TRAIT[k].charAt(0).toLowerCase()}${TRAIT[k].slice(1)}, ${HAS[x.traits.a[k]].toLowerCase()}`);
  return `<p class="answer" role="status">${esc(B.name)} costs ${x.price_times ? x.price_times === 1 ? "the same as" : `${part(x.price_times)}${x.price_times < 1 ? " the price of" : " as much as"}` : "an amount that can't be set against"} ${esc(A.name)}. ${esc(allowanceWords(x.allowance_b_against_a, A.name))}</p>${note(x)}
<div class="scroll"><table class="side"><thead><tr><td></td><th scope="col" class="p-${esc(A.plan)}">${esc(A.name)}</th><th scope="col" class="p-${esc(B.plan)}">${esc(B.name)}</th></tr></thead><tbody>${row("Price", esc(dollars(x.a.price)), esc(dollars(x.b.price)))}${row("Models both carry", m.shared, m.shared)}${row("Models only here", m.only_a ?? "Not known", m.only_b ?? "Not known")}${Object.keys(TRAIT).filter((k) => x.traits.a[k] !== x.traits.b[k]).map((k) => row(TRAIT[k], HAS[x.traits.a[k]], HAS[x.traits.b[k]])).join("")}</tbody></table></div>${same.length ? `<p>The same on both: ${same.join("; ")}.</p>` : ""}
${x.by_model.length ? `<h2>What each gives, by model</h2><p>What you'd get in a month if you used only that model, at its list price.</p><div class="scroll"><table class="side amounts"><thead><tr><th scope="col">Model</th><th scope="col">${esc(A.name)}</th><th scope="col">${esc(B.name)}</th></tr></thead><tbody>${x.by_model.map((r) => `<tr><th scope="row">${esc(r.model.split("/").pop())}</th>${bar(r.a, A.plan)}${bar(r.b, B.plan)}</tr>`).join("")}</tbody></table></div>` : `<p>Neither has allowances held by model, so how much each gives can't be set side by side.</p>`}`;
}
const WHAT = { price: "The price", allowance: "How much you get", models: "The models", rules: "What is allowed", connect: "How to connect", spending: "What happens at the limit", offers: "An offer", dates: "The day it starts or stops", words: "The wording", added: "Added", removed: "Gone" };
const MEANS = { price: "Compare it again with what you pay.", allowance: "A job may reach its limit sooner or later than before.", models: "Check any job that uses the model.", rules: "Check any job on this plan again before it runs.", connect: "Check where the key goes before using it.", spending: "Check the setting that stops extra spending.", dates: "Look at the dates before relying on it.", removed: "Move any job that used it.", added: "A new way in to consider.", offers: "It may change what you get for now." };
const val = (v) => v === undefined || v === null ? "nothing" : typeof v === "object" ? "changed" : String(v).replaceAll("_", " ");
/** What changed, newest first: what it was, what it is, why it matters, and where to read it. */
export function changesHtml(changes, nameOf, sourceOf) {
  const kept = changes.filter((c) => c.kind !== "words"), days = [...new Set(kept.map((c) => c.day))].sort().reverse();
  return days.map((d) => `<section><h2>${day(d)}</h2><ul class="changes">${kept.filter((c) => c.day === d).map((c) => { const p = c.id.split("/")[0], src = sourceOf(c); return `<li class="p-${esc(p)}"><h3><a href="/plans/${esc(p)}/">${esc(nameOf(c.id))}</a></h3><div><p><b>${WHAT[c.kind] ?? "Changed"}</b>${c.kind === "added" || c.kind === "removed" ? "." : `${c.path.includes("zhipuai/") || c.path.includes("/") ? ` for ${esc(c.path.split("/").pop().split(".").filter((s) => s !== "amount").join("."))}` : ""}: was ${esc(val(c.before))}, now ${esc(val(c.after))}.`}</p><p>${MEANS[c.kind] ?? ""}${cite(src)}</p></div></li>`; }).join("")}</ul></section>`).join("");
}
/** What stops and when, soonest first. */
export function endingHtml(all, planOf) {
  // Models that stop on one day, for the same reason, are one entry.
  const by = new Map(); for (const e of all) { const k = e.what === "model" ? JSON.stringify([e.on, e.stops_at, e.carried_by, e.company_suggests, e.but, e.source]) : JSON.stringify(e); by.set(k, [...(by.get(k) ?? []), e]); }
  const rows = [...by.values()].map((g) => ({ ...g[0], names: g.map((e) => modelName(e.name.split("/").pop())).join(", ") }));
  return `<ul class="ends">${rows.map((e) => { const plans = (e.carried_by ?? []); return `<li><b class="when">${day(e.on)}</b><div><h3>${esc(e.what === "model" ? e.names : e.what === "offer" ? e.name.replace(/\.$/, "") : e.name)}</h3><p>${e.what === "model" ? `Stops at ${esc(e.stops_at)}.` : e.what === "offer" ? `An offer on ${esc(e.stops_at)}.` : `A ${esc(e.what)} on ${esc(e.stops_at)}.`}${plans.length ? ` Carried here by ${plans.map((p) => { const id = planOf(p); return id ? `<a href="/plans/${esc(id)}/">${esc(p)}</a>` : esc(p); }).join(", ")}.` : ""}${e.company_suggests ? ` The company suggests ${e.company_suggests.map((m) => esc(modelName(m.split("/").pop()))).join(" or ")}.` : ""}${e.but ? ` ${esc(e.but)}` : ""}${cite(e)}</p></div></li>`; }).join("")}</ul>`;
}
