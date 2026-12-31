// What makes the pages answer. The engine and the registry load only when something needs them; no question leaves the page.
import { useHtml, wayHtml, ways, likeHtml, sideHtml, endingHtml, myAiHtml, esc, TRAIT } from "./view.js";
const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
let engine; const load = () => engine ??= (async () => { const [{ Routes, affected }, tools, { tierName }, r, credits] = await Promise.all([import("./engine/index.js"), import("./engine/tools.js"), import("./engine/alternatives.js"), fetch("/v2/registry.json").then((x) => x.json()), fetch("/v2/credits.json").then((x) => x.json()).catch(() => undefined)]); const make = (reg) => { const routes = new Routes(reg); if (credits) routes.credits = credits; return (n, a) => tools.runTool(routes, n, a); }; return { r, tierName, affected, make, TOOLS: tools.TOOLS, ask: make(r), tiers: r.plans.flatMap((p) => p.tiers.map((t) => ({ id: t.id, plan: p.id, name: tierName(p, t) }))).sort((a, b) => a.name.localeCompare(b.name)) }; })();
const say = (s) => { const t = $("#toast"); t.textContent = s; clearTimeout(say.t); say.t = setTimeout(() => { t.textContent = ""; }, 1800); };
const copy = (s) => navigator.clipboard.writeText(s).then(() => say("Copied"), () => say("Copying isn't allowed here. Select the words instead."));
const json = (v) => JSON.stringify(v, null, 2);
const data = (name, args, out) => `<details class="data"><summary>See the request and the answer as data</summary><p class="cap">Request <button type="button" class="copy" data-text="${esc(json({ name, arguments: args }))}">Copy</button></p><pre tabindex="0">${esc(json({ name, arguments: args }))}</pre><p class="cap">Answer</p><pre tabindex="0">${esc(json(out))}</pre></details>`;
const query = new URLSearchParams(location.search), pick = (v, w, on) => `<option value="${esc(v)}"${on ? " selected" : ""}>${esc(w)}</option>`;
const APPS = [["custom", "my own program"], ["opencode", "OpenCode"], ["claude-code", "Claude Code"], ["codex", "Codex"], ["grok-build", "Grok Build"], ["antigravity", "Antigravity"]];
/** A select as wide as the words it shows, so the sentence reads as one. */
const fit = (s) => { const c = fit.c ??= document.createElement("canvas").getContext("2d"), t = s.tagName === "SELECT" ? s.selectedOptions[0]?.text ?? "" : s.value || s.placeholder; { const g = getComputedStyle(s); c.font = `${g.fontWeight} ${g.fontSize} ${g.fontFamily}`; } s.style.width = `${Math.ceil(c.measureText(t).width + parseFloat(getComputedStyle(s).paddingLeft) * 2) + 6}px`; };

document.fonts?.ready.then(() => $$(".sentence select,.sentence input:not([type=checkbox])").forEach(fit));

// The three moments. The third changes a copy of the registry in this page, and says so.
const MOMENTS = {
  before: { words: "Each line is a way in. It runs until something stops it. Pick one to see what it needs.", model: "glm-5.4", application: "opencode", unattended: "no", business: "no", noExtra: "yes", owned: ["opencode-go-plus"] },
  limit: { words: "OpenCode Go Plus has run out halfway through. Its lines stop. What else could carry on, without spending more?", model: "glm-5.4", application: "opencode", unattended: "no", business: "no", noExtra: "yes", owned: ["opencode-go-plus", "ollama-pro"], used: ["opencode-go-plus"] },
  change: { words: "A nightly job runs on Vercel Token Pass, set up and tested. Make Vercel change its rules, and see what happens to the job.", model: "glm-5.4", application: "custom", unattended: "yes", business: "yes", noExtra: "yes", owned: ["vercel-token-pass-plus"], met: ["plan:vercel-pro", "set:vercel-token-pass-only", "connected:vercel-token-pass/restricted-key"], chosen: "vercel-token-pass/restricted-key", rule: true },
};

async function check(el) {
  const E = await load(), { r, tiers } = E, d = el.dataset, home = d.moments === "yes", yn = (v) => v === "yes" ? "yes" : "no", known = Object.keys(r.carriers);
  const st = { model: query.get("model") ?? d.model, application: d.application, unattended: yn(d.unattended), business: yn(d.business), noExtra: yn(d.noExtra), only: d.ownedOnly === "yes", mine: new Set((d.owned ?? "").split(",").filter(Boolean)), used: new Set(), met: new Set(), not: new Set(), chosen: "", moment: home && !query.get("model") ? "before" : "", changed: false };
  let ask = E.ask;
  const set = (m) => { const x = MOMENTS[m]; Object.assign(st, { model: x.model, application: x.application, unattended: x.unattended, business: x.business, noExtra: x.noExtra, mine: new Set(x.owned), used: new Set(x.used), met: new Set(x.met), not: new Set(), chosen: x.chosen ?? "", moment: m, changed: false, only: false }); ask = E.ask; };
  if (st.moment) set(st.moment);
  const frame = () => {
    el.innerHTML = `${home ? `<div class="moments" role="group" aria-label="When it's asked">${[["before", "Before a job"], ["limit", "At a limit"], ["change", "When things change"]].map(([k, w]) => `<button type="button" data-moment="${k}" aria-pressed="${st.moment === k}">${w}</button>`).join("")}</div><p class="moment"></p>` : ""}
<form class="sentence cmd"><label><span class="hide">Model</span><span class="ps">$</span> routes <input name="model" list="models" value="${esc(st.model)}" autocomplete="off" spellcheck="false" size="8"></label> <label>in <select name="application" aria-label="Which program">${APPS.map(([v, w]) => pick(v, w, v === st.application)).join("")}</select></label> <select name="unattended" aria-label="Is somebody there">${pick("no", "with me there", st.unattended === "no")}${pick("yes", "with nobody there", st.unattended === "yes")}</select> <select name="business" aria-label="Personal or business">${pick("no", "for myself", st.business === "no")}${pick("yes", "for a business", st.business === "yes")}</select> <select name="noExtra" aria-label="Extra spending">${pick("yes", "never spending extra", st.noExtra === "yes")}${pick("no", "and may spend extra", st.noExtra === "no")}</select><span class="pay"><span class="ps">$</span> routes mine <span class="mine"></span> <select name="add" aria-label="Add a plan you pay for"></select></span> <label class="only"><input type="checkbox" name="only"${st.only ? " checked" : ""}> Show only what I pay for</label><datalist id="models">${known.map((m) => `<option value="${esc(m.split("/").pop())}">`).join("")}</datalist></form><div class="out"></div>`;
    draw();
  };
  const draw = () => {
    const f = $("form", el), out = $(".out", el), nm = (id) => tiers.find((t) => t.id === id)?.name ?? id;
    $(".mine", el).innerHTML = [...st.mine].map((id) => `<button type="button" data-drop="${esc(id)}" aria-label="Take out ${esc(nm(id))}" title="Take out">${esc(nm(id))}${st.used.has(id) ? " (run out)" : ""}</button>`).map((b, i, all) => `<span>${b}${i < all.length - 1 ? ", " : ""}</span>`).join("");
    f.add.innerHTML = `${pick("", st.mine.size ? "add another" : "add a plan you pay for")}${tiers.filter((t) => !st.mine.has(t.id)).map((t) => pick(t.id, t.name)).join("")}`; $$("select,input:not([type=checkbox])", f).forEach(fit);
    if (home) { $$("[data-moment]", el).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.moment === st.moment))); const m = MOMENTS[st.moment], p = $(".moment", el); p.innerHTML = m ? `${esc(m.words)}${m.rule ? ` <button type="button" class="act" data-rule>${st.changed ? "Put the rule back" : "Vercel stops unattended use"}</button>` : ""}` : ""; }
    if (st.only && !st.mine.size) { out.innerHTML = '<p class="answer" role="status">Add a plan you pay for, or show every plan.</p>'; return; }
    const args = { model: st.model, application: st.application, unattended: st.unattended === "yes", business: st.business === "yes", no_extra_spend: st.noExtra === "yes", ...(st.mine.size ? { owned_tiers: [...st.mine] } : {}), ...(st.used.size ? { used_up: [...st.used] } : {}), ...(st.only ? { only_owned: true } : {}), ...(st.met.size ? { conditions_met: [...st.met] } : {}), ...(st.not.size ? { conditions_not_met: [...st.not] } : {}) };
    const x = ask("check_use", args).result, open = $("details.data", out)?.open, was = new Map($$(".map li:has(>[data-way])", out).map((l) => [$("[data-way]", l).dataset.way, l.className]));
    out.innerHTML = `${st.changed ? '<p class="made-up"><b>Made up, to show it.</b> Vercel hasn\'t done this. One of your jobs is touched: the nightly job stops, and its owner is asked. Nothing is moved without a yes.</p>' : ""}${useHtml(x, st.model.split("/").pop(), st.chosen, true, args)}${st.met.size + st.not.size && !MOMENTS[st.moment]?.met ? '<p><button type="button" class="act" data-undo>Forget my answers</button></p>' : ""}${data("check_use", args, x)}`;
    if (open) $("details.data", out).open = true; st.last = x; place();
    // A line whose answer has changed is seen to move from where it was to where it stops now.
    const moved = $$(".map li:has(>[data-way])", out).filter((l) => was.has($("[data-way]", l).dataset.way) && was.get($("[data-way]", l).dataset.way) !== l.className); const to = moved.map((l) => l.className); moved.forEach((l) => { l.className = was.get($("[data-way]", l).dataset.way); }); if (moved.length) { void out.offsetWidth; moved.forEach((l, i) => { l.className = to[i]; }); }
  };
  /** The way that was picked opens under its own line. */
  const place = () => { const p = $(".picked", el), b = $('[data-way][aria-pressed="true"]', el); if (p && b) b.closest("li").append(p); };
  el.addEventListener("submit", (e) => { e.preventDefault(); draw(); });
  el.addEventListener("change", (e) => { const { name, value, checked } = e.target; if (name === "add") { if (value) st.mine.add(value); } else if (name === "only") st.only = checked; else st[name] = value.trim(); if (name === "model") st.chosen = ""; if (st.changed || name !== "only") { ask = E.ask; st.changed = false; st.moment = ""; } draw(); });
  el.addEventListener("input", (e) => { if (e.target.name === "model") fit(e.target); });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || b.classList.contains("copy")) return; const { yes, no, drop, moment, way } = b.dataset;
    if (way) { st.chosen = way; $$("[data-way]", el).forEach((q) => q.setAttribute("aria-pressed", String(q === b))); const p = $(".picked", el); p.innerHTML = wayHtml(ways(st.last).find((z) => z.id === way)); place(); return; }
    st.chosen = $('[data-way][aria-pressed="true"]', el)?.dataset.way ?? st.chosen;
    if (yes) { st.met.add(yes); st.not.delete(yes); } else if (no) { st.not.add(no); st.met.delete(no); } else if (drop) { st.mine.delete(drop); st.used.delete(drop); st.moment = ""; } else if (moment) { set(moment); return frame(); } else if ("undo" in b.dataset) { st.met.clear(); st.not.clear(); }
    else if ("rule" in b.dataset) { st.changed = !st.changed; if (st.changed) { const c = structuredClone(r); c.plans.find((p) => p.id === "vercel-token-pass").rules.unattended = { is: "no", text: "Made up for this page: no longer allowed with nobody there." }; ask = E.make(c); } else ask = E.ask; } else return;
    draw(); if (yes || no) ($('[data-way][aria-pressed="true"]', el))?.focus({ preventScroll: true });
  });
  frame();
}
async function like(el) {
  const { ask, tiers } = await load(), d = el.dataset, keep = (d.keep ?? "").split(",");
  el.innerHTML = `<form class="sentence"><label>I like <select name="to">${tiers.map((t) => pick(t.id, t.name, t.id === (query.get("a") ?? d.like))).join("")}</select></label>. <label>I'd pay up to $<input name="most" inputmode="decimal" value="${esc(d.most)}" aria-label="Most a month, in dollars"></label> a month.<fieldset><legend>It must have</legend>${Object.entries(TRAIT).map(([k, w]) => `<label><input type="checkbox" name="keep" value="${k}"${keep.includes(k) ? " checked" : ""}> ${w}</label>`).join("")}</fieldset></form><div class="out"></div>`;
  const f = $("form", el), draw = () => { $$("select,[name=most]", f).forEach(fit); const k = $$("[name=keep]:checked", f).map((x) => x.value), n = Number(f.most.value), args = { to: f.to.value, ...(k.length ? { keep: k } : {}), ...(f.most.value.trim() !== "" && n >= 0 ? { most_usd_a_month: n } : {}) }, x = ask("find_alternatives", args).result; $(".out", el).innerHTML = likeHtml({ ...x, reference_name: tiers.find((t) => t.id === f.to.value).name }) + data("find_alternatives", args, x); };
  f.onsubmit = (e) => { e.preventDefault(); draw(); }; f.onchange = draw; draw();
}
/** My AI: plans are ticked, and the engine answers here. What is ticked is kept in this browser and sent nowhere. */
async function mine(el) {
  const out = $(".out", el), form = $("form", el), bar = $(".mybar", el), example = out.innerHTML, KEY = "routes-my-ai", boxes = $$("[name=plan],[name=account]", form); let E;
  const chosen = () => boxes.filter((b) => b.checked).map((b) => b.value), split = (l) => ({ tiers: l.filter((v) => !v.startsWith("by:")), accounts: l.filter((v) => v.startsWith("by:")).map((v) => v.slice(3)) }), draw = async (focus) => {
    const ids = chosen(); try { if (ids.length) localStorage.setItem(KEY, JSON.stringify(ids)); else localStorage.removeItem(KEY); } catch { /* then only for this visit */ }
    el.classList.toggle("own", ids.length > 0); $(".clear", el).hidden = !ids.length; if (!ids.length) { bar.hidden = true; out.innerHTML = example; return; }
    E ??= await load(); if (ids.join() !== chosen().join()) return; const open = new Set($$(".can details[open]", out).map((d) => d.closest(".can").firstChild.textContent)), of = split(ids), args = { owned_tiers: of.tiers, ...(of.accounts.length ? { accounts: of.accounts } : {}) }, x = E.ask("my_ai", args).result;
    out.innerHTML = myAiHtml(x) + data("my_ai", args, x); $$(".can", out).forEach((c) => { if (open.has(c.firstChild.textContent)) $("details", c).open = true; }); bar.hidden = false; $("span", bar).textContent = of.accounts.length ? x.plans.length ? `$${x.cost.month} a month, plus use` : "Paid by use" : `${x.plans.length} plan${x.plans.length === 1 ? "" : "s"}, $${x.cost.month} a month`; which();
  };
  // One size of a plan at a time: another takes its place, and the same one again takes it off.
  form.addEventListener("change", (e) => { const b = e.target; if (b.name !== "plan" && b.name !== "account") return; if (b.checked && b.name === "plan") boxes.forEach((o) => { if (o !== b && o.dataset.of === b.dataset.of) o.checked = false; }); draw(); });
  form.addEventListener("submit", (e) => e.preventDefault()); $(".clear", el).onclick = () => { boxes.forEach((b) => { b.checked = false; }); draw(); boxes[0].focus(); };
  const pickOne = $("[name=has]", el), told = $(".has", el), which = async () => { const m = pickOne.value.trim(); if (m.length < 3) { told.textContent = ""; return; } E ??= await load(); const ids = split(chosen()).tiers, x = E.ask("can_i_use", { model: m, business: false, ...(ids.length ? { owned_tiers: ids } : {}) }).result; told.textContent = x.answer; };
  pickOne.oninput = () => { clearTimeout(which.t); which.t = setTimeout(which, 250); };
  try { const had = JSON.parse(localStorage.getItem(KEY) ?? "[]"); if (Array.isArray(had)) boxes.forEach((b) => { b.checked = had.includes(b.value); }); const more = $(".by-use details", el); if (more && $("input:checked", more)) more.open = true; } catch { /* nothing kept */ }
  if (chosen().length) await draw(); else boxes.forEach((b) => { b.checked = false; });
}
async function side(el) {
  const { ask, tiers } = await load(), has = (v) => tiers.some((t) => t.id === v) && v, a = has(query.get("a")) || el.dataset.a, b = has(query.get("b")) || el.dataset.b;
  el.innerHTML = `<form class="sentence"><label>Set <select name="a">${tiers.map((t) => pick(t.id, t.name, t.id === a)).join("")}</select></label> <label>beside <select name="b">${tiers.map((t) => pick(t.id, t.name, t.id === b)).join("")}</select></label>.</form><div class="out"></div>`;
  const f = $("form", el), draw = () => { $$("select", f).forEach(fit); const args = { a: f.a.value, b: f.b.value }, x = ask("compare_tiers", args).result, of = (v) => tiers.find((t) => t.id === v); $(".out", el).innerHTML = sideHtml(x, of(args.a), of(args.b)) + data("compare_tiers", args, x); };
  f.onsubmit = (e) => e.preventDefault(); f.onchange = () => { history.replaceState(null, "", `?a=${f.a.value}&b=${f.b.value}`); draw(); }; draw();
}
async function play(el) {
  const { ask, TOOLS } = await load(), samples = JSON.parse($("#samples").textContent), which = () => { const h = location.hash.slice(1); return samples[h] ? h : "check_use"; };
  el.innerHTML = `<div class="panes"><section><label>Question <select name="tool">${TOOLS.map((t) => pick(t.name, t.name)).join("")}</select></label><p class="about"></p><label>What to send, as JSON<textarea name="args" spellcheck="false" autocapitalize="off"></textarea></label><p><button type="button" class="do go">Ask</button> <button type="button" class="act again">Put the example back</button></p></section><section><p class="answer" role="status"></p><pre class="res" tabindex="0"></pre><p><button type="button" class="copy whole">Copy the answer</button></p></section></div>`;
  const tool = $("[name=tool]", el), args = $("textarea", el), go = () => { let x; try { x = ask(tool.value, JSON.parse(args.value)).result; } catch (e) { x = { answer: e instanceof SyntaxError ? "That isn't valid JSON. Check the quotes and commas." : "That couldn't be answered. Put the example back." }; } $(".answer", el).textContent = x.answer; $(".res", el).textContent = json(x); }, set = () => { tool.value = which(); $(".about", el).innerHTML = `${esc(TOOLS.find((t) => t.name === tool.value).description)} <a href="/docs/${tool.value}/">Reference</a>`; args.value = json(samples[tool.value]); go(); };
  tool.onchange = () => { location.hash = tool.value; }; addEventListener("hashchange", set); $(".go", el).onclick = go; $(".again", el).onclick = set; $(".whole", el).onclick = () => copy($(".res", el).textContent); set();
}
/** A live check far down a page waits until somebody is near it, so a phone doesn't fetch the engine for nothing. */
const near = (el, q, go) => { if (q !== ".try-check" || query.get("model") || el.getBoundingClientRect().top < innerHeight) return go(); const o = new IntersectionObserver((all) => { if (all.some((e) => e.isIntersecting)) { o.disconnect(); go(); } }, { rootMargin: "500px" }); o.observe(el); };
const failed = (el) => (e) => { console.error(e); el.insertAdjacentHTML("beforeend", '<p class="warn">The engine didn\'t load, so this can\'t answer just now. The rest of the page is still good.</p>'); };
for (const [q, f] of [[".try-check", check], [".try-like", like], [".try-side", side], [".try-play", play], [".try-mine", mine]]) for (const el of $$(q)) near(el, q, () => f(el).catch(failed(el)));

// The Connect page: each list makes one line, for exactly the tools that are ticked
$$(".join").forEach((f) => { const at = document.getElementById(f.dataset.line), draw = () => { const l = $$("input:checked", f).map((x) => x.value), t = l.length ? f.dataset.some + l.map((x) => f.dataset.each + x).join("") : f.dataset.none; $("code", at).textContent = t || "Tick one"; $("button", at).dataset.text = t; $("button", at).disabled = !t; }; f.addEventListener("change", draw); draw(); });

// Tabs: a click or an arrow key. Home and End go to the ends.
$$("[role=tablist]").forEach((list) => { const all = $$("[role=tab]", list), go = (t, focus) => { all.forEach((x) => { const on = x === t; x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute("aria-controls")).hidden = !on; }); if (focus) t.focus(); }; list.addEventListener("click", (e) => { const t = e.target.closest("[role=tab]"); if (t) go(t); }); list.addEventListener("keydown", (e) => { const i = all.indexOf(document.activeElement), to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key]; if (to === undefined || i < 0) return; e.preventDefault(); go(all[(to + all.length) % all.length], true); }); });
// The journey on the first page is drawn whole. It plays only when it's asked to.
const journey = $("#journey"); if (journey) $("#play").onclick = () => { journey.classList.remove("playing"); void journey.offsetWidth; journey.classList.add("playing"); clearTimeout(journey.t); journey.t = setTimeout(() => journey.classList.remove("playing"), 5600); };

// Run a request where it is written
$$("[data-run]").forEach((b) => { b.onclick = async () => { const { name, arguments: a } = JSON.parse(b.dataset.run), x = (await load()).ask(name, a).result, box = b.closest(".block"); $(".ran", box)?.remove(); box.insertAdjacentHTML("beforeend", `<div class="ran"><p class="answer" role="status">${esc(x.answer)}</p><pre tabindex="0">${esc(json(x))}</pre></div>`); }; });
// Facts that should have been read again by now say so, however old the page is
$$("[data-until]").forEach((e) => { if (e.dataset.until < new Date().toISOString().slice(0, 10)) e.insertAdjacentHTML("beforeend", ' <b class="old">Due to be read again</b>'); });
const filter = $("#filter"); if (filter) filter.oninput = () => { const q = filter.value.trim().toLowerCase(), q2 = q.replace(/^(glm|kimi|gpt|claude) /, "$1-"); let n = 0; $$("[data-find]").forEach((e) => { const hit = e.dataset.find.includes(q) || e.dataset.find.includes(q2); e.hidden = !hit; n += hit; }); $("#count").textContent = `${n} plan${n === 1 ? "" : "s"}`; $("#none").hidden = n > 0; };

// The list of models: only those with the words typed, and only the makers that still have one
const pickModel = $("#models-filter"); if (pickModel) { const draw = () => { const w = pickModel.value.trim().toLowerCase().split(/[\s-]+/).filter(Boolean); let n = 0; $$(".maker").forEach((g) => { let here = 0; g.classList.toggle("all", w.length > 0 || g.dataset.open === "yes"); $$("li", g).forEach((l) => { const hit = w.every((x) => l.dataset.find.includes(x)); l.hidden = !hit; here += hit; }); g.hidden = !here; n += here; }); $("#count").textContent = `${n} model${n === 1 ? "" : "s"}`; $("#none").hidden = n > 0; }; pickModel.oninput = draw; $$(".more").forEach((b) => { b.onclick = () => { const g = b.closest(".maker"); g.dataset.open = "yes"; g.classList.add("all"); $$("li a", g)[9]?.focus({ preventScroll: true }); }; }); draw(); }
// What is on this page: open beside the words where there is room, folded where there isn't
const toc = $(".toc details"); if (toc) { const wide = matchMedia("(min-width:1241px)"), set = () => { toc.open = wide.matches; }; set(); wide.addEventListener("change", set); toc.addEventListener("click", (e) => { if (e.target.closest("a") && !wide.matches) toc.open = false; }); }

// Search
const box = $("#popup"); let index;
async function search() {
  box.innerHTML = '<div class="query"><input type="search" id="q" placeholder="A plan, a model or a question" aria-label="Search Routes" autocomplete="off"><button type="button" data-close>Close</button></div><div id="hits" aria-live="polite"></div>'; box.showModal();
  const q = $("#q"), draw = () => { const w = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean), score = ([t, , , b]) => { const T = t.toLowerCase(), all = `${T} ${b}`; return !w.every((x) => all.includes(x)) ? 9 : T === w.join(" ") ? 0 : w.every((x) => T.includes(x)) ? 1 : 2; }; const hits = (index ?? []).map((x) => [score(x), x]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).slice(0, 20); $("#hits").innerHTML = hits.map(([, [t, g, u]]) => `<a href="${esc(u)}">${esc(t)}<small>${esc(g)}</small></a>`).join("") || "<p>Nothing found. Try a plan, a model or one word.</p>"; };
  q.oninput = draw; index ??= await fetch("/search.json").then((x) => x.json()).catch(() => []); draw();
}
box.onkeydown = (e) => { const a = $$("#hits a"), i = a.indexOf(document.activeElement); if (e.key === "Enter" && i < 0 && e.target.id === "q") a[0]?.click(); if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); (a[i + (e.key === "ArrowDown" ? 1 : -1)] ?? $("#q"))?.focus(); } };
$("#search").onclick = search; $("#theme").onclick = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; try { localStorage.setItem("theme", t); } catch { /* only for this page, then */ } };
$("#menu")?.addEventListener("click", () => { box.innerHTML = `<div class="query"><b>${esc($("#menu b").textContent)}</b><button type="button" data-close>Close</button></div><nav class="track">${$("aside nav").innerHTML}</nav>`; box.showModal(); $(".selected", box)?.scrollIntoView({ block: "center" }); });
addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (!box.open) search(); } });
addEventListener("click", (e) => { if (e.target === box || e.target.closest("[data-close]")) box.close(); const c = e.target.closest(".copy"); if (c?.dataset.text) copy(c.dataset.text); else if (c?.dataset.md) fetch(c.dataset.md).then((x) => x.text()).then(copy); });
