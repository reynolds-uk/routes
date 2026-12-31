// Makes the one file people install: the program as plain JavaScript, the registry and the licence, as a .tgz, with nothing else in it.
// The same input always gives the same bytes, so its fingerprint can be written into the install script.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { gzipSync } from "node:zlib";

const at = (p: string) => new URL(`../${p}`, import.meta.url), read = (p: string) => readFileSync(at(p), "utf8");
function tar(files: [string, string, number][]): Buffer {
  const out: Buffer[] = [];
  for (const [name, text, mode] of files) {
    const body = Buffer.from(text), h = Buffer.alloc(512), oct = (n: number, len: number) => `${n.toString(8).padStart(len - 1, "0")}\0`;
    h.write(name, 0, 100); h.write(oct(mode, 8), 100); h.write(oct(0, 8), 108); h.write(oct(0, 8), 116); h.write(oct(body.length, 12), 124); h.write(oct(0, 12), 136); h.write("        ", 148); h.write("0", 156); h.write("ustar\x0000", 257, "latin1");
    h.write(`${h.reduce((a, b) => a + b, 0).toString(8).padStart(6, "0")}\0 `, 148); out.push(h, body, Buffer.alloc((512 - body.length % 512) % 512));
  }
  return Buffer.concat([...out, Buffer.alloc(1024)]);
}
export function pack(registry: string): { tgz: Buffer; sha256: string; version: string } {
  const pkg = JSON.parse(read("package.json")), js = readdirSync(at("src/")).filter((f) => f.endsWith(".ts")).sort().map((f): [string, string, number] => [`routes/dist/${f.slice(0, -3)}.js`, stripTypeScriptTypes(read(`src/${f}`)).replace(/(from|import\()\s*"\.\/([\w-]+)\.ts"/g, '$1 "./$2.js"'), f === "cli.ts" ? 0o755 : 0o644]);
  const tgz = gzipSync(tar([["routes/package.json", `${JSON.stringify({ name: pkg.name, version: pkg.version, type: "module", engines: pkg.engines, bin: pkg.bin, author: pkg.author, exports: Object.fromEntries(Object.entries(pkg.exports as Record<string, any>).map(([k, v]) => [k, v.default ?? v])), license: pkg.license }, null, 2)}\n`, 0o644], ...js, ...readdirSync(at("schema/")).sort().map((f): [string, string, number] => [`routes/schema/${f}`, read(`schema/${f}`), 0o644]), ["routes/v2/registry.json", registry, 0o644], ["routes/v2/credits.json", read("v2/credits.json"), 0o644], ["routes/LICENSE", read("LICENSE"), 0o644], ["routes/NOTICE", read("NOTICE"), 0o644], ["routes/LICENSE-DATA.md", read("LICENSE-DATA.md"), 0o644], ["routes/THIRD-PARTY.md", read("THIRD-PARTY.md"), 0o644]]), { level: 9 });
  tgz[9] = 255; return { tgz, sha256: createHash("sha256").update(tgz).digest("hex"), version: pkg.version };
}
/** The part both scripts share: is Node.js new enough, fetch the program, and refuse it if its fingerprint is wrong. */
const fetching = (done: string) => `  command -v node >/dev/null 2>&1 || { echo "Routes needs Node.js 22.18 or later: https://nodejs.org" >&2; exit 1; }
  node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 18) ? 0 : 1)' || { echo "Routes needs Node.js 22.18 or later. This is $(node -v)." >&2; exit 1; }
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  curl -fsSL "$from/get/routes.tgz" -o "$tmp/routes.tgz"
  got="$(node -e 'process.stdout.write(require("crypto").createHash("sha256").update(require("fs").readFileSync(process.argv[1])).digest("hex"))' "$tmp/routes.tgz")"
  [ "$got" = "$want" ] || { echo "The download isn't what was expected, so nothing was ${done}." >&2; exit 1; }
  tar -xzf "$tmp/routes.tgz" -C "$tmp"
`;
/** Runs Routes once, with whatever words follow, and leaves nothing behind. */
export const trying = (from: string, sha256: string) => `#!/bin/sh
# Runs Routes once and leaves nothing behind. Use: curl -fsSL ${from}/try | sh -s -- glm-5.4 in opencode overnight for work
# What you ask stays on this machine. To keep it: curl -fsSL ${from}/install | sh
set -eu
main() {
  from="\${ROUTES_FROM:-${from}}"
  want="${sha256}"
${fetching("run")}  # What you've already told an installed Routes is used, and stays where it is. Otherwise its notes go when it does.
  export ROUTES_TRY=yes
  [ -d "\${ROUTES_HOME:-$HOME/.routes}" ] || export ROUTES_HOME="$tmp/home" ROUTES_ADDRESS=off ROUTES_TRY=new
  if [ -t 1 ] && (: </dev/tty) 2>/dev/null; then node "$tmp/routes/dist/cli.js" "$@" </dev/tty; else node "$tmp/routes/dist/cli.js" "$@" </dev/null; fi
}
main "$@"
`;
export const installer = (from: string, sha256: string) => `#!/bin/sh
# Installs Routes for you alone: no sudo, nothing outside your home folder. Read it first if you like; it's short.
#   program   ~/.routes/app
#   command   ~/.local/bin/routes
# To connect the AI tools you use as well, name them: curl -fsSL ${from}/install | sh -s -- claude codex opencode
# To take it all away: routes disconnect && rm -rf ~/.routes ~/.local/bin/routes
set -eu
main() {
  from="\${ROUTES_FROM:-${from}}"
  want="${sha256}"
  home="\${ROUTES_HOME:-$HOME/.routes}"
  bin="$HOME/.local/bin"
${fetching("installed")}  mkdir -p "$home" "$bin"
  rm -rf "$home/app"
  mv "$tmp/routes" "$home/app"
  ln -sf "$home/app/dist/cli.js" "$bin/routes"
  case ":$PATH:" in *":$bin:"*) r="routes" ;; *) r="~/.local/bin/routes" ;; esac
  # Somebody named their AI tools, as in: sh -s -- claude codex. Those that are here are connected, and each change is listed. The rest are passed over.
  if [ $# -gt 0 ]; then
    "$bin/routes" connect --yes "$@" </dev/null || true
    echo
    echo "  To see that all is well, type:  $r doctor"
    echo "  To try it on a small made-up job:  $r rehearse"
    echo
    [ "$r" = routes ] || echo "  To type only 'routes', add ~/.local/bin to your PATH."
    return 0
  fi
  # Somebody is there and this is a first install: open it for them. An update, a script or an AI only gets the words below.
  if [ -z "\${ROUTES_FROM:-}" ] && [ -z "\${CI:-}" ] && [ -z "\${ROUTES_QUIET:-}" ] && [ -t 1 ] && (: </dev/tty) 2>/dev/null; then "$bin/routes" </dev/tty || true; fi
  echo
  echo "  Routes $("$bin/routes" --version) is in. To open it, type:  $r"
  echo
  echo "    $r connect      let your AIs say when they run out, and ask for themselves"
  echo "    $r rehearse     try a handover on a small made-up job"
  echo "    $r glm-5.4      whether a job is allowed, before it begins"
  echo
  [ "$r" = routes ] || echo "  To type only 'routes', add ~/.local/bin to your PATH."
}
main "$@"
`;
