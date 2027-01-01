// Which AI plans are there that we don't hold? Asked once a day of three open lists, each kept by somebody else.
//   node tools/market.ts <models.dev> <open-data> <whichaiplan-data> <day> [--write] [--notes file]
// A plan that is found comes in by itself, as a file in data/plans/ that says "not checked" to every rule. So it can be ticked, looked up and
// seen to carry a model at once, and is never a yes to anything until somebody has read the company's own page. Nothing here uses an AI.
// What keeps rubbish out: models.dev must hold it as a plan, or two lists must name the same company's site; names and addresses must look like names
// and addresses; no more than five in a day; and the file must pass every check that our own do. Anything else waits for a reader, and goes on being told until it is settled in data/market.json.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { assemble } from "./build.ts";
import { discover } from "./discover.ts";

/** One size of one plan, as somebody else's list has it. */
export interface Offer { key: string; list: string; company: string; name: string; usd?: number; page?: string; checked?: string; seat?: boolean }
/** What was decided of each entry in the lists: which size of ours it is, or why it isn't for us. */
export interface Market { same: Record<string, string>; no: Record<string, string> }
export const LISTS = { allai: "https://github.com/allaiprice/open-data", which: "https://github.com/whichaiplan/whichaiplan-data", md: "https://models.dev" } as const;
const MOST = 5, FAR = 45;
const json = (f: string) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return undefined; } };
const usd = (n: unknown) => typeof n === "number" && n > 0 && n < 1e4 ? Math.round(n * 100) / 100 : undefined, date = (d: unknown) => /^\d{4}-\d\d-\d\d/.test(String(d ?? "")) ? String(d).slice(0, 10) : undefined;
/** An address we may link to: https, a real host, and nothing that says who sent you. */
export const address = (u: unknown): string | undefined => { try { const x = new URL(String(u)); if (x.protocol !== "https:" || x.username || x.port || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(x.hostname)) return undefined; x.search = ""; x.hash = ""; return x.href; } catch { return undefined; } };
const SHARED = /(^|\.)(github\.com|github\.io|google\.com|medium\.com|notion\.site|readme\.io|gitbook\.io)$/, host = (u?: string) => { const a = address(u); if (!a) return undefined; const h = new URL(a).hostname.replace(/^www\./, ""); return SHARED.test(h) ? undefined : h; };
/** A name that is a name: no signs, no sentence, nothing but letters that a page here can show. */
export const aName = (s: unknown): string | undefined => { const t = String(s ?? "").replace(/（.*?）|\(.*?\)/g, "").trim(); return /^[A-Za-z0-9][A-Za-z0-9 .+&'-]{1,48}$/.test(t) && t.split(" ").length <= 6 ? t : undefined; };
const slug = (s: string) => s.toLowerCase().replace(/\+/g, "-plus").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Every size with a price, from the two lists of prices. Free ones, and those sold only by asking, aren't what we hold. */
export function offers(allai: string, which: string): { offers: Offer[]; dates: Record<string, string | undefined>; /** Sites of companies that have closed a plan to new buyers. */ shut: Set<string> } {
  const shut = new Set<string>();
  const a = json(join(allai, "data/coding-plans.json")), w = json(join(which, "plans.json")), out: Offer[] = [], rows = Object.values(a ?? {}).find(Array.isArray) as any[] | undefined;
  for (const r of rows ?? []) { const n = usd(r.monthly_usd); if (n !== undefined && typeof r.plan_key === "string") out.push({ key: `allai:${r.plan_key}`, list: LISTS.allai, company: String(r.vendor ?? ""), name: String(r.plan_name ?? ""), usd: n, page: address(r.source_url), checked: date(r.updated_at) }); }
  for (const t of Array.isArray(w?.tools) ? w.tools : []) for (const [l, team] of [[t.plans, false], [t.teamPlans, true]] as const) for (const p of Array.isArray(l) ? l : []) {
    const n = usd(p.priceUsdMonthly); if (p.legacy || /\blegacy\b/i.test(`${p.name} ${p.usage ?? ""}`)) { const h = host(address(t.pricingUrl)); if (h) shut.add(h); continue; } if (n === undefined) continue;
    out.push({ key: `which:${t.id}:${team ? "team:" : ""}${p.name}`, list: LISTS.which, company: String(t.vendor ?? ""), name: String(p.name), usd: n, page: address(t.pricingUrl), checked: date(p.verified ?? w.verified), ...(team ? { seat: true } : {}) });
  }
  return { offers: out, dates: { [LISTS.allai]: date(a?.synced_at), [LISTS.which]: date(w?.verified) }, shut };
}
/** One price from what several lists say. When they differ, the one that more of them give; with no such one, none. */
export function agreed<T extends { amount: number; checked?: string }>(l: T[]): T | undefined {
  const by = new Map<number, T[]>(); for (const x of l) by.set(x.amount, [...(by.get(x.amount) ?? []), x]);
  const g = [...by.values()].sort((a, b) => b.length - a.length); if (!g.length || (g[1] && g[1].length === g[0]!.length)) return undefined;
  return g[0]!.sort((a, b) => (b.checked ?? "").localeCompare(a.checked ?? ""))[0];
}
/** A plan that somebody else told us of, with nothing supposed about it. */
export function blank(o: { id: string; company: string; name: string; page: string; from?: string; day: string; tiers: { id: string; name: string; offers?: Offer[]; note?: string }[] }): any {
  const un = () => ({ is: "not_checked" }), tiers = o.tiers.map((t) => { const x = agreed((t.offers ?? []).map((y) => ({ ...y, amount: y.usd! }))), note = t.note ?? (x?.seat ? "per member" : undefined); return { id: t.id, name: t.name, price: { amount: x?.amount ?? null, currency: "USD", per: "month", tax: "not_said", ...(note ? { note } : {}), ...(x ? { secondhand: { source: x.list, read: o.day, ...(x.checked ? { checked: x.checked } : {}) } } : {}) } }; }), first = tiers.find((t) => t.price.secondhand)?.price.secondhand;
  return { id: o.id, name: o.name, company: o.company, kind: "allowance", models_dev: [], ...(o.from ? { models_from: o.from } : {}), price: first ? { is: "secondhand", text: "From an open list. We haven't read the company's own page yet.", source: first.source, read: o.day } : un(), tiers, allowance: un(), resets: un(), models: un(), rules: { unattended: un(), own_software: un(), business: un(), sharing: un() }, data: un(),
    routes: [{ id: `${o.id}/own`, name: `${o.name}, as its company offers it`, tools: un(), connect: { sign_in: "own_app", fact: un(), endpoints: [] }, spending: { at_limit: "unknown", fact: un() }, usage: un(), steps: [{ who: "person", do: `Read the company's own page for what it allows: ${o.page}` }] }], privacy: { trains_on_it: "not_held", keeps_it: "not_held" } };
}
/** Nobody has read a word of the company's own about it. */
export const unread = (p: any) => Object.values(p.rules).every((f: any) => f.is === "not_checked") && p.allowance.is === "not_checked";

export interface Found { add: any[]; same: Record<string, string>; notes: string[] }
/** What is new in the lists, and what becomes of it. */
export function intake(l: { offers: Offer[]; leads: { id: string; name: string; page?: string }[]; shut?: Set<string> }, plans: any[], market: Market, day: string, passes: (p: any) => string[] = () => []): Found {
  const tiers = new Set(plans.flatMap((p) => p.tiers.map((t: any) => t.id))), ids = new Set(plans.map((p) => p.id)), add: any[] = [], same: Record<string, string> = {}, notes: string[] = [];
  const known = new Set<string>(); JSON.stringify(plans).replace(/https:\/\/[^\s"<>)]+/g, (u) => { const h = host(u); if (h) known.add(h); return u; });
  const open = l.offers.filter((o) => !market.no[o.key] && !tiers.has(market.same[o.key] ?? "")), by = new Map<string, Offer[]>(), say = (o: { name: string; page?: string; company?: string; usd?: number }, why: string) => notes.push(`- ${[o.company, o.name].filter(Boolean).join(": ").slice(0, 90).replace(/[`<>[\]|]/g, "")}${o.usd ? `, $${o.usd}` : ""}${o.page ? ` (${o.page})` : ""}. ${why}`);
  const put = (p: any, keys: Record<string, string>, o: { name: string; page?: string }) => { const bad = ids.has(p.id) ? ["its name is taken"] : passes(p); if (bad.length) return say(o, `It didn't pass: ${bad[0]}.`); if (add.length >= MOST) return say(o, `More than ${MOST} in a day, so it waits for tomorrow.`); add.push(p); ids.add(p.id); Object.assign(same, keys); };
  const leads = l.leads.filter((x) => !market.no[`md:${x.id}`] && !market.same[`md:${x.id}`]), taken = new Set<string>();
  for (const x of leads) {
    const name = aName(x.name), page = address(x.page); if (!name || !page) { say(x, "Its name or its address isn't one we can use."); continue; }
    if ([...l.shut ?? []].some((h) => host(page) === h || host(page)?.endsWith(`.${h}`))) { say(x, "A list says that this company has closed a plan to new buyers, so somebody must look."); continue; }
    const mine = open.filter((o) => host(o.page) && host(o.page) === host(page)); mine.forEach((o) => taken.add(o.key));
    const id = slug(x.id), t = mine.length ? sizes(id, mine) : { tiers: [{ id, name }], keys: {} }; put(blank({ id, company: name.split(" ")[0]!, name, page, from: x.id, day, tiers: t.tiers }), { ...t.keys, [`md:${x.id}`]: id }, x);
  }
  for (const o of open) if (!taken.has(o.key)) { const h = host(o.page); if (!h) say(o, "No address of the company's own."); else if (known.has(h)) say(o, "A size we don't hold, from a company that we do."); else by.set(h, [...(by.get(h) ?? []), o]); }
  for (const [h, g] of by) {
    if (new Set(g.map((o) => o.list)).size < 2) { g.forEach((o) => say(o, "Only one list has it, so somebody must look.")); continue; }
    const company = g.map((o) => aName(o.company)).find(Boolean) ?? h.split(".").at(-2)!.replace(/^./, (c) => c.toUpperCase()), id = slug(company), t = sizes(id, g); put(blank({ id, company, name: company, page: g[0]!.page!, day, tiers: t.tiers }), t.keys, g[0]!);
  }
  return { add, same, notes };
}
/** The same size in two lists is one size: by its price, then by its name. */
function sizes(id: string, l: Offer[]): { tiers: { id: string; name: string; offers: Offer[] }[]; keys: Record<string, string> } {
  const g = new Map<string, Offer[]>(); for (const o of l) { const k = `${o.usd}${o.seat ? "s" : ""}`; g.set(k, [...(g.get(k) ?? []), o]); }
  const keys: Record<string, string> = {}, used = new Set<string>(), tiers = [...g.values()].sort((a, b) => a[0]!.usd! - b[0]!.usd!).map((os) => { const name = os.map((o) => aName(o.name)).filter((x) => x !== undefined).sort((a, b) => a.length - b.length)[0] ?? `At $${os[0]!.usd}`; let t = `${id}-${slug(name)}`; while (used.has(t)) t += "-2"; used.add(t); for (const o of os) keys[o.key] = t; return { id: t, name, offers: os }; });
  return { tiers, keys };
}
/** One decision to a line, so that each reads as one line in the history. */
export const written = (m: Market) => { const part = (o: Record<string, string>) => `{\n${Object.keys(o).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(o[k])}`).join(",\n")}\n }`; return `{\n "same": ${part(m.same)},\n "no": ${part(m.no)}\n}\n`; };

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const words = process.argv.slice(2), at = words.indexOf("--notes"), to = at < 0 ? undefined : words.splice(at, 2)[1], [md, allai, which, day] = words.filter((w) => w !== "--write");
  if (!md || !allai || !which || !/^\d{4}-\d\d-\d\d$/.test(day ?? "")) { console.error("Use: node tools/market.ts <models.dev> <open-data> <whichaiplan-data> <YYYY-MM-DD> [--write] [--notes file]"); process.exit(2); }
  const data = (p: string) => fileURLToPath(new URL(`../data/${p}`, import.meta.url)), plans = readdirSync(data("plans/")).filter((f) => f.endsWith(".json")).map((f) => json(data(`plans/${f}`))), market = json(data("market.json")) as Market, up = json(data("upstream.json")), needs = json(data("needs.json"));
  const o = offers(allai, which), leads = existsSync(join(md, "providers")) ? discover(md, plans, {}).map((x) => ({ ...x, id: x.id.replace(/^plan:/, "") })) : [], lists = Object.entries(o.dates);
  // Each new one is joined with all the others, as the build will do, before it is let in.
  const passes = (p: any) => assemble([...plans, p], { ...up, providers: { ...up.providers, ...(p.models_from ? { [p.models_from]: {} } : {}) } }, needs, {}, day!).problems;
  const x = intake({ offers: o.offers, leads, shut: o.shut }, plans, market, day!, passes), stale = lists.flatMap(([u, d]) => !d ? [`- ${u} couldn't be read today.`] : Date.parse(day!) - Date.parse(d) > FAR * 864e5 ? [`- ${u} was last brought up to date on ${d}. Look for another.`] : []), waits = [...plans, ...x.add].filter(unread).map((p) => `- ${p.company} ${p.name}: ${/https:\S+/.exec(p.routes[0].steps[0]?.do ?? "")?.[0] ?? ""}`);
  if (!leads.length && !existsSync(join(md, "providers"))) stale.push(`- ${LISTS.md} couldn't be read today.`);
  if (words.includes("--write") && x.add.length) { for (const p of x.add) writeFileSync(data(`plans/${p.id}.json`), `${JSON.stringify(p, null, 2)}\n`); writeFileSync(data("market.json"), written({ same: { ...market.same, ...x.same }, no: market.no })); }
  const body = [...(x.add.length ? ["", "## Plans that came in today", ...x.add.map((p) => `- ${p.company} ${p.name}`)] : []), ...(x.notes.length ? ["", "## In somebody's list, and not here", ...x.notes, "", "To settle one, write it in `data/market.json`."] : []), ...(stale.length ? ["", "## Lists to look at", ...stale] : []), ...(waits.length ? ["", "## Plans here whose own pages nobody has read yet", "They answer \"not checked\" to every rule, and never yes.", ...waits] : [])].join("\n");
  if (to) writeFileSync(to, body ? `${body}\n` : ""); console.log(`${o.offers.length} sizes and ${leads.length} leads looked at. ${x.add.length} came in, ${x.notes.length} wait, ${waits.length} are unread.\n${body}`);
}
