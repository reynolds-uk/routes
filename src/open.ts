// The usual way in: opens the registry that came with the package or the newer copy on this machine, and keeps it fresh.
import { closeSync, mkdirSync, openSync, readFileSync, readSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { KeyLike } from "node:crypto";
import { Cache, type Refresh } from "./cache.ts";
import { carry, type Carried, type Hand, type Job, type Options, type Way } from "./carry.ts";
import { sound, type Credits } from "./credits.ts";
import { fileLedger } from "./ledger.ts";
import { affected, Routes, type Registry, type Workflow } from "./index.ts";

export const ADDRESS = "https://routes.sh/v2/registry.json";
const here = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));

export interface OpenOptions {
  /** Where the copy is kept. Default: ROUTES_HOME, or ~/.routes. */
  home?: string;
  /** Where new registries come from. Default: ROUTES_ADDRESS, or routes.sh. `false`, or "off": never ask. */
  address?: string | false;
  publicKey?: KeyLike;
  /** The least time between two requests, in hours. Default: ROUTES_REFRESH_HOURS, or 24. */
  hours?: number;
  get?: typeof fetch;
  now?: () => Date;
}
export interface Live {
  /** The engine over the newest registry held. Ask for it each time: it moves on after a refresh. */
  readonly routes: Routes;
  refresh(force?: boolean): Promise<Refresh>;
  rollback(): Promise<boolean>;
  /** Keeps an eye on an app's own jobs for as long as the app runs. See `Watch`. */
  watch(o: WatchOptions): Watch;
  /** Does a job through the caller's own `attempt`, moving to the next allowed way when a plan runs out, and to a bigger model when the caller's check fails. See `Job`. What it learns is kept in state.json, unless another ledger is given. */
  carry<T>(job: Job, attempt: (w: Way, h: Hand) => Promise<T>, o?: Options<T>): Promise<Carried<T>>;
  /** Starts a refresh if one is due, and waits for it no longer than `ms`. Never throws. */
  settle(ms?: number): Promise<void>;
}

export type Affected = ReturnType<typeof affected>[number];
export interface News {
  /** "registry": something in the market changed. "time": nothing new came, but a trial ended or a fact grew old. */
  cause: "registry" | "time"; built: string; flows: Affected[]; changes: number;
}
export interface WatchOptions {
  flows: Workflow[] | (() => Workflow[]);
  /** Told only when one of the app's own jobs is touched. */
  onNews: (n: News) => void | Promise<void>;
  /** Told when the address stops or starts answering, or sends something that is refused. */
  onState?: (s: { state: "online" | "offline" | "refused"; why?: string }) => void;
  /** How often to look, in minutes. The address itself is asked no more than `hours` allows. Default 60. 0: only when `tick` is called. */
  minutes?: number;
}
export interface Watch { tick(): Promise<void>; stop(): void }

/** Whether the first of two copies is at least as new. On one day the software that wrote it decides, so that an update is never held back by the copy a machine fetched that morning. */
const asNew = (a: Registry, b: Registry) => { const n = (r: Registry) => String(r.software ?? "0").split(".").map(Number), x = n(a), y = n(b), i = [0, 1, 2].find((k) => (x[k] ?? 0) !== (y[k] ?? 0)); return a.built !== b.built ? a.built > b.built : i === undefined || (x[i] ?? 0) > (y[i] ?? 0); };
export async function open(o: OpenOptions = {}): Promise<Live> {
  const now = o.now ?? (() => new Date()), home = o.home ?? process.env.ROUTES_HOME ?? join(homedir(), ".routes");
  const wanted = o.address ?? process.env.ROUTES_ADDRESS ?? ADDRESS, address = wanted === false || wanted === "off" ? undefined : wanted;
  const cache = new Cache({ file: join(home, "registry.json"), schema: here("schema/registry.schema.json"), ...(address ? { address } : {}), ...(o.publicKey ? { publicKey: o.publicKey } : {}), ...(o.get ? { get: o.get } : {}) });
  const envHours = Number(process.env.ROUTES_REFRESH_HOURS ?? ""), hours = o.hours ?? (process.env.ROUTES_REFRESH_HOURS && envHours >= 0 ? envHours : 24), pause = Math.min(36e5, hours * 36e5);
  // ROUTES_SEED: a registry file to begin from, in place of the one that came with the program.
  const seed = (process.env.ROUTES_SEED ? JSON.parse(readFileSync(process.env.ROUTES_SEED, "utf8")) : here("v2/registry.json")) as Registry, held = await cache.read();
  let routes = new Routes(held && (asNew(held.registry, seed) || held.skip) ? held.registry : seed, now), tried = 0, going: Promise<unknown> | undefined;
  // Prices by use travel in a file of their own, beside the registry. Without them everything else answers as before.
  const file = join(home, "credits.json"), from = (f: string | URL): Credits | undefined => { try { return sound(JSON.parse(readFileSync(f, "utf8"))); } catch { return undefined; } }, own = new URL("../v2/credits.json", import.meta.url);
  // The day stands at the head of each file, so only the newer of the two is read whole.
  const dayOf = (f: string | URL) => { let n: number | undefined; try { n = openSync(f, "r"); const b = Buffer.alloc(600); return /"read": ?"(\d{4}-\d\d-\d\d)"/.exec(b.toString("utf8", 0, readSync(n, b, 0, 600, 0)))?.[1]; } catch { return undefined; } finally { if (n !== undefined) closeSync(n); } };
  const first = () => { const k = dayOf(file), c = dayOf(own); return k && c && k < c ? from(own) : from(file) ?? from(own); };
  let credits: Credits | undefined, looked = false; const held_ = () => { if (!looked) { looked = true; credits = first(); } return credits; }, beside = () => { routes.credits = held_; }; beside();
  const write = (f: string, text: string) => { mkdirSync(home, { recursive: true, mode: 0o700 }); writeFileSync(`${f}.${process.pid}.new`, text, { mode: 0o600 }); renameSync(`${f}.${process.pid}.new`, f); };
  // Its mark, so that it is sent again only when it has changed. The mark counts only while prices at least that new are held here, and only for the address it came from.
  const marked = `${file}.mark`, mark = (): string | undefined => { try { const m = JSON.parse(readFileSync(marked, "utf8")); return typeof m.tag === "string" && m.from === address && (held_()?.read ?? "") >= m.read ? m.tag : undefined; } catch { return undefined; } };
  const prices = async () => { if (!address) return; try {
    const tag = mark(), r = await (o.get ?? fetch)(new URL("credits.json", address), { redirect: "error", signal: AbortSignal.timeout(15_000), ...(tag ? { headers: { "if-none-match": tag } } : {}) }); if (!r.ok || Number(r.headers.get("content-length") ?? 0) > 5_000_000) return;
    const t = await r.text(), next = t.length < 5_000_000 ? sound(JSON.parse(t)) : undefined; if (!next) return; if (next.read >= (held_()?.read ?? "")) { write(file, JSON.stringify(next)); credits = next; beside(); }
    const got = r.headers.get("etag"); if (got) write(marked, JSON.stringify({ tag: got, read: next.read, from: address }));
  } catch { /* the prices held go on answering, with their day */ } };
  const refresh = async (force = false) => {
    const asked = (await cache.read())?.asked, r = await cache.refresh(force ? 0 : hours, now()); if (r.state === "new" || (r.state === "same" && (await cache.read())?.asked !== asked)) await prices();
    if (r.registry && (r.state === "new" || asNew(r.registry, routes.registry))) { routes = new Routes(r.registry, now); beside(); }
    return r;
  };
  return {
    get routes() { return routes; },
    refresh,
    async rollback() { const r = await cache.rollback(now()); if (r) { routes = new Routes(r, now); beside(); } return !!r; },
    watch(w) {
      const flows = () => typeof w.flows === "function" ? w.flows() : w.flows, one = (r: Routes, f: Workflow) => { const a = r.one(f.route, f.need); return a ? JSON.stringify([a.status, a.no.map((x) => x.why), a.unsure.map((x) => x.why)]) : "gone"; };
      let seen = routes.registry, last = new Map(flows().map((f) => [f.id, one(routes, f)])), state = "online", busy: Promise<void> | undefined, stopped = false;
      const look = async () => {
        const r = await refresh().catch((e: Error) => ({ state: "offline" as const, why: e.message })), next = r.state === "offline" || r.state === "refused" ? r.state : "online";
        if (stopped) return;
        if (next !== state) { state = next; w.onState?.({ state: next, ...(r.why ? { why: r.why } : {}) }); }
        const mine = flows(), moved = routes.registry !== seen, before = new Map(last), hit = moved ? affected(seen, routes.registry, mine, now()) : [];
        // Time alone can change an answer: compare each job with the last answer it was given.
        const aged = mine.filter((f) => before.has(f.id) && before.get(f.id) !== one(routes, f) && !hit.some((h) => h.flow === f.id));
        const changes = moved ? new Set(hit.flatMap((h) => h.changes)).size : 0;
        const next_seen = routes.registry, next_last = new Map(mine.map((f) => [f.id, one(routes, f)]));
        if (hit.length) await w.onNews({ cause: "registry", built: next_seen.built, flows: hit, changes });
        if (aged.length) await w.onNews({ cause: "time", built: next_seen.built, changes: 0, flows: aged.map((f) => { const a = routes.one(f.route, f.need); return { flow: f.id, route: f.route, before: before.get(f.id) === "gone" ? "gone" as const : JSON.parse(before.get(f.id)!)[0], after: a?.status ?? "gone" as const, because: a ? [...a.no, ...a.unsure] : [], changes: [], others_that_fit: a?.verdict === "fits" ? [] : routes.evaluate(f.need).filter((x) => x.verdict === "fits" && x.route !== f.route).map((x) => x.route) }; }) });
        seen = next_seen; last = next_last; // only now: if the app could not take the news, it is told again next time
      };
      const tick = () => (busy ??= look().finally(() => { busy = undefined; })), minutes = w.minutes ?? 60;
      const timer = minutes > 0 ? setInterval(() => void tick().catch(() => {}), minutes * 6e4) : undefined;
      timer?.unref();
      return { tick, stop() { stopped = true; if (timer) clearInterval(timer); } };
    },
    carry(job, attempt, o = {}) { return carry(() => routes, job, attempt, { now: () => now().getTime(), ...o, ledger: o.ledger ?? fileLedger(join(home, "state.json")) }); },
    async settle(ms = 2000) {
      if (!going && Date.now() - tried >= pause) { tried = Date.now(); going = refresh().catch(() => {}).finally(() => { going = undefined; }); }
      if (going) { let t: NodeJS.Timeout; await Promise.race([going, new Promise((r) => { t = setTimeout(r, ms); })]); clearTimeout(t!); }
    },
  };
}
