// Builds the website into site-out/: plain pages that read without scripts, a plain-text twin of each, and the registry itself.
// The reference pages, their examples and their answers come from the engine, so they can't say anything it doesn't do.
// Use: node tools/site.ts [--serve]   PUBLIC=yes lets search engines in; otherwise every page asks them not to.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { stripTypeScriptTypes } from "node:module";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { Routes, type Plan, type Registry } from "../src/index.ts";
import { tierName } from "../src/alternatives.ts";
import { runTool, TOOLS } from "../src/tools.ts";
import { changesHtml, COLOURS, day, esc, likeHtml, money, sideHtml, SPEND, useHtml } from "../site/view.js";

const root = fileURLToPath(new URL("..", import.meta.url)), read = (p: string) => readFileSync(join(root, p), "utf8");
export const GROUPS: [string, string[]][] = [["Start here", ["intro", "quickstart", "answers", "alternatives", "keep-checking"]], ["Connect your AI", ["claude-code", "opencode", "codex", "mcp"]], ["Build with Routes", ["library", "cli", "registry"]], ["For AI agents", ["agents"]], ["Questions it answers", TOOLS.map((t) => t.name)], ["Help", ["troubleshooting"]]];
const EXAMPLES: Record<string, object> = { start_here: { owned_tiers: ["Claude Ultra", "ChatGPT Plus", "OpenCode Go Plus"] }, check_use: { model: "glm-5.4", application: "custom", unattended: true, business: true, no_extra_spend: true, conditions_met: ["plan:vercel-pro"] }, find_alternatives: { to: "OpenCode Go Plus", keep: ["subscription", "many-makers", "coding-tools"], most_usd_a_month: 40 }, find_routes: { model: "glm-5.4" }, find_models: { search: "glm" }, list_plans: { most_usd_a_month: 20 }, compare_tiers: { a: "OpenCode Go", b: "OpenCode Go Plus" }, get_connection: { route: "opencode-go/key" }, get_changes: { since: "2026-12-01" }, get_evidence: { route: "vercel-token-pass/restricted-key" } };

/** One reference page, written by the engine. */
function reference(r: Routes, t: (typeof TOOLS)[number]): string {
  const eg = EXAMPLES[t.name], x = eg && runTool(r, t.name, eg); if (!x || x.error || x.result.found === false) throw new Error(`${t.name} needs an example that works`);
  const rows = Object.entries(t.inputSchema.properties).map(([k, p]) => `| \`${k}\` | ${p.type === "array" ? "list" : p.type}${t.inputSchema.required?.includes(k) ? ", needed" : ""} | ${p.description.replaceAll("|", "/")} |`);
  const special = t.name === "check_use" ? '<check model="glm-5.4" application="custom" unattended="yes" business="yes" no-extra="yes">\n\n' : t.name === "find_alternatives" ? '<alternatives like="opencode-go-plus" keep="subscription,many-makers,coding-tools" most="40">\n\n' : "";
  return `# ${t.name}\n\n${t.description}\n\n${special}## Try it\n\n\`\`\`json\n${JSON.stringify({ name: t.name, arguments: eg }, null, 2)}\n\`\`\`\n\nThis example answers: *${String(x.result.answer).replaceAll("*", "")}*\n\nIt gives ${Object.keys(x.result).map((k) => `\`${k}\``).join(", ")}. What comes back depends on the question. [How to read it](/docs/answers/).\n\n## What you can give\n\n| Name | Kind | What it is |\n|---|---|---|\n${rows.join("\n")}\n`;
}

const tierNameOf = (r: Routes, id: string) => { for (const p of r.registry.plans) for (const t of p.tiers) if (t.id === id) return tierName(p, t); throw new Error(`No tier ${id}`); };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const inline = (s: string) => s.split(/(`[^`]+`)/).map((x) => x.startsWith("`") ? `<code>${esc(x.slice(1, -1))}</code>` : esc(x).replace(/\[([^\]]+)\]\((\/[^)]*|https:\/\/[^)]+)\)/g, (_, w, u) => `<a href="${u}"${u.startsWith("https") ? ' rel="noopener noreferrer"' : ""}>${w}</a>`).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|[^\w*])\*([^*]+)\*/g, "$1<em>$2</em>")).join("");
const attrs = (s: string) => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1]!, m[2]!]));

export function render(md: string, r: Routes): { html: string; heads: { id: string; text: string }[] } {
  const heads: { id: string; text: string }[] = [], lines = md.trim().split("\n"), out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    if (!l.trim()) continue;
    if (l.startsWith("# ")) out.push(`<h1>${esc(l.slice(2))}</h1>`);
    else if (l.startsWith("## ")) { const text = l.slice(3), id = slug(text); heads.push({ id, text }); out.push(`<h2 id="${id}">${esc(text)}<a href="#${id}" aria-label="Link to ${esc(text)}">#</a></h2>`); }
    else if (l.startsWith("```")) {
      const [kind = ""] = l.slice(3).split(" "), from = ++i; while (i < lines.length && !lines[i]!.startsWith("```")) i++; const code = lines.slice(from, i).join("\n");
      const run = kind === "json" && /"arguments"/.test(code); if (run) JSON.parse(code);
      out.push(`<div class="block"><div class="cap">${{ sh: "Terminal", text: "Words to give your AI", json: run ? "Request" : "JSON", toml: "TOML" }[kind] ?? esc(kind)}<span>${run ? `<button type="button" data-run="${esc(code)}">Run it here</button>` : ""}<button type="button" class="copy" data-text="${esc(code)}">Copy</button></span></div><pre tabindex="0">${esc(code)}</pre></div>`);
    } else if (l.startsWith("|")) {
      const rows: string[][] = []; for (; i < lines.length && lines[i]!.startsWith("|"); i++) rows.push(lines[i]!.slice(1, -1).split("|").map((c) => c.trim())); i--;
      out.push(`<div class="scroll"><table><thead><tr>${rows[0]!.map((c) => `<th scope="col">${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows.slice(2).map((x) => `<tr>${x.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else if (/^(- |\d+\. )/.test(l)) { const from = i; while (i < lines.length && lines[i]!.startsWith("- ")) i++; out.push(`<ul>${lines.slice(from, i).map((x) => `<li>${inline(x.slice(2))}</li>`).join("")}</ul>`); i--; }
    else if (l.startsWith("<check ")) { const a = attrs(l), need = { model: a.model, application: a.application, unattended: a.unattended === "yes", business: a.business === "yes", no_extra_spend: a["no-extra"] === "yes", ...(a.owned ? { owned_tiers: a.owned.split(",") } : {}), ...(a["owned-only"] === "yes" ? { only_owned: true } : {}) }, x = runTool(r, "check_use", need); if (x.error) throw new Error(`check: ${x.result.answer}`);
      out.push(`<div class="try-check" data-model="${esc(a.model)}" data-application="${esc(a.application)}" data-unattended="${a.unattended ?? ""}" data-business="${a.business ?? ""}" data-no-extra="${a["no-extra"] ?? ""}" data-owned-only="${a["owned-only"] ?? ""}" data-owned="${esc(a.owned)}"${a.moments ? ' data-moments="yes"' : ""}>${useHtml(x.result, a.model!, "", false)}</div>`); }
    else if (l.startsWith("<alternatives ")) { const a = attrs(l), x = runTool(r, "find_alternatives", { to: a.like, keep: a.keep!.split(","), most_usd_a_month: Number(a.most) }); if (x.error) throw new Error(`alternatives: ${x.result.answer}`); out.push(`<div class="try-like" data-like="${esc(a.like)}" data-keep="${esc(a.keep)}" data-most="${esc(a.most)}">${likeHtml({ ...x.result, reference_name: tierNameOf(r, a.like!) })}</div>`); }
    else { const from = i; while (i + 1 < lines.length && lines[i + 1]!.trim() && !/^(#|\||- |```|<)/.test(lines[i + 1]!)) i++; const p = lines.slice(from, i + 1).join(" "); out.push(`<p${out.length === 1 ? ' class="lead"' : ""}>${inline(p)}</p>`); }
  }
  return { html: out.join("\n"), heads };
}
/** The live parts of a page, as words, for its plain twin. */
const plainText = (md: string) => md.replace(/^<check .*>$/gm, "(On the web page you can change this and run it. From an AI: `check_use`.)").replace(/^<alternatives .*>$/gm, "(On the web page you can change this and run it. From an AI: `find_alternatives`.)").replace(/^```(\w+) by-hand$/gm, "```$1").replace(/\]\(\/docs\/([\w-]+)\/\)/g, "](/docs/$1.md)").replace(/\]\(\/plans\/([\w-]+)\/\)/g, "](/plans/$1.md)");

const RULE: Record<string, string> = { own_software: "In your own software", unattended: "With nobody there", business: "For a business", sharing: "Shared with others" }, IS: Record<string, string> = { yes: "Yes", no: "No", limited: "Only if", not_said: "The company doesn't say", not_checked: "Not checked yet", stated: "", secondhand: "Second-hand" };
const KIND: Record<string, string> = { "At the limit": "spending", "How to connect": "connect", Price: "price", Allowance: "allowance", "Starts again": "allowance", Models: "models", "Your data": "data" };
export const nameOf = (p: { name: string; company: string }) => p.name.includes(p.company) ? p.name : `${p.company} ${p.name}`;
function planMd(p: Plan, r: Routes): string {
  const days = r.registry.review_days, row = (what: string, f: any) => { const kind = KIND[what] ?? "rules", until = f?.read ? new Date(Date.parse(f.read) + days[kind]! * 864e5).toISOString().slice(0, 10) : ""; return `| ${what} | ${[IS[f?.is ?? "not_checked"], f?.text].filter(Boolean).join(f?.is === "limited" ? ": " : ". ").replaceAll("|", "/") || "Not checked yet"} | ${f?.source?.startsWith("https") ? `[Source](${f.source}), read ${day(f.read)}{${until}}` : "-"} |`; };
  const per = (t: any) => t.allowance ? [t.allowance.amount !== null && t.allowance.unit !== "relative" && t.allowance.unit !== "percent_of_month" ? `${t.allowance.amount_is === "up_to" ? "up to " : ""}${t.allowance.unit === "usd_at_list_price" ? `$${t.allowance.amount} at list prices` : `${t.allowance.amount.toLocaleString("en-GB")} ${t.allowance.unit.replaceAll("_", " ")}`} a ${t.allowance.windows.at(-1)?.name ?? "month"}` : "", t.allowance.note].filter(Boolean).join(". ") : "";
  return [`# ${nameOf(p)}`, "", `${p.tiers.length} tier${p.tiers.length > 1 ? "s" : ""} and ${p.routes.length} way${p.routes.length > 1 ? "s" : ""} in. ${p.routes.some((x) => x.proof.state === "tested") ? "" : "Taken from the company's pages. Not yet tried for real by us."}`, "", "## Prices", "", "| Tier | Price | What you get |", "|---|---|---|", ...p.tiers.map((t) => `| ${t.name} | ${money(t.price)}${t.price.note ? `, ${t.price.note}` : ""}${t.price.secondhand ? ". Second-hand" : ""} | ${per(t) || (t.by_model ? "It depends on the model: see below" : "Not given as a number")} |`), "",
    ...(p.tiers.some((t) => t.by_model) ? ["## What it covers, by model", "", `Each figure is what you'd get in a month if you used only that model, at list prices. ${p.by_model_source?.text ?? ""}`, "", `| Model | ${p.tiers.map((t) => t.name).join(" | ")} |`, `|---|${p.tiers.map(() => "---|").join("")}`, ...[...new Set(p.tiers.flatMap((t) => Object.keys(t.by_model ?? {})))].map((m) => `| \`${m.split("/").pop()}\` | ${p.tiers.map((t) => { const a = t.by_model?.[m]; return a ? `$${a.amount}` : "-"; }).join(" | ")} |`), ""] : []),
    ...((p.offers ?? []).length ? ["## Offers", "", ...p.offers!.map((o) => `- ${o.text} Until ${day(o.until)}. [Source](${o.source})`), ""] : []),
    "## The plan", "", "| | | |", "|---|---|---|", row("Price", p.price), row("Allowance", p.allowance), row("Starts again", p.resets), row("Models", p.models), row("Your data", p.data), "",
    ...p.routes.flatMap((x) => { const a = r.one(x.id, {})!; return [`## ${x.name}{#${x.id.split("/")[1]}}`, "", `\`${x.id}\`. ${SPEND[a.may_spend_more]}.${x.until ? ` Ends ${day(x.until)}.` : ""}`, "", "| | | |", "|---|---|---|", ...Object.keys(RULE).map((k) => row(RULE[k]!, x.rules?.[k as "business"] ?? p.rules[k as "business"])), row("In which tools", x.tools), row("At the limit", x.spending.fact), row("How to connect", x.connect.fact), "", "**To set it up**", "", ...x.steps.map((s) => `- ${s.who === "person" ? "You" : "Your AI"}: ${s.do}`), ""]; }),
    "## Models it carries", "", (() => { const m = [...new Set(p.routes.flatMap((x) => Object.keys(x.models)))].sort(); return m.length ? `${m.length} held${p.models.complete === false ? ", not the full list" : ""}: ${m.slice(0, 60).map((x) => `\`${x.split("/").pop()}\``).join(" ")}${m.length > 60 ? ` and ${m.length - 60} more.` : ""}` : "The list isn't held. It differs by tier."; })(), ""].join("\n");
}

const LOGO = '<svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true"><rect width="36" height="36" rx="9" fill="var(--ink)"/><path d="M8 28V18L19 7M16 28V21L28 9M24 28V24L29 19" stroke="var(--paper)" fill="none" stroke-width="3.7"/><circle cx="28" cy="9" r="3.35" fill="#37da97"/></svg>';
export function build(reg: Registry, open = false, now?: Date): Map<string, string | Buffer> {
  const r = new Routes(reg, now), files = new Map<string, string | Buffer>(), docs = new Map<string, string>(), index: string[][] = [];
  for (const [, ids] of GROUPS) for (const id of ids) { const t = TOOLS.find((x) => x.name === id); docs.set(id, t ? reference(r, t) : read(`site/docs/${id}.md`)); }
  for (const f of readdirSync(join(root, "site/docs"))) if (!docs.has(f.slice(0, -3))) throw new Error(`site/docs/${f} is in no group`);
  const title = (md: string) => md.match(/^# (.+)$/m)![1]!, lead = (md: string) => (md.split("\n\n")[1] ?? "").replace(/[*`]|\]\([^)]*\)|\[/g, "").slice(0, 200);
  const page = (path: string, tab: string, name: string, about: string, body: string, twin?: string) => files.set(`${path}index.html`, `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(name)} · Routes</title><meta name="description" content="${esc(about)}">${open ? "" : '<meta name="robots" content="noindex,nofollow">'}
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'">${twin ? `<link rel="alternate" type="text/markdown" href="${twin}">` : ""}<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/style.css"><script src="/theme.js"></script><script type="module" src="/app.js"></script></head>
<body><a class="skip" href="#main">Skip to the page</a><header><div class="bar"><a class="logo" href="/" aria-label="Routes, first page">${LOGO}<div>routes<span>.sh</span></div></a><nav id="mainnav" aria-label="Main">${[["/", "Map"], ["/plans/", "Plans"], ["/compare/", "Compare"], ["/changes/", "Changes"], ["/docs/", "Docs"], ["/playground/", "Playground"]].map(([u, w]) => `<a href="${u}"${w === tab ? ' aria-current="page"' : ""}>${w}</a>`).join("")}</nav><button type="button" id="search" aria-keyshortcuts="Meta+K Control+K">Search</button><button type="button" id="theme" aria-label="Light or dark"></button></div></header>
<main id="main">${body}</main>${tab === "Docs" ? "" : `<div class="end-note"><span>Registry of ${day(reg.built)}${open ? "" : ". Private preview"}</span><span>${reg.plans.length} plans, not the whole market</span><a href="/llms.txt">For AI agents</a></div>`}<dialog id="popup" aria-label="Search and menu"></dialog><div id="toast" role="status"></div></body></html>
`);
  // Guides and reference
  const order = GROUPS.flatMap(([, ids]) => ids), url = (id: string) => id === "intro" ? "/docs/" : `/docs/${id}/`;
  const byName = [...reg.plans].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  const shell = (id: string, name: string, x: ReturnType<typeof render>, twin: string, pager = "", plan = "") => `<div class="shell"><aside><nav class="track${plan ? " plans" : ""}" aria-label="${plan ? "Plans" : "Guides"}">${plan ? byName.map((p) => `<a href="/plans/${p.id}/" class="p-${p.id}${p.id === plan ? '" aria-current="page' : ""}">${esc(nameOf(p))}</a>`).join("").replace(new RegExp(`class="p-${plan}"`), `class="p-${plan} selected"`) : GROUPS.map(([g, ids], n) => `<h4>${g}</h4>${ids.map((k) => `<a href="${url(k)}" class="g${n + 1}${k === id ? " selected" : ""}"${k === id ? ' aria-current="page"' : ""}>${esc(title(docs.get(k)!))}</a>`).join("")}`).join("")}</nav></aside>
<article><button type="button" id="menu">${plan ? "All plans" : "All guides"}</button>${plan ? x.html.replace("<h1>", `<h1 class="line p-${plan}">`) : x.html}${pager}<footer><span>Registry of ${day(reg.built)}${open ? "" : ". Private preview"}</span><a href="${twin}">Plain version</a><button type="button" class="copy" data-md="${twin}">Copy this page as text</button></footer></article></div>`;
  for (const [group, ids] of GROUPS) for (const id of ids) {
    const md = docs.get(id)!, x = render(md, r), i = order.indexOf(id), to = (n: number, w: string) => order[n] ? `<a href="${url(order[n]!)}"><small>${w}</small>${esc(title(docs.get(order[n]!)!))}</a>` : "<span></span>", twin = `/docs/${id}.md`;
    page(url(id).slice(1), "Docs", title(md), lead(md), shell(id, title(md), x, twin, `<div class="pager">${to(i - 1, "Before this")}${to(i + 1, "After this")}</div>`), twin);
    if (id === "intro") page("docs/intro/", "Docs", title(md), lead(md), shell(id, title(md), x, twin), twin);
    files.set(twin.slice(1), plainText(md).trim() + "\n"); index.push([title(md), group, url(id), `${lead(md)} ${x.heads.map((h) => h.text).join(" ")}`.toLowerCase()]); for (const h of x.heads) if (!TOOLS.some((t) => t.name === id)) index.push([h.text, title(md), `${url(id)}#${h.id}`, title(md).toLowerCase()]);
  }
  // A page for each plan
  for (const p of reg.plans) {
    const md = planMd(p, r), twin = `/plans/${p.id}.md`; let x = render(md.replace(/\{#[\w-]+\}/g, ""), r);
    p.routes.forEach((q) => { const id = slug(q.name), anchor = q.id.split("/")[1]!; x.html = x.html.replace(`<h2 id="${id}">`, `<h2 id="${anchor}">`).replace(`href="#${id}"`, `href="#${anchor}"`); x.heads.forEach((h) => { if (h.id === id) h.id = anchor; }); });
    x.html = x.html.replace(/\{(\d{4}-\d\d-\d\d)\}/g, '<span data-until="$1"></span>');
    page(`plans/${p.id}/`, "Plans", nameOf(p), `Prices, limits, rules and how to connect ${nameOf(p)}, each with its source.`, shell("", nameOf(p), x, twin, "", p.id), twin);
    files.set(twin.slice(1), md.replace(/\{[#\w-]+\}/g, "").trim() + "\n"); index.push([nameOf(p), "Plan", `/plans/${p.id}/`, p.tiers.map((t) => t.name).join(" ").toLowerCase()]);
  }
  for (const m of Object.keys(reg.carriers)) if (reg.plans.some((p) => p.routes.some((x) => Object.hasOwn(x.models, m)))) index.push([m.split("/").pop()!, "Model", `/?model=${encodeURIComponent(m.split("/").pop()!)}`, m]);
  // First page
  const guard = docs.get("keep-checking")!.match(/```text\n([\s\S]*?)\n```/)![1]!;
  const from = (p: Plan) => { const a = p.tiers.map((t) => t.price.amount).filter((n): n is number => n !== null); return a.length ? `$${Math.min(...a)}${a.length > 1 ? ` to $${Math.max(...a)}` : ""} a month` : "Price not held"; };
  const opening = render('<check model="glm-5.4" application="opencode" owned="opencode-go-plus" no-extra="yes" moments="yes">', r).html;
  page("", "Map", "Can your AI finish the job on a plan you already pay for?", "Which models your AI plans reach, what the rules allow, and when that changes. For people, software and AI agents.", `<div class="wrap"><div class="open"><h1>Can your AI finish the job on a plan you already pay for?</h1><p>Routes checks which models your plans reach, what the rules allow, and whether you could be charged extra. Connect it once, and your AI checks again at every limit and every change.</p></div>${opening}
<section class="after"><div><h2>Connect once</h2><p>Your AI or your app then asks for itself: before a job, at a limit, and when something changes.</p><p>It runs on your own machine. No key, question or prompt ever comes to us.</p><p><a class="do" href="/docs/quickstart/">Connect your AI</a></p></div><pre tabindex="0">${esc(guard)}</pre></section></div>`);
  // Every plan
  page("plans/", "Plans", "Plans", "Every AI plan held, with its price and the ways in.", `<div class="wrap"><h1>Plans</h1><div class="plans-top"><input type="search" id="filter" placeholder="A plan, a tier or a model" aria-label="Show only plans with"><span id="count">${reg.plans.length} plans</span></div>${byName.map((p) => `<div class="plan p-${p.id}" data-find="${esc([p.id, nameOf(p), p.company, ...p.tiers.map((t) => t.name), ...new Set(p.routes.flatMap((x) => Object.keys(x.models)))].join(" ").toLowerCase())}"><a href="/plans/${p.id}/"><b>${esc(nameOf(p))}</b><span>${from(p)}</span><span>${p.routes.length} way${p.routes.length > 1 ? "s" : ""} in</span></a></div>`).join("")}<p id="none" hidden>No plan held has that. Routes doesn't hold the whole market.</p><p class="quiet">In order of name, not of merit. Prices are before tax where the company says so.</p></div>`);
  // Two side by side, and what else is like one
  const A = "opencode-go-plus", B = "opencode-go", of = (id: string) => ({ name: tierNameOf(r, id), plan: reg.plans.find((p) => p.tiers.some((t) => t.id === id))!.id });
  page("compare/", "Compare", "Compare plans", "Two AI plans side by side: price, rules, and how much each gives of each model.", `<div class="wrap compare"><h1>Compare</h1><p class="lead">The price is one thing. How much of each model you get for it is another.</p><div class="try-side" data-a="${A}" data-b="${B}">${sideHtml(runTool(r, "compare_tiers", { a: A, b: B }).result, of(A), of(B))}</div><h2>What else is like one you have?</h2>${render(`<alternatives like="${A}" keep="subscription,many-makers,coding-tools" most="40">`, r).html}</div>`);
  // What changed
  const label = (id: string) => { const p = reg.plans.find((x) => x.id === id.split("/")[0]), q = p?.routes.find((x) => x.id === id); return p ? `${nameOf(p)}${q ? `, ${q.name}` : ""}` : id; };
  const sourceOf = (c: { id: string; path: string }) => { const p = reg.plans.find((x) => x.id === c.id.split("/")[0]), q = p?.routes.find((x) => x.id === c.id); let v: any = q ?? p, best: any; for (const k of c.path.split(".")) { if (v?.source) best = v; v = v?.[k]; } if (v?.source) best = v; return best ?? (c.path.startsWith("tiers") ? p?.price : c.path.startsWith("models") ? p?.models : p?.price); };
  const today = (now ?? new Date(`${reg.built}T12:00:00Z`)).toISOString().slice(0, 10), soon = reg.plans.flatMap((p) => [...(p.offers ?? []).map((o) => ({ p, until: o.until, words: o.text, f: o as any })), ...p.routes.filter((x) => x.until).map((x) => ({ p, until: x.until!, words: `${x.name}: this ${x.status ?? "route"} ends.`, f: x.rules?.own_software ?? x.connect.fact }))]).filter((e) => e.until.slice(0, 10) >= today).sort((a, b) => a.until.localeCompare(b.until));
  const news = changesHtml(reg.changes, label, sourceOf), began = "The record began on the 30th of December 2026.";
  page("changes/", "Changes", "What has changed", "What changed in AI plans: what it was, what it is, and what it means for a job.", `<div class="wrap"><h1>Changes</h1><p class="lead">What it was, what it is now, and what that means for a job. Connected software gets the same record by itself.</p>${news || `<p>${began} Nothing in it has changed yet.</p>`}<h2>Ending soon</h2><ul class="changes">${soon.map((e) => `<li class="p-${e.p.id}"><h3><a href="/plans/${e.p.id}/">${esc(nameOf(e.p))}</a></h3><div><p><b>${day(e.until)}.</b> ${esc(e.words)}</p><p>${e.f.source ? `<a href="${esc(e.f.source)}" rel="noopener noreferrer">Source</a>, read ${day(e.f.read)}` : ""}</p></div></li>`).join("")}</ul></div>`);
  // Playground
  page("playground/", "Playground", "Playground", "Every question Routes answers, run in your browser.", `<div class="wrap"><h1>Playground</h1><p class="lead">Every question Routes answers, run by the real engine in your browser. Nothing you type leaves this page.</p><div class="try-play"><p>This page needs scripts. The <a href="/docs/start_here/">reference pages</a> read without them.</p></div><script type="application/json" id="samples">${JSON.stringify(EXAMPLES).replaceAll("<", "\\u003c")}</script></div>`);
  page("404/", "", "Not here", "That page isn't here.", '<div class="wrap"><h1>That page isn\'t here</h1><p>Try <a href="/">the map</a> or <a href="/docs/">the guides</a>.</p></div>'); files.set("404.html", files.get("404/index.html")!); files.delete("404/index.html");
  // For software and agents
  files.set("v2/registry.json", JSON.stringify(reg) + "\n"); files.set("search.json", JSON.stringify(index)); files.set("robots.txt", open ? "User-agent: *\nAllow: /\n" : "User-agent: *\nDisallow: /\n");
  files.set("llms.txt", `# Routes\n\n> What each AI plan allows, what else is like it, and what has changed. It answers on the user's own machine, through MCP, a library or a command line.\n\nIf you are an AI helping someone choose or use an AI plan, start with [the agent guide](/docs/agents.md).${open ? "" : " Not published yet: there is no public package."}\n\n${GROUPS.map(([g, ids]) => `## ${g}\n\n${ids.map((id) => `- [${title(docs.get(id)!)}](/docs/${id}.md): ${lead(docs.get(id)!).split(". ")[0]!.replace(/\.$/, "")}.`).join("\n")}`).join("\n\n")}\n\n## Plans\n\n${reg.plans.map((p) => `- [${nameOf(p)}](/plans/${p.id}.md)`).join("\n")}\n\n## Data\n\n- [The registry](/v2/registry.json): everything above, as JSON.\n`);
  for (const n of ["index", "alternatives", "tools"]) files.set(`engine/${n}.js`, stripTypeScriptTypes(read(`src/${n}.ts`)).replace(/from "\.\/(\w+)\.ts"/g, 'from "./$1.js"'));
  for (const n of ["app.js", "view.js", "theme.js", "style.css"]) files.set(n, read(`site/${n}`) + (n === "style.css" ? `${Object.entries(COLOURS).map(([k, v]) => `.p-${k}{--line:${v}}`).join("")}\n` : "")); files.set("icon.svg", LOGO.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ').replaceAll("var(--ink)", "#181c1c").replaceAll("var(--paper)", "#fff"));
  for (const n of readdirSync(join(root, "site/fonts"))) files.set(`fonts/${n}`, readFileSync(join(root, "site/fonts", n)));
  return files;
}

const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".woff": "font/woff" };
/** For looking at it on this machine only. An agent that asks for text/markdown gets the plain twin. */
export const serve = (files: Map<string, string | Buffer>, port: number) => new Promise<ReturnType<typeof createServer>>((ok, no) => { const s = createServer((q, a) => {
  let p = normalize(decodeURIComponent(new URL(q.url!, "http://x").pathname)).replace(/^\/+/, ""); if (!p || p.endsWith("/")) p += "index.html"; else if (!extname(p)) return void a.writeHead(301, { location: `/${p}/` }).end();
  if (/text\/markdown/.test(q.headers.accept ?? "") && p.endsWith("index.html")) { const t = p === "index.html" ? "llms.txt" : p === "docs/index.html" ? "docs/intro.md" : p.replace(/\/index\.html$/, ".md"); if (files.has(t)) p = t; }
  const body = files.get(p); a.writeHead(body === undefined ? 404 : 200, { "content-type": TYPES[extname(body === undefined ? "x.html" : p)] ?? "text/plain", vary: "accept" }).end(body ?? files.get("404.html"));
}); s.once("error", no); s.listen(port, "127.0.0.1", () => ok(s)); });

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const files = build(JSON.parse(read("v2/registry.json")), process.env.PUBLIC === "yes"), out = join(root, "site-out");
  if (existsSync(out)) rmSync(out, { recursive: true }); for (const [p, body] of files) { mkdirSync(dirname(join(out, p)), { recursive: true }); writeFileSync(join(out, p), body); }
  console.log(`${files.size} files in site-out. ${process.env.PUBLIC === "yes" ? "Open to search engines." : "Private: every page asks search engines to stay away."}`);
  if (process.argv.includes("--serve")) { await serve(files, 4180); console.log("Look at it here, on this machine only: http://localhost:4180\nPress Ctrl+C to stop."); }
}
