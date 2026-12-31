// What an AI company's answer means for a job: out of allowance, busy, signed out, the model gone, or a fault of our own.
// And what is left of a plan, from whatever a company or its program already says. No key is needed or seen here.
export type Kind = "limit" | "busy" | "sign_in" | "pay" | "no_model" | "bad_request" | "refused" | "stalled" | "failed";
export interface Signal { kind: Kind; /** When it opens again, if that was said. */ until?: string; /** The limit is on this model alone, not the whole plan. */ model_only?: true; say: string; /** The program's own last words, when we don't know them. Shown to its owner, never kept. */ words?: string }
/** How much of one window is used, from 0 to 1, and when it starts again. */
export interface Meter { window: string; used: number; resets?: string }

const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR, WEEK = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"], MONTH = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const iso = (n: number) => new Date(n).toISOString(), obj = (v: unknown): v is Record<string, any> => v !== null && typeof v === "object" && !Array.isArray(v);
/** An hour, a day or a moment, as programs write them: "resets 3:45pm", "try again at Mar 20th, 2027 3:36 PM", "in 1 day 2 hours", a number of seconds. In this machine's own time zone, as they are. */
export function when(text: string, now: number): number | undefined {
  const s = text.toLowerCase().replace(/ /g, " ");
  const stamp = /\b(20\d\d-\d\d-\d\dt[\d:.]+(?:z|[+-]\d\d:?\d\d))/.exec(s); if (stamp) { const t = Date.parse(stamp[1]!.toUpperCase()); if (!Number.isNaN(t)) return t; }
  const span = /\b(?:in|after|wait)\s+((?:[\d.]+\s*(?:days?|d|hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b[\s,and]*)+)/.exec(s);
  if (span) { let ms = 0; for (const [, n, u] of span[1]!.matchAll(/([\d.]+)\s*(d|h|m|s)/g)) ms += Number(n) * { d: DAY, h: HOUR, m: MIN, s: 1000 }[u as "d"]; if (ms > 0) return now + ms; }
  const clock = /\b(\d{1,2})(?::(\d\d))?\s*(am|pm)\b|\b(\d{1,2}):(\d\d)\b/.exec(s); if (!clock) return undefined;
  const h = clock[3] ? (Number(clock[1]) % 12) + (clock[3] === "pm" ? 12 : 0) : Number(clock[4]), m = Number(clock[2] ?? clock[5] ?? 0); if (h > 23 || m > 59) return undefined;
  const at = new Date(now); at.setHours(h, m, 0, 0);
  const date = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? ?(20\d\d))?/.exec(s);
  if (date) { at.setFullYear(date[3] ? Number(date[3]) : at.getFullYear(), MONTH.indexOf(date[1]!), Number(date[2])); if (!date[3] && at.getTime() < now - DAY) at.setFullYear(at.getFullYear() + 1); return at.getTime(); }
  const day = /\b(sun|mon|tue|wed|thu|fri|sat)[a-z]* \d/.exec(s); if (day) { let n = (WEEK.indexOf(day[1]!) - at.getDay() + 7) % 7; if (!n && at.getTime() <= now) n = 7; at.setDate(at.getDate() + n); return at.getTime(); }
  return at.getTime() <= now ? at.getTime() + DAY : at.getTime();
}

const header = (h: unknown, k: string): string | undefined => { const v = h && typeof (h as Headers).get === "function" ? (h as Headers).get(k) : obj(h) ? Object.entries(h).find(([n]) => n.toLowerCase() === k)?.[1] : undefined; return v === null || v === undefined ? undefined : String(v); };
const after = (h: unknown, now: number): number | undefined => {
  const ms = Number(header(h, "retry-after-ms")); if (ms > 0) return now + ms;
  const r = header(h, "retry-after"); if (r) { const n = Number(r); if (n > 0) return now + n * 1000; const t = Date.parse(r); if (t > now) return t; }
  const u = Number(header(h, "anthropic-ratelimit-unified-reset")); return u * 1000 > now ? u * 1000 : undefined;
};
/** Words that mean each thing, most telling first. They are only ever read in an error, never in an AI's answer. */
const WORDS: [Kind, RegExp][] = [
  ["pay", /credit balance is too low|insufficient[ _](?:credits?|balance|funds|quota)|(?:out of|run out of|ran out of) (?:usage )?credits|spending-limit|billing[_ ](?:error|hard limit)|payment required|spend limit reached/i],
  ["limit", /usage[ _]?limit|(?:session|weekly|daily|monthly|5-hour|opus|sonnet|fable) limit|quota (?:exceeded|reached|exhausted)|exceeded your (?:current )?quota|usage exceeded|hit your .{0,30}limit|allowance (?:is )?(?:used up|exhausted)|limit (?:reached|exceeded)|token[ _]plan[ _]exhausted|free-usage-exhausted|(?:premium request|ai credit)s? .{0,40}(?:exceeded|used|allowance|limit)|quota_exceeded/i],
  ["busy", /overloaded|high (?:load|demand)|temporarily (?:limiting|unavailable)|rate[ _]?limit|too many requests|slow down|server[ _]error|service unavailable|bad gateway|timed? ?out|econnreset|enotfound|fetch failed/i],
  ["no_model", /model[ _]not[ _]found|not a recognized model|no such model|unknown model|model .{0,80}(?:not found|is not available|does not exist|isn't available|has been (?:retired|removed|deprecated)|is not supported)/i],
  ["sign_in", /not logged in|authentication|unauthori[sz]ed|invalid (?:x-)?api[ -]?key|sign in again|please run \/login|oauth|token (?:has )?expired|entitlementerror/i],
  ["bad_request", /invalid[ _]request|context[ _](?:length|window)|too large|prompt is too long|max[ _]output[ _]tokens/i],
];
const SAY: Record<Kind, string> = { limit: "The allowance is used up", busy: "The service is busy", sign_in: "It isn't signed in, or the key was refused", pay: "It asks for payment", no_model: "The model isn't there", bad_request: "The request itself was turned down", refused: "It was refused", stalled: "It stopped saying anything", failed: "It failed, and didn't say why in words we know" };
/** Codes the programs and companies give themselves. */
const CODE: Record<string, Kind> = { rate_limit: "busy", rate_limit_error: "busy", overloaded: "busy", overloaded_error: "busy", server_error: "busy", authentication_failed: "sign_in", oauth_org_not_allowed: "sign_in", account_on_hold: "sign_in", billing_error: "pay", invalid_request: "bad_request", max_output_tokens: "bad_request", model_not_found: "no_model", unauthorized: "sign_in", badrequest: "bad_request", contextwindowexceeded: "bad_request", usagelimitexceeded: "limit", usage_limit_reached: "limit", insufficient_quota: "pay" };

/** Reads what went wrong. `error` may be a thrown error, a response an app has kept (status, headers, body), or a program's own words. */
export function signal(error: unknown, now = Date.now()): Signal {
  const e = obj(error) || error instanceof Error ? error as Record<string, any> : { message: String(error ?? "") }, status = Number(e.status ?? e.statusCode ?? e.api_error_status ?? e.response?.status) || 0, headers = e.headers ?? e.response?.headers;
  const body = e.body ?? e.error ?? e.data ?? e.cause, words = [e.message, typeof body === "string" ? body : obj(body) ? JSON.stringify(body) : "", e.result].filter((x) => typeof x === "string").join(" ").slice(0, 20_000);
  const code = String(e.code ?? (obj(body) ? body.code ?? body.type ?? body.error?.code ?? body.error?.type : "") ?? "").toLowerCase();
  const read = WORDS.find(([, re]) => re.test(words))?.[0], by = CODE[code];
  let kind: Kind = read === "limit" || read === "pay" ? read : by ?? (status === 401 ? "sign_in" : status === 402 ? "pay" : status === 404 ? read ?? "no_model" : status === 429 || status === 408 || status >= 500 ? "busy" : status === 403 ? read ?? "refused" : read ?? (status === 400 || status === 413 || status === 422 ? "bad_request" : "failed"));
  const until = obj(e.usage_limit) && Number(e.usage_limit.resets_at) ? Number(e.usage_limit.resets_at) * 1000 : after(headers, now) ?? (kind === "limit" || kind === "busy" ? when(words, now) : undefined);
  if (obj(e.usage_limit)) kind = "limit";
  // "Too many requests", with a wait of more than ten minutes, is an allowance and not a rush.
  if (kind === "busy" && until !== undefined && until - now > 10 * MIN) kind = "limit";
  return { kind, ...(until !== undefined && until > now ? { until: iso(until) } : {}), ...(kind === "limit" && /\b(?:opus|sonnet|haiku|fable) limit/i.test(words) ? { model_only: true as const } : {}), say: SAY[kind], ...(kind === "failed" || kind === "bad_request" || kind === "refused" ? { words: words.replace(/\x1b\[[\d;]*m/g, "").replace(/\s+/g, " ").trim().slice(-300) } : {}) };
}

const share = (v: unknown): number | undefined => { const n = typeof v === "string" ? Number(v.replace("%", "")) : v; return typeof n === "number" && Number.isFinite(n) ? Math.min(1, Math.max(0, n / 100)) : undefined; };
const moment = (v: unknown, now: number): string | undefined => { const n = typeof v === "string" && /^\d+(\.\d+)?$/.test(v) ? Number(v) : v, t = typeof n === "number" ? (n > 1e12 ? n : n > 1e9 ? n * 1000 : now + n * 1000) : typeof n === "string" ? Date.parse(n) : NaN; return Number.isNaN(t) ? undefined : iso(t); };
const minutes = (m: unknown) => m === 300 ? "5 hours" : m === 10080 ? "week" : typeof m === "number" ? m % 1440 === 0 ? `${m / 1440} days` : m % 60 === 0 ? `${m / 60} hours` : `${m} minutes` : undefined;
/** What is left, from what a company or its program said. It knows these shapes; anything else gives nothing, never a guess:
 *  Claude Code's `rate_limits` and its /usage report, Codex's `account/rateLimits/read`, OpenCode Go's `usage`, as its server and OpenCode 2 give it, and answer headers. */
export function meters(said: unknown, now = Date.now()): Meter[] {
  const out: Meter[] = [], put = (window: string, used: number | undefined, resets?: string) => { if (used !== undefined) out.push({ window, used, ...(resets ? { resets } : {}) }); };
  if (obj(said)) {
    const c = said.rate_limits; if (obj(c)) for (const [k, w] of [["five_hour", "5 hours"], ["seven_day", "week"]] as const) if (obj(c[k])) put(w, share(c[k].used_percentage), moment(c[k].resets_at, now));
    // Claude Code's own /usage report. A row for one model only is left out: it says nothing of the plan as a whole.
    if (obj(c) && Array.isArray(c.limits)) for (const [k, w] of [["session", "5 hours"], ["weekly_all", "week"]] as const) { const l = c.limits.find((y: unknown) => obj(y) && y.kind === k); if (l) put(w, share(l.percent), moment(l.resets_at, now)); }
    const x = said.rateLimitsByLimitId?.codex ?? said.rateLimits; if (obj(x)) for (const k of ["primary", "secondary"]) if (obj(x[k])) put(minutes(x[k].windowDurationMins) ?? k, share(x[k].usedPercent), moment(x[k].resetsAt, now));
    const o = said.usage ?? said.go; if (obj(o)) for (const [k, w] of [["rolling", "5 hours"], ["weekly", "week"], ["monthly", "month"]] as const) if (obj(o[k])) put(w, o[k].status === "rate-limited" || o[k].limited === true ? 1 : share(o[k].percent), moment(o[k].resetsAt, now));
  }
  const h = obj(said) && said.headers !== undefined ? said.headers : said;
  if (!out.length) for (const [k, w] of [["5h", "5 hours"], ["7d", "week"]] as const) { const u = Number(header(h, `anthropic-ratelimit-unified-${k}-utilization`) ?? NaN); if (Number.isFinite(u)) put(w, Math.min(1, Math.max(0, u)), moment(header(h, `anthropic-ratelimit-unified-${k}-reset`), now)); }
  if (!out.length) for (const [k, w] of [["requests", "requests"], ["tokens", "tokens"]] as const) { const l = Number(header(h, `x-ratelimit-limit-${k}`) ?? NaN), r = Number(header(h, `x-ratelimit-remaining-${k}`) ?? NaN); if (l > 0 && r >= 0) { const t = header(h, `x-ratelimit-reset-${k}`), at = t ? when(`in ${t.replace(/(\d)(?=[a-z])/g, "$1 ").replace(/([a-z])(?=\d)/g, "$1 ")}`, now) : undefined; put(w, 1 - Math.min(1, r / l), at ? iso(at) : undefined); } }
  return out;
}
/** The company's own word on whether ordinary use of the plan is allowed now. Codex gives one, and says that it must not be worked out from percentages or reset times. Nothing said is nothing known. */
export function mayUse(said: unknown): boolean | undefined { if (!obj(said)) return undefined; if (typeof said.ordinaryUsageAllowed === "boolean") return said.ordinaryUsageAllowed; const x = said.rateLimitsByLimitId?.codex ?? said.rateLimits; return obj(x) && typeof x.rateLimitReachedType === "string" ? false : undefined; }
/** Whether the account can go on past the plan for money, as the program itself says: Claude Code's usage credits, and Codex's bought credits. Automatic reload keeps a balance, so an account that holds none has none coming. Nothing said is nothing known. */
export function goesOn(said: unknown): boolean | undefined { if (!obj(said)) return undefined; const c = said.rate_limits; if (obj(c) && obj(c.extra_usage) && typeof c.extra_usage.is_enabled === "boolean") return c.extra_usage.is_enabled; const x = said.rateLimitsByLimitId?.codex ?? said.rateLimits; return obj(x) && obj(x.credits) && typeof x.credits.hasCredits === "boolean" ? x.credits.hasCredits || x.credits.unlimited === true : undefined; }
/** The tightest window still running: how much is left, and when it opens again. A window that has started again since is full. */
export function left(m: Meter[], now = Date.now()): { left: number; resets?: string; window: string } | undefined {
  const l = m.map((x) => ({ window: x.window, left: x.resets && Date.parse(x.resets) <= now ? 1 : 1 - x.used, ...(x.resets ? { resets: x.resets } : {}) })).sort((a, b) => a.left - b.left || (b.resets ?? "").localeCompare(a.resets ?? "")); return l[0];
}

/** How long a window is. A month is taken as 30 days. */
export const span = (w: string): number | undefined => { const m = /^(\d+) (hours?|days?|minutes?)$/.exec(w); return m ? Number(m[1]) * (m[2]!.startsWith("h") ? HOUR : m[2]!.startsWith("d") ? DAY : MIN) : w === "week" ? 7 * DAY : w === "month" ? 30 * DAY : w === "day" ? DAY : undefined; };
/** The window that won't last until it starts again, if it goes on as it has since it began: the longest such, because a short one is soon new by itself. */
export function paceOf(m: Meter[], now = Date.now()): { m: Meter; len: number; end: number; out_at: number } | undefined {
  return m.flatMap((m) => { const len = span(m.window), end = m.resets ? Date.parse(m.resets) : NaN; if (!len || !(end > now) || m.used >= 1) return []; const gone = Math.max(now - (end - len), 1), out_at = now + (1 - m.used) * gone / m.used; return m.used >= 0.2 && gone >= len * 0.08 && out_at < end - len * 0.08 ? [{ m, len, end, out_at }] : []; }).sort((a, b) => b.len - a.len)[0];
}
