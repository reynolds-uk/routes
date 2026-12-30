// What makes the pages answer. The engine and the registry load only when something needs them; no question leaves the page.
import { useHtml, likeHtml, esc, TRAIT } from "./view.js";
const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
let engine; const load = () => engine ??= (async () => { const [{ Routes }, tools, { tierName }, r] = await Promise.all([import("./engine/index.js"), import("./engine/tools.js"), import("./engine/alternatives.js"), fetch("/v2/registry.json").then((x) => x.json())]); const routes = new Routes(r); return { r, tierName, TOOLS: tools.TOOLS, ask: (n, a) => tools.runTool(routes, n, a) }; })();
const say = (s) => { const t = $("#toast"); t.textContent = s; clearTimeout(say.t); say.t = setTimeout(() => { t.textContent = ""; }, 1800); };
const copy = (s) => navigator.clipboard.writeText(s).then(() => say("Copied"), () => say("Copying isn't allowed here. Select the words instead."));
const json = (v) => JSON.stringify(v, null, 2);

const APPS = [["custom", "My own program"], ["opencode", "OpenCode"], ["claude-code", "Claude Code"], ["codex", "Codex"], ["cursor", "Cursor"]];
const allTiers = (e) => e.r.plans.flatMap((p) => p.tiers.map((t) => ({ id: t.id, name: e.tierName(p, t) })));
const data = (name, args, out) => `<details class="fold data"><summary>The same, as data</summary><div class="cap">Request <button type="button" class="copy" data-text="${esc(json({ name, arguments: args }))}">Copy</button></div><pre tabindex="0">${esc(json({ name, arguments: args }))}</pre><div class="cap">Answer</div><pre tabindex="0">${esc(json(out))}</pre></details>`;

async function check(el) {
  const e0 = await load(), { r, ask } = e0, d = el.dataset, on = (k) => d[k] === "yes", met = new Set(), not = new Set(), mine = new Set((d.owned ?? "").split(",").filter(Boolean)), tiers = allTiers(e0), n = check.n = (check.n ?? 0) + 1;
  el.innerHTML = `<form class="ask"><div class="fields"><label>Model<input name="model" list="models${n}" value="${esc(d.model)}" autocomplete="off" spellcheck="false"></label><datalist id="models${n}">${Object.keys(r.carriers).map((m) => `<option value="${esc(m.split("/").pop())}">`).join("")}</datalist>
<label>What will use it<select name="application">${APPS.map(([v, w]) => `<option value="${v}"${v === d.application ? " selected" : ""}>${w}</option>`).join("")}</select></label>
<label>What I pay for<select name="add"><option value="">Add a plan</option>${tiers.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select></label></div><div class="chips"></div>
<div class="ticks">${[["unattended", "Nobody is there while it runs"], ["business", "It's for a business"], ["noExtra", "It must never spend extra"], ["ownedOnly", "Only what I pay for"]].map(([k, w]) => `<label><input type="checkbox" name="${k}"${on(k) ? " checked" : ""}> ${w}</label>`).join("")}</div></form><div class="out" aria-live="polite"></div>`;
  const f = $("form", el), out = $(".out", el), draw = () => {
    $(".chips", el).innerHTML = [...mine].map((id) => `<button type="button" data-drop="${id}" aria-label="Take out ${esc(tiers.find((t) => t.id === id)?.name)}">${esc(tiers.find((t) => t.id === id)?.name ?? id)} <span aria-hidden="true">&times;</span></button>`).join("");
    const args = { ...(f.model.value.trim() ? { model: f.model.value.trim() } : {}), application: f.application.value, unattended: f.unattended.checked, business: f.business.checked, no_extra_spend: f.noExtra.checked, ...(mine.size ? { owned_tiers: [...mine] } : {}), ...(f.ownedOnly.checked && mine.size ? { only_owned: true } : {}), ...(met.size ? { conditions_met: [...met] } : {}), ...(not.size ? { conditions_not_met: [...not] } : {}) };
    const x = ask("check_use", args).result, open = $$("details[open]", out).map((e) => e.className);
    out.innerHTML = `${met.size + not.size ? `<p class="said">You've answered ${met.size + not.size}. <button type="button" class="undo">Start again</button></p>` : ""}${useHtml(x)}${data("check_use", args, x)}`;
    $$("details", out).forEach((e) => { if (open.includes(e.className) && e.classList.contains("data")) e.open = true; });
  };
  f.onsubmit = (e) => { e.preventDefault(); draw(); }; f.onchange = (e) => { if (e.target.name === "add") { if (f.add.value) mine.add(f.add.value); f.add.value = ""; } draw(); };
  el.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const { yes, no, drop } = b.dataset;
    if (yes) { met.add(yes); not.delete(yes); } else if (no) { not.add(no); met.delete(no); } else if (drop) mine.delete(drop); else if (b.classList.contains("undo")) { met.clear(); not.clear(); } else return;
    draw(); if (yes || no) ($(".undo", out) ?? out).focus({ preventScroll: true }); };
  draw();
}
async function like(el) {
  const e0 = await load(), { ask } = e0, d = el.dataset, keep = (d.keep ?? "").split(",");
  el.innerHTML = `<form class="ask"><div class="fields"><label>A plan I like<select name="to">${allTiers(e0).map((t) => `<option value="${t.id}"${t.id === d.like ? " selected" : ""}>${esc(t.name)}</option>`).join("")}</select></label><label>Most a month, in dollars<input name="most" type="number" min="0" inputmode="decimal" value="${esc(d.most)}"></label></div><fieldset class="ticks"><legend>What it must keep</legend>${Object.entries(TRAIT).map(([k, w]) => `<label><input type="checkbox" name="keep" value="${k}"${keep.includes(k) ? " checked" : ""}> ${w}</label>`).join("")}</fieldset></form><div class="out" aria-live="polite"></div>`;
  const f = $("form", el), draw = () => { const k = $$("[name=keep]:checked", f).map((x) => x.value), args = { to: f.to.value, ...(k.length ? { keep: k } : {}), ...(f.most.value !== "" ? { most_usd_a_month: Number(f.most.value) } : {}) }, x = ask("find_alternatives", args).result; $(".out", el).innerHTML = likeHtml(x) + data("find_alternatives", args, x); };
  f.onsubmit = (e) => { e.preventDefault(); draw(); }; f.onchange = draw; draw();
}
async function play(el) {
  const { ask, TOOLS } = await load(), samples = JSON.parse($("#samples").textContent), pick = () => { const h = location.hash.slice(1); return samples[h] ? h : "check_use"; };
  el.innerHTML = `<div class="panes"><section><label>Question<select name="tool">${TOOLS.map((t) => `<option value="${t.name}">${t.name}</option>`).join("")}</select></label><p class="about"></p><label>Arguments, as JSON<textarea name="args" spellcheck="false" autocapitalize="off"></textarea></label><div class="row"><button type="button" class="primary go">Ask</button><button type="button" class="again">Put the example back</button></div></section><section><div class="cap">Answer <button type="button" class="copy whole">Copy</button></div><p class="answer" role="status"></p><pre class="res" tabindex="0"></pre></section></div>`;
  const tool = $("[name=tool]", el), args = $("textarea", el), go = () => { let x; try { x = ask(tool.value, JSON.parse(args.value)).result; } catch (e) { x = { answer: e instanceof SyntaxError ? "That isn't valid JSON. Check the quotes and commas." : "That couldn't be answered. Put the example back." }; } $(".answer", el).textContent = x.answer; $(".res", el).textContent = json(x); }, set = () => { tool.value = pick(); $(".about", el).innerHTML = `${esc(TOOLS.find((t) => t.name === tool.value).description)} <a href="/docs/${tool.value}/">Reference</a>`; args.value = json(samples[tool.value]); go(); };
  tool.onchange = () => { location.hash = tool.value; }; addEventListener("hashchange", set); $(".go", el).onclick = go; $(".again", el).onclick = set; $(".whole", el).onclick = () => copy($(".res", el).textContent); set();
}
const failed = (el) => (e) => { console.error(e); el.insertAdjacentHTML("beforeend", '<p class="warn">The engine didn\'t load, so this can\'t answer just now. The rest of the page is still good.</p>'); };
for (const [q, f] of [[".try-check", check], [".try-like", like], [".try-play", play]]) for (const el of $$(q)) f(el).catch(failed(el));

// Run a request where it is written
$$("[data-run]").forEach((b) => { b.onclick = async () => { const { name, arguments: a } = JSON.parse(b.dataset.run), x = (await load()).ask(name, a).result, box = b.closest(".block"); $(".ran", box)?.remove(); box.insertAdjacentHTML("beforeend", `<div class="ran"><p class="answer" role="status">${esc(x.answer)}</p><pre tabindex="0">${esc(json(x))}</pre></div>`); }; });
// Facts that should have been read again by now say so, however old the page is
$$("[data-until]").forEach((e) => { if (e.dataset.until < new Date().toISOString().slice(0, 10)) e.insertAdjacentHTML("beforeend", ' <b class="old">Due to be read again</b>'); });
// The list of plans
const filter = $("#filter"); if (filter) { const go = () => { const q = filter.value.trim().toLowerCase().replace(/^(glm|kimi|gpt|claude) /, "$1-"); let n = 0; $$(".plan").forEach((e) => { const hit = e.dataset.find.includes(q) || e.dataset.find.includes(filter.value.trim().toLowerCase()); e.hidden = !hit; n += hit; }); $("#count").textContent = `${n} plan${n === 1 ? "" : "s"}`; $("#none").hidden = n > 0; }; filter.oninput = go; const m = new URLSearchParams(location.search).get("find"); if (m) { filter.value = m; go(); filter.scrollIntoView({ block: "center" }); } }

// Search
const box = $("#popup"); let index;
async function search() {
  box.innerHTML = '<div class="query"><input type="search" id="q" placeholder="Search guides, questions, plans and models" aria-label="Search Routes" autocomplete="off"><button type="button" data-close>Close</button></div><div id="hits" aria-live="polite"></div>'; box.showModal();
  const q = $("#q"), draw = () => { const w = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean), score = ([t, , , b]) => { const T = t.toLowerCase(), all = `${T} ${b}`; return !w.every((x) => all.includes(x)) ? 9 : T === w.join(" ") ? 0 : w.every((x) => T.includes(x)) ? 1 : 2; }; const hits = (index ?? []).map((x) => [score(x), x]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).slice(0, 20); $("#hits").innerHTML = hits.map(([, [t, g, u]]) => `<a href="${esc(u)}">${esc(t)}<small>${esc(g)}</small></a>`).join("") || "<p>Nothing found. Try a plan, a model or one word.</p>"; };
  q.oninput = draw; index ??= await fetch("/search.json").then((x) => x.json()).catch(() => []); draw();
}
box.onkeydown = (e) => { const a = $$("#hits a"), i = a.indexOf(document.activeElement); if (e.key === "Enter" && i < 0 && e.target.id === "q") a[0]?.click(); if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); (a[i + (e.key === "ArrowDown" ? 1 : -1)] ?? $("#q"))?.focus(); } };
$("#search").onclick = search; $("#theme").onclick = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; try { localStorage.setItem("theme", t); } catch { /* only for this page, then */ } };
$("#menu")?.addEventListener("click", () => { box.innerHTML = `<div class="cap">Menu <button type="button" data-close>Close</button></div><nav>${$("aside nav").innerHTML}</nav>`; box.showModal(); });
addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (!box.open) search(); } });
addEventListener("click", (e) => { if (e.target === box || e.target.closest("[data-close]")) box.close(); const c = e.target.closest(".copy"); if (c?.dataset.text) copy(c.dataset.text); else if (c?.dataset.md) fetch(c.dataset.md).then((x) => x.text()).then(copy); });
const heads = $$("article h2[id]"), toc = $$(".toc a"); if (toc.length) { const mark = () => { const h = heads.filter((x) => x.getBoundingClientRect().top < 170).at(-1) ?? heads[0]; toc.forEach((a) => a.classList.toggle("here", a.hash === `#${h?.id}`)); }; addEventListener("scroll", mark, { passive: true }); mark(); }
