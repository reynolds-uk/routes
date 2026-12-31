// `routes page`: what is happening here, live, in the owner's own browser. This program serves it on this machine alone, for as long as it is looked at, and then ends.
// The link works once. After that the browser holds a cookie that no page or program can read from it, and only requests from this page itself are obeyed.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { PAGE } from "./localpage.ts";

export interface Shown { [k: string]: unknown }
export interface Wires { /** All that the page shows. */ state: () => Promise<Shown> | Shown; /** What was pressed. Returns what to say about it, if anything. */ press: (what: string, about: Record<string, string>) => Promise<string | undefined> | string | undefined }
export interface Local { url: string; server: Server; /** Settles when nobody has looked for a while, or it was stopped. */ over: Promise<void>; stop: () => void }
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/** @param idle how long nobody may look before it ends, in milliseconds */
export async function serve(w: Wires, idle = 15 * 6e4): Promise<Local> {
  const once = randomBytes(24).toString("base64url"), key = randomBytes(24).toString("base64url"); let link: string | undefined = once, seen = Date.now(), port = 0, end = () => {}; const over = new Promise<void>((f) => { end = f; });
  const heads = (nonce = "") => ({ "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "x-frame-options": "DENY", "cross-origin-resource-policy": "same-origin", "content-security-policy": `default-src 'none'; connect-src 'self'; img-src data:; ${nonce ? `script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; ` : ""}base-uri 'none'; form-action 'none'; frame-ancestors 'none'` });
  const send = (s: ServerResponse, code: number, type: string, body: string, more: Record<string, string> = {}, nonce?: string) => { s.writeHead(code, { ...heads(nonce), "content-type": `${type}; charset=utf-8`, ...more }).end(body); }, json = (s: ServerResponse, code: number, o: unknown) => send(s, code, "application/json", JSON.stringify(o));
  const name = () => `routes_page_${port}`, knows = (q: IncomingMessage) => (q.headers.cookie ?? "").split(/;\s*/).some((c) => { const i = c.indexOf("="); return c.slice(0, i) === name() && same(c.slice(i + 1), key); });
  const body = async (q: IncomingMessage) => { let t = ""; for await (const d of q) { t += d; if (t.length > 10_000) throw new Error("too long"); } const o = JSON.parse(t); if (!o || typeof o !== "object" || Array.isArray(o)) throw new Error("not an object"); return Object.fromEntries(Object.entries(o).filter((x): x is [string, string] => typeof x[1] === "string" && x[1].length < 300)); };
  const server = createServer((q, s) => void (async () => {
    const here = `127.0.0.1:${port}`; if (q.headers.host !== here) return send(s, 421, "text/plain", "This page answers only on this machine.\n"); // A name that somebody points at this machine gets nothing.
    const at = new URL(q.url ?? "/", `http://${here}`).pathname;
    if (q.method === "GET" && link && at.startsWith("/open/") && same(at.slice(6), link)) { link = undefined; return send(s, 303, "text/plain", "", { location: "/", "set-cookie": `${name()}=${key}; HttpOnly; SameSite=Strict; Path=/` }); }
    if (!knows(q)) return send(s, 403, "text/plain", "This link has been used, or isn't yours. For a new one, type: routes page\n"); seen = Date.now();
    if (q.method === "GET" && at === "/") { const n = randomBytes(16).toString("base64"); return send(s, 200, "text/html", PAGE.replaceAll("NONCE", n), {}, n); }
    if (q.method === "GET" && at === "/state") return json(s, 200, await w.state());
    if (q.method === "POST" && at === "/press") { if (q.headers.origin !== `http://${here}` || !/^application\/json\b/.test(q.headers["content-type"] ?? "")) return json(s, 403, { say: "Only this page itself may ask for that." }); let o: Record<string, string>; try { o = await body(q); } catch { return json(s, 400, { say: "That wasn't understood." }); } const said = await w.press(o.what ?? "", o); return json(s, 200, said ? { say: said } : {}); }
    send(s, 404, "text/plain", "Nothing is here.\n");
  })().catch(() => { if (!s.headersSent) json(s, 500, { say: "Something went wrong here. The terminal may say more." }); else s.end(); }));
  await new Promise<void>((f, no) => { server.once("error", no); server.listen(0, "127.0.0.1", f); }); port = (server.address() as AddressInfo).port;
  const stop = () => { clearInterval(watch); server.close(); server.closeAllConnections(); end(); }, watch = setInterval(() => { if (Date.now() - seen > idle) stop(); }, Math.min(idle, 5000));
  return { url: `http://127.0.0.1:${port}/open/${once}`, server, over, stop };
}
