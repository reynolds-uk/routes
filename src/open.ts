// The usual way in: opens the registry that came with the package or the newer copy on this machine, and keeps it fresh.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { KeyLike } from "node:crypto";
import { Cache, type Refresh } from "./cache.ts";
import { Routes, type Registry } from "./index.ts";

export const ADDRESS = "https://routes.sh/v2/registry.json";
const here = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));

export interface OpenOptions {
  /** Where the copy is kept. Default: ROUTES_HOME, or ~/.routes. */
  home?: string;
  /** Where new registries come from. Default: ROUTES_ADDRESS, or routes.sh. `false`, or "off": never ask. */
  address?: string | false;
  publicKey?: KeyLike;
  hours?: number;
  get?: typeof fetch;
  now?: () => Date;
}
export interface Live {
  /** The engine over the newest registry held. Ask for it each time: it moves on after a refresh. */
  readonly routes: Routes;
  refresh(force?: boolean): Promise<Refresh>;
  rollback(): Promise<boolean>;
  /** Starts a refresh if one is due, and waits for it no longer than `ms`. Never throws. */
  settle(ms?: number): Promise<void>;
}

export async function open(o: OpenOptions = {}): Promise<Live> {
  const now = o.now ?? (() => new Date()), home = o.home ?? process.env.ROUTES_HOME ?? join(homedir(), ".routes");
  const wanted = o.address ?? process.env.ROUTES_ADDRESS ?? ADDRESS, address = wanted === false || wanted === "off" ? undefined : wanted;
  const cache = new Cache({ file: join(home, "registry.json"), schema: here("schema/registry.schema.json"), ...(address ? { address } : {}), ...(o.publicKey ? { publicKey: o.publicKey } : {}), ...(o.get ? { get: o.get } : {}) });
  const seed = here("v2/registry.json") as Registry, held = await cache.read();
  let routes = new Routes(held && (held.registry.built >= seed.built || held.skip) ? held.registry : seed, now), tried = 0, going: Promise<unknown> | undefined;
  const refresh = async (force = false) => {
    const r = await cache.refresh(force ? 0 : o.hours ?? 24, now());
    if (r.registry && (r.state === "new" || r.registry.built >= routes.registry.built)) routes = new Routes(r.registry, now);
    return r;
  };
  return {
    get routes() { return routes; },
    refresh,
    async rollback() { const r = await cache.rollback(now()); if (r) routes = new Routes(r, now); return !!r; },
    async settle(ms = 2000) {
      if (!going && Date.now() - tried > 36e5) { tried = Date.now(); going = refresh().catch(() => {}).finally(() => { going = undefined; }); }
      if (going) { let t: NodeJS.Timeout; await Promise.race([going, new Promise((r) => { t = setTimeout(r, ms); })]); clearTimeout(t!); }
    },
  };
}
