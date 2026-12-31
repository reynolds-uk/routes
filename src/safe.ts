// A copy of the files as they are, before another AI touches them, and the way back to it. In a git project the copy is kept inside git itself, under a
// name of its own (refs/routes/...): no branch, no commit on yours, nothing staged, stashed or pushed. Elsewhere the files are copied to one side.
// What can't be copied is told by name. A copy that isn't whole is never called whole.
import { spawnSync } from "node:child_process";
import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, statSync, symlinkSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";

export interface Copy { kind: "git" | "files" | "none"; /** The commit, or the folder it is in. */ at?: string; /** What was staged, as a tree. */ staged?: string; files: number; /** Not in the copy, and why. */ left_out: { name: string; why: string }[]; /** Set when there is no copy. */ why?: string }
export interface Since { changed: string[]; added: string[]; gone: string[] }
const DAY = 864e5, MB = 1048576, home = () => process.env.ROUTES_HOME ?? join(homedir(), ".routes"), place = (id: string) => join(home(), "copies", id);
/** Files that usually hold keys. A key isn't put anywhere new, not even here. */
const SECRET = /(?:^|\/)(?:\.env(?:\..+)?|\.npmrc|\.netrc|\.pypirc|id_(?:rsa|dsa|ecdsa|ed25519)|[^/]*\.(?:pem|key|p12|pfx|keystore)|credentials(?:\.json)?|service-account[^/]*\.json)$/i, SAMPLE = /\.env\.(?:example|sample|template|dist)$/i;
const secret = (f: string) => SECRET.test(f) && !SAMPLE.test(f), SKIP = new Set(["node_modules", ".git", ".venv", "venv", "__pycache__", ".routes"]), BIG = 50 * MB;
const run = (cwd: string, args: string[], env: NodeJS.ProcessEnv = {}, input?: string) => { const r = spawnSync("git", ["-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null", "-c", "advice.addEmbeddedRepo=false", ...args], { cwd, input, encoding: "utf8", timeout: 120_000, maxBuffer: 200 * MB, env: { ...process.env, GIT_OPTIONAL_LOCKS: "0", GIT_LITERAL_PATHSPECS: "1", LC_ALL: "C", ...env } }); return { ok: r.status === 0, out: r.stdout ?? "", err: (r.stderr ?? r.error?.message ?? "").trim() }; };
const list = (s: string) => s.split("\0").filter(Boolean);
const topOf = (cwd: string) => { const r = run(cwd, ["rev-parse", "--show-toplevel"]); return r.ok ? r.out.trimEnd() : undefined; };

/** The files as git sees them now, as a tree, without touching what the owner has staged. */
function tree(top: string): { tree: string; files: number; left_out: Copy["left_out"] } {
  const tmp = mkdtempSync(join(tmpdir(), "routes-copy-")), index = join(tmp, "index"), env = { GIT_INDEX_FILE: index }, left_out: Copy["left_out"] = [], must = (r: ReturnType<typeof run>) => { if (!r.ok) throw new Error(r.err || "git said no"); return r.out; };
  try {
    // Their own index knows which files haven't changed, so a copy of it makes this quick in a large project.
    const own = run(top, ["rev-parse", "--git-path", "index"]).out.trimEnd(), from = own.startsWith("/") ? own : join(top, own); if (existsSync(from)) copyFileSync(from, index);
    must(run(top, ["add", "-u"], env));
    const loose = list(must(run(top, ["ls-files", "-o", "--exclude-standard", "-z"], env))), take = loose.filter((f) => {
      if (f === ".routes/" || f.startsWith(".routes/")) return false; if (f.endsWith("/")) { left_out.push({ name: f, why: "it is a project of its own" }); return false; } if (secret(f)) { left_out.push({ name: f, why: "it may hold keys" }); return false; }
      try { const s = lstatSync(join(top, f)); if (s.size > BIG) { left_out.push({ name: f, why: `it is ${Math.round(s.size / MB)} MB` }); return false; } return s.isFile() || s.isSymbolicLink(); } catch { return false; } });
    if (take.length) must(run(top, ["add", "--pathspec-from-file=-", "--pathspec-file-nul"], env, take.join("\0")));
    for (const l of list(run(top, ["status", "--porcelain=v2", "-z", "--untracked-files=no"]).out)) { const m = /^[12u] \S\S S.?(M|.U)\S* .* (\S.*)$/.exec(l); if (m) left_out.push({ name: `${m[2]}/`, why: "it is a project of its own" }); }
    return { tree: must(run(top, ["write-tree"], env)).trim(), files: list(must(run(top, ["ls-files", "-z"], env))).length, left_out };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
function walk(from: string, each: (rel: string, s: ReturnType<typeof lstatSync> & object) => void, rel = ""): void { for (const n of readdirSync(join(from, rel)).sort()) { if (SKIP.has(n)) continue; const r = rel ? `${rel}/${n}` : n, s = lstatSync(join(from, r)); if (s.isDirectory()) walk(from, each, r); else if (s.isFile() || s.isSymbolicLink()) each(r, s); } }
const put = (from: string, to: string) => { mkdirSync(dirname(to), { recursive: true }); rmSync(to, { recursive: true, force: true }); if (lstatSync(from).isSymbolicLink()) symlinkSync(readlinkSync(from), to); else copyFileSync(from, to, constants.COPYFILE_FICLONE); };

/** The home folder, one above it, or the top of the disk: not a project, and far more than an AI should be let loose in without being asked. */
export const tooWide = (cwd: string): boolean => { const real = (d: string) => { try { return realpathSync(d); } catch { return d; } }, h = real(homedir()), d = real(cwd); return d === h || h.startsWith(d.endsWith("/") ? d : `${d}/`); };
/** Copies the files of this project. `id` names the copy. */
export function copy(cwd: string, id: string, now = Date.now()): Copy {
  if (!/^[\w-]+$/.test(id)) throw new Error("A copy needs a plain name"); if (tooWide(cwd)) return { kind: "none", files: 0, left_out: [], why: "this is your home folder or the whole disk, and not a project" }; const top = topOf(cwd);
  if (top) try {
    for (const l of run(top, ["for-each-ref", "--format=%(refname) %(creatordate:unix)", "refs/routes/"]).out.split("\n")) { const [ref, at] = l.split(" "); if (ref && now - Number(at) * 1000 > 30 * DAY) run(top, ["update-ref", "-d", ref]); }
    const t = tree(top), head = run(top, ["rev-parse", "-q", "--verify", "HEAD"]), staged = run(top, ["write-tree"]), who = { GIT_AUTHOR_NAME: "Routes", GIT_AUTHOR_EMAIL: "routes@localhost", GIT_COMMITTER_NAME: "Routes", GIT_COMMITTER_EMAIL: "routes@localhost" };
    const c = run(top, ["commit-tree", t.tree, ...(head.ok ? ["-p", head.out.trim()] : []), "-m", "The files as they were before another AI went on. Kept by Routes; safe to delete."], who); if (!c.ok) throw new Error(c.err);
    const u = run(top, ["update-ref", `refs/routes/${id}`, c.out.trim()]); if (!u.ok) throw new Error(u.err);
    return { kind: "git", at: c.out.trim(), ...(staged.ok ? { staged: staged.out.trim() } : {}), files: t.files, left_out: t.left_out };
  } catch (e) { return { kind: "none", files: 0, left_out: [], why: `git couldn't make one: ${(e as Error).message.split("\n")[0]}` }; }
  const base = join(home(), "copies"); try { for (const n of readdirSync(base)) if (now - statSync(join(base, n)).mtimeMs > 30 * DAY) rmSync(join(base, n), { recursive: true, force: true }); } catch { /* none yet */ }
  const to = place(id), all: string[] = [], left_out: Copy["left_out"] = []; let size = 0;
  try {
    walk(cwd, (f, s) => { if (secret(f)) return void left_out.push({ name: f, why: "it may hold keys" }); if (Number(s.size) > BIG) return void left_out.push({ name: f, why: `it is ${Math.round(Number(s.size) / MB)} MB` }); size += Number(s.size); all.push(f); if (all.length > 20_000 || size > 500 * MB) throw new Error("this folder is too big to copy, and git isn't looking after it"); });
    mkdirSync(to, { recursive: true, mode: 0o700 }); for (const f of all) put(join(cwd, f), join(to, f)); return { kind: "files", at: to, files: all.length, left_out };
  } catch (e) { rmSync(to, { recursive: true, force: true }); return { kind: "none", files: 0, left_out: [], why: (e as Error).message.split("\n")[0]! }; }
}
const same = (a: string, b: string) => { const x = lstatSync(a, { throwIfNoEntry: false }), y = lstatSync(b, { throwIfNoEntry: false }); if (!x || !y) return false; if (x.isSymbolicLink() || y.isSymbolicLink()) return x.isSymbolicLink() && y.isSymbolicLink() && readlinkSync(a) === readlinkSync(b); return x.size === y.size && readFileSync(a).equals(readFileSync(b)); };
/** What is different now from the copy. */
export function since(cwd: string, c: Copy): Since | undefined {
  const out: Since = { changed: [], added: [], gone: [] }; if (c.kind === "none" || !c.at) return undefined;
  if (c.kind === "git") { const top = topOf(cwd); if (!top) return undefined; try { const l = list(run(top, ["diff-tree", "-r", "-z", "--no-renames", "--name-status", c.at, tree(top).tree]).out); for (let i = 0; i + 1 < l.length; i += 2) (l[i] === "A" ? out.added : l[i] === "D" ? out.gone : out.changed).push(l[i + 1]!); return out; } catch { return undefined; } }
  const old = new Set<string>(); try { walk(c.at, (f) => { old.add(f); if (!lstatSync(join(cwd, f), { throwIfNoEntry: false })) out.gone.push(f); else if (!same(join(c.at!, f), join(cwd, f))) out.changed.push(f); }); walk(cwd, (f, s) => { if (!old.has(f) && !secret(f) && Number(s.size) <= BIG) out.added.push(f); }); return out; } catch { return undefined; }
}
/** Puts the files back as the copy has them. What is there now is copied first, so this can be undone too. Commits, and what git ignores, are left alone. */
export function putBack(cwd: string, c: Copy, id: string): { now: Copy; done: Since } {
  const done = since(cwd, c); if (!done || !c.at) throw new Error("The copy isn't there any more."); const now = copy(cwd, id); if (now.kind === "none") throw new Error(`What is there now couldn't be copied first, so nothing was changed: ${now.why}.`);
  const root = c.kind === "git" ? topOf(cwd)! : cwd;
  if (c.kind === "git") { const tmp = mkdtempSync(join(tmpdir(), "routes-back-")), env = { GIT_INDEX_FILE: join(tmp, "index") }; try { let r = run(root, ["read-tree", c.at], env); if (r.ok && (done.changed.length || done.gone.length)) r = run(root, ["checkout-index", "-f", "-z", "--stdin"], env, [...done.changed, ...done.gone].join("\0")); if (!r.ok) throw new Error(r.err); } finally { rmSync(tmp, { recursive: true, force: true }); } }
  else for (const f of [...done.changed, ...done.gone]) put(join(c.at, f), join(root, f));
  for (const f of done.added) rmSync(join(root, f), { force: true }); return { now, done };
}
