// Keeps a copy of the registry on the machine and refreshes it when asked. The request carries nothing about anybody.
// If the address is gone for good, the copy goes on answering, and the engine marks what has grown old.
// The software and the registry change separately: this reads any registry of version 2, whatever fields it has gained.
import { createHash, verify, type KeyLike } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { check } from "./schema.ts";
import { diff, type Change, type Registry } from "./index.ts";

export interface Copy { registry: Registry; digest: string; tag?: string; asked: string; skip?: string; /** What the registry came to when it was last checked, and against which rules. While both still match, it needn't be checked again in every run. */ seal?: string }
export interface Refresh { state: "new" | "same" | "offline" | "refused"; registry?: Registry; changes: Change[]; why?: string }
export interface CacheOptions { file: string; schema: Record<string, unknown>; address?: string; publicKey?: KeyLike; get?: typeof fetch }
const MOST = 5_000_000;
const digestOf = (text: string) => createHash("sha256").update(text).digest("hex");
const loopback = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//;

export class Cache {
  private readonly o: CacheOptions;
  private readonly get: typeof fetch;
  constructor(o: CacheOptions) {
    if (o.address && !o.address.startsWith("https://") && !loopback.test(o.address)) throw new Error("routes: the address must begin with https://");
    this.o = o; this.rules = JSON.stringify(o.schema); this.get = o.get ?? ((...a: Parameters<typeof fetch>) => fetch(...a)); // Naming it loads it, so it isn't named until something is really asked for.
  }
  private async load(file: string): Promise<Copy | undefined> {
    try { const c = JSON.parse(await readFile(file, "utf8")) as Copy; if (c.seal && c.seal === this.seal(c.registry)) return c; return check(c.registry, this.o.schema, true).length ? undefined : c; } catch { return undefined; }
  }
  read(): Promise<Copy | undefined> { return this.load(this.o.file); }
  private readonly rules: string;
  private seal(r: Registry): string { return digestOf(`${this.rules}${JSON.stringify(r)}`); }
  /** Only what has been checked is ever written, so it is sealed here. */
  private async write(file: string, c: Copy): Promise<void> {
    await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    const part = `${file}.${process.pid}.new`;
    await writeFile(part, JSON.stringify({ ...c, seal: this.seal(c.registry) }), { mode: 0o600 });
    await rename(part, file);
  }
  /** Keeps a registry, and the one before it. */
  async put(registry: Registry, more: { tag?: string; digest?: string; now?: Date } = {}): Promise<void> {
    const wrong = check(registry, this.o.schema, true);
    if (wrong.length) throw new Error(`routes: ${wrong[0]}`);
    const held = await this.read(), digest = more.digest ?? digestOf(JSON.stringify(registry));
    if (held && held.digest !== digest) await this.write(`${this.o.file}.before`, held);
    await this.write(this.o.file, { registry, digest, ...(more.tag ? { tag: more.tag } : {}), asked: (more.now ?? new Date()).toISOString(), ...(held?.skip ? { skip: held.skip } : {}) });
  }
  /** Goes back to the copy before this one, and won't take this one again. A later registry is still taken. */
  async rollback(now = new Date()): Promise<Registry | undefined> {
    const held = await this.read(), before = await this.load(`${this.o.file}.before`);
    if (!held || !before) return undefined;
    const { tag: _tag, ...rest } = before;
    await this.write(this.o.file, { ...rest, asked: now.toISOString(), skip: held.digest });
    return before.registry;
  }
  /** Asks at most once in `hours`. Anything malformed, unsigned (when a key is set), too big or older is refused, and the copy kept. */
  async refresh(hours = 24, now = new Date()): Promise<Refresh> {
    const held = await this.read(), { address, publicKey, schema } = this.o;
    const keep = (state: Refresh["state"], why?: string): Refresh => ({ state, changes: [], ...(held ? { registry: held.registry } : {}), ...(why ? { why } : {}) });
    if (!address) return keep("same", "no address is set");
    if (held && now.getTime() - Date.parse(held.asked) < hours * 36e5) return keep("same");
    const ask = (url: string, headers: Record<string, string> = {}) => this.get(url, { headers, redirect: "error", signal: AbortSignal.timeout(15_000) });
    let text: string, tag: string | undefined, signature: string | undefined;
    try {
      const r = await ask(address, held?.tag ? { "if-none-match": held.tag } : {});
      if (r.status === 304 && held) { await this.write(this.o.file, { ...held, asked: now.toISOString() }); return keep("same"); }
      if (!r.ok) return keep("offline", `the address answered ${r.status}`);
      if (Number(r.headers.get("content-length") ?? 0) > MOST) return keep("refused", "too big");
      text = await r.text(); tag = r.headers.get("etag") ?? undefined;
      if (publicKey) { const s = await ask(`${address}.sig`); if (!s.ok) return keep("refused", "no signature"); signature = (await s.text()).trim(); }
    } catch (e) { return keep("offline", (e as Error).message); }
    if (text.length > MOST) return keep("refused", "too big");
    if (publicKey && !verify(null, Buffer.from(text), publicKey, Buffer.from(signature!, "base64"))) return keep("refused", "the signature is wrong");
    const digest = digestOf(text);
    if (held?.skip === digest) return keep("refused", "this one was rolled back");
    let next: Registry;
    try { next = JSON.parse(text); } catch { return keep("refused", "not JSON"); }
    const wrong = check(next, schema, true);
    if (wrong.length) return keep("refused", wrong[0]);
    if (held && next.built < held.registry.built) return keep("refused", `older than the copy held (${next.built})`);
    await this.put(next, { digest, now, ...(tag ? { tag } : {}) });
    const changes = held ? diff(held.registry, next) : [];
    return { state: !held || changes.length ? "new" : "same", registry: next, changes };
  }
}
