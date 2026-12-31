// Models bought by use, with credits and no plan: who sells each, under what name and at what price. Second-hand, from models.dev, with the day.
// Routes doesn't vouch for a seller. It spends with one only if its owner named it and said how much.
/** The name to ask the seller for, then US dollars for a million tokens: in, out, and in again from its cache. */
export type Row = [ask: string, input: number, output: number, cached?: number];
export interface Seller { name: string; page: string; env?: string[]; models: Record<string, Row> }
export interface Credits { version: 1; source: string; licence: string; read: string; note?: string; /** Names models.dev uses for things that are plans, and the plan each is. */ plans: Record<string, string>; sellers: Record<string, Seller> }
export interface Tokens { input: number; output: number; cached?: number }

const price = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1e5, line = (v: unknown, most = 200): v is string => typeof v === "string" && v.length <= most && !/[\x00-\x1f\x7f-\x9f]/.test(v);
/** Only what has the right shape is kept. These names are shown on screens and given to programs, so nothing odd gets through. */
export function sound(v: any): Credits | undefined {
  if (v?.version !== 1 || !line(v.source) || !/^\d{4}-\d\d-\d\d$/.test(v.read ?? "") || !v.sellers || typeof v.sellers !== "object") return undefined; const sellers: Record<string, Seller> = {};
  for (const [id, s] of Object.entries<any>(v.sellers)) { if (!/^[a-z0-9][\w.-]{0,60}$/i.test(id) || !line(s?.name, 80) || typeof s.models !== "object") continue; const models: Record<string, Row> = {}; for (const [m, r] of Object.entries<any>(s.models)) if (line(m) && Array.isArray(r) && /^[\w@][\w.:/@+~-]{0,150}$/.test(r[0]) && price(r[1]) && price(r[2]) && (r[3] === undefined || price(r[3]))) models[m] = r.slice(0, 4) as Row; if (Object.keys(models).length) sellers[id] = { name: s.name, page: /^https:\/\//.test(s.page) && line(s.page) ? s.page : "", ...(Array.isArray(s.env) && s.env.every((e: unknown) => /^[A-Z][A-Z0-9_]{0,60}$/.test(String(e))) ? { env: s.env } : {}), models }; }
  return Object.keys(sellers).length ? { version: 1, source: v.source, licence: String(v.licence ?? ""), read: v.read, plans: v.plans && typeof v.plans === "object" ? v.plans : {}, sellers } : undefined;
}
export const usd = (n: number) => n === 0 ? "$0" : n < 0.01 ? `$${Number(n.toPrecision(1))}` : `$${n < 10 && Math.round(n * 1000) / 1000 !== Math.round(n * 100) / 100 ? Math.round(n * 1000) / 1000 : (Math.round(n * 100) / 100).toFixed(Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2)}`;
export const costOf = (r: Row, t: Tokens) => ((t.input - (t.cached ?? 0)) * r[1] + (t.cached ?? 0) * (r[3] ?? r[1]) + t.output * r[2]) / 1e6;
export interface Offer { seller: string; name: string; page: string; ask_for: string; input: number; output: number; cached?: number; maker?: true }
/** Whoever sells a model by use: its maker first, then by name. That is no order of merit. */
export function offers(c: Credits | undefined, model: string): Offer[] {
  const maker = model.split("/")[0]!, own = ({ zhipuai: ["zai", "zhipuai"], moonshotai: ["moonshotai"], "x-ai": ["xai"], google: ["google"] } as Record<string, string[]>)[maker] ?? [maker];
  return Object.entries(c?.sellers ?? {}).flatMap(([seller, s]) => { const r = s.models[model]; return r ? [{ seller, name: s.name, page: s.page, ask_for: r[0], input: r[1], output: r[2], ...(r[3] !== undefined ? { cached: r[3] } : {}), ...(own.includes(seller) ? { maker: true as const } : {}) }] : []; }).sort((a, b) => Number(!!b.maker) - Number(!!a.maker) || a.name.localeCompare(b.name));
}
/** The maker, and those who sell the most of the models held here: a plain count, not a judgement. In order of name. */
export const some = (c: Credits | undefined, l: Offer[], most: number) => { if (l.length <= most) return l; const n = (o: Offer) => Object.keys(c?.sellers[o.seller]?.models ?? {}).length, keep = new Set([...l].sort((a, b) => Number(!!b.maker) - Number(!!a.maker) || n(b) - n(a) || a.name.localeCompare(b.name)).slice(0, most)); return l.filter((o) => keep.has(o)); };
const middle = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2; };
/** What it costs in one line: the maker's price where it sells the model itself, otherwise the middle one. Never "the cheapest": a price far below the rest may be for something less. */
export function priceLine(l: Offer[]): string | undefined {
  if (!l.length) return undefined; const own = l.find((o) => o.maker), paid = l.filter((o) => o.input + o.output > 0), say = (i: number, o: number) => `${usd(i)} for a million tokens in and ${usd(o)} out`;
  return own ? `${own.name}, its maker: ${say(own.input, own.output)}` : paid.length ? `The middle price of ${paid.length} seller${paid.length === 1 ? "" : "s"}: ${say(middle(paid.map((o) => o.input)), middle(paid.map((o) => o.output)))}` : "Free, for now, where it's sold";
}
/** A company that sells its own models by use, and not only other people's. */
export const isMaker = (c: Credits, id: string) => Object.keys(c.sellers[id]?.models ?? {}).some((m) => offers({ ...c, sellers: { [id]: c.sellers[id]! } }, m)[0]?.maker);
/** An account as people name it: "Anthropic API", "OpenRouter". */
export const accountName = (c: Credits | undefined, id: string) => { const n = (c?.sellers[id]?.name ?? id).replace(/ \([^)]*\)$/, ""); return c && isMaker(c, id) && !/\bAPI$/.test(n) ? `${n} API` : n; };
/** The account somebody means by "Anthropic API", "my openrouter key" or "Claude API". `sure`: their words can only mean an account paid by use, and not a plan. */
export function findAccount(c: Credits | undefined, said: string): { id: string; sure: boolean } | undefined {
  if (!c) return undefined; const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, ""), sure = /\b(api|key|credits?|by use|pay as you go|payg|console)\b/i.test(said), core = plain(said.replace(/\b(my|the|an?|api|keys?|credits?|account|paid|pay|by use|as you go|payg|console)\b/gi, "")); if (!core) return undefined;
  const as = ({ claude: "anthropic", chatgpt: "openai", gpt: "openai", codex: "openai", gemini: "google", grok: "xai", glm: "zai", kimi: "moonshotai", qwen: "alibaba" } as Record<string, string>)[core], id = (as && c.sellers[as] ? as : undefined) ?? Object.keys(c.sellers).find((s) => [s, c.sellers[s]!.name, c.sellers[s]!.name.replace(/ \([^)]*\)$/, "")].some((n) => plain(n) === core || plain(n) === plain(said))); return id ? { id, sure } : undefined;
}
/** The accounts offered to somebody who pays by use, in order of name, with none preferred. `first`: makers whose models are in three or more of the plans held, and the three sellers with the most of the models. The rest are the other makers.
 *  @param plans the models of each plan held. */
export function common(c: Credits | undefined, plans: Iterable<string>[]): { id: string; name: string; first: boolean }[] {
  if (!c) return []; const sets = plans.map((p) => new Set(p)), ids = Object.keys(c.sellers), size = (s: string) => Object.keys(c.sellers[s]!.models).length, by = new Map<string, { id: string; plans: number }>();
  // One maker may sell from two places, as Zhipu does under its own name and as Z.ai: one button is enough, and any can still be named.
  for (const id of ids) { const own = Object.keys(c.sellers[id]!.models).filter((m) => offers({ ...c, sellers: { [id]: c.sellers[id]! } }, m)[0]?.maker); if (!own.length) continue; const maker = own[0]!.split("/")[0]!, n = sets.filter((s) => own.some((m) => s.has(m))).length, had = by.get(maker); if (n && (!had || id === "zai")) by.set(maker, { id, plans: n }); }
  const makers = [...by.values()], wide = ids.filter((s) => !isMaker(c, s)).sort((a, b) => size(b) - size(a) || a.localeCompare(b)).slice(0, 3);
  return [...makers.map((m) => ({ id: m.id, first: m.plans >= 3 })), ...wide.map((id) => ({ id, first: true }))].map((x) => ({ ...x, name: accountName(c, x.id) })).sort((a, b) => a.name.localeCompare(b.name));
}
/** Which accounts have a key set in this environment. Only the names are looked at: no key is read. */
export const keysHere = (c: Credits | undefined, env: Record<string, string | undefined>) => Object.entries(c?.sellers ?? {}).filter(([, s]) => s.env?.length && s.env.some((k) => Object.hasOwn(env, k) && env[k] !== "")).map(([id]) => id);
export const month = (now: number) => new Date(now).toISOString().slice(0, 7);
export const nextMonth = (now: number) => { const d = new Date(now); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString(); };
