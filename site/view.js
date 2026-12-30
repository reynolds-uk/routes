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
export const money = (p) => p.amount === null || p.amount === undefined ? "Price not held" : `${p.currency === "USD" ? "$" : `${p.currency} `}${p.amount} a ${p.per}`;
export const cite = (f) => f?.source ? ` <span class="src">${/^https:/.test(f.source) ? link(f.source, "Source") : "Our own note"}${f.read ? `, read ${day(f.read)}` : ""}</span>` : "";
export const STATUS = { ready: "Ready", requires_configuration: "Allowed, if", uncertain: "Not certain", incompatible: "Ruled out" };
export const SPEND = { no: "Can't spend beyond the plan", yes: "Can spend beyond the plan", unless_set: "Can spend beyond the plan until a setting is made", unknown: "What it spends past the limit isn't known" };
export const TRAIT = { subscription: "A fixed monthly plan", "many-makers": "Several makers' models", "coding-tools": "Works in other coding tools", "own-software": "Your own software", "spending-stop": "Can be set never to spend extra", "usage-by-software": "Software can read what's left", "no-training": "Not used for training" };
const HAS = { yes: "yes", no: "no", varies: "it depends", not_known: "not known" };
const card = (r, live) => `<li class="card ${esc(r.status)}"><div class="top"><h4>${esc(r.name)}</h4><span class="badge">${STATUS[r.status]}</span></div>
<p class="muted">${esc(SPEND[r.may_spend_more])}. ${esc(r.tiers.some((t) => t.owned) ? "You pay for this." : `From ${r.tiers.map((t) => t.price.replace(/^USD /, "$")).slice(0, 1)}.`)}</p>
${(r.not_certain ?? []).map((n) => `<p>${esc(n.say)}${cite(n)}</p>`).join("")}
${r.status === "requires_configuration" ? `<ul class="asks">${(r.to_confirm ?? []).map((c) => `<li><span>${esc(c.ask)}${c.set ? `<small>Set ${esc(c.set)}. ${esc(c.where)}</small>` : ""}</span>${c.known_to_be_wrong ? "<b>Not yet</b>" : ""}${live ? `<span class="yn"><button type="button" data-yes="${esc(c.code)}">Yes</button><button type="button" data-no="${esc(c.code)}">No</button></span>` : ""}</li>`).join("")}</ul>` : ""}
<p class="more"><a href="/plans/${esc(r.route.split("/")[0])}/#${esc(r.route.split("/")[1])}">Rules and sources</a></p></li>`;
/** The answer to check_use, in words. */
export function useHtml(x, live = true) {
  if (x.found === false) return `<p class="answer">${esc(x.answer)}</p>`;
  const first = x.routes.slice(0, 4), rest = x.routes.slice(4);
  return `<p class="answer">${esc(x.answer)}</p>${x.warning ? `<p class="warn">${esc(x.warning)}</p>` : ""}${x.not_recognised ? `<p class="warn">Not matched to a plan: ${esc(x.not_recognised.join(", "))}</p>` : ""}
<ul class="cards">${first.map((r) => card(r, live)).join("")}</ul>${rest.length ? `<details class="fold"><summary>${rest.length} more</summary><ul class="cards">${rest.map((r) => card(r, live)).join("")}</ul></details>` : ""}
${x.ruled_out?.length ? `<details class="fold"><summary>${x.ruled_out.length} ruled out, and why</summary><ul class="why">${x.ruled_out.map((r) => `<li><code>${esc(r.route)}</code> ${r.because.map((b) => `${esc(b.say)}${cite(b)}`).join(" ")}</li>`).join("")}</ul></details>` : ""}`;
}
/** The answer to find_alternatives, in words. */
export function likeHtml(x) {
  if (x.found === false || !x.alternatives) return `<p class="answer">${esc(x.answer)}</p>`;
  return `<p class="answer">${esc(x.answer)}</p>${x.warning ? `<p class="warn">${esc(x.warning)}</p>` : ""}<ul class="cards">${x.alternatives.map((a) => `<li class="card"><div class="top"><h4><a href="/plans/${esc(a.plan)}/">${esc(a.name)}</a></h4><span class="badge">${a.models.shared} of the same models</span></div>
<p>${a.tiers.map((t) => `<b>${esc(t.price.replace(/^USD /, "$"))}</b>${t.owned ? " (you pay for this)" : ""}`).join(" &middot; ")}</p>
<p class="muted">${a.models.lost === undefined ? esc(a.models.say) : `You'd lose ${a.models.lost} and gain ${a.models.gained}.`}</p>
${Object.keys(a.differs).length ? `<ul class="diff">${Object.entries(a.differs).map(([k, v]) => `<li>${TRAIT[k]}: <b>${HAS[v.here]}</b> here, ${HAS[v.reference]} there</li>`).join("")}</ul>` : `<p class="muted">Nothing else held here differs.</p>`}
${a.not_known ? `<p class="muted">Not known: ${a.not_known.map((k) => TRAIT[k].toLowerCase()).join("; ")}.</p>` : ""}</li>`).join("")}</ul>
${x.ruled_out.length ? `<details class="fold"><summary>${x.ruled_out.length} tiers ruled out, and why</summary><ul class="why">${x.ruled_out.map((r) => `<li><code>${esc(r.tier)}</code> ${esc(r.because)}</li>`).join("")}</ul></details>` : ""}<p class="muted">${esc(x.performance)}</p>`;
}
