# Routes

Every route to AI, answered on your own machine. `routes.sh`. **Draft: not published, no licence chosen yet.**

One registry, one engine, three ways in:

| For | Use |
|---|---|
| An AI program | `routes mcp` (Model Context Protocol, over stdio, read-only) |
| Your own software | `import { open } from "@routes-sh/core/open"` |
| A terminal or script | `routes check_use model=glm-5.4 application=custom unattended=true` |

```ts
const live = await open();          // the registry that came with the package, or the newer copy on this machine
await live.refresh();               // asks at most once a day; carries on from its copy if it can't
live.routes.evaluate({ model: "glm-5.4", application: "custom", unattended: true, noExtraSpend: true });
```

## What it will and won't do

- Answers `fits`, `unsure` or `does_not_fit`, each with its reason, source and the day it was read. What nobody has said, checked or read lately is never a yes.
- Never picks for you, never sees a key or a question, never sits between you and a model.
- `connection()` lists every host a key would go to. Ask the owner before a host you don't already trust.

## The software and the registry change separately

- New prices, rules and models arrive in the registry. No new version of the package is needed.
- Within `/v2/` fields may be added, but never removed, renamed or given new values. Anything else is `/v3/`.
- A registry that is malformed, too big, older, or (when a key is set) unsigned is refused, and the copy kept. `routes rollback` goes back one.
- `ROUTES_ADDRESS` changes where it comes from (`off` for never). `ROUTES_HOME` changes where the copy is kept.

## Working on it

`data/plans/` is kept by hand, one file for each plan. `data/upstream.json` is made from [models.dev](https://models.dev) (MIT) by `tools/import-models.mjs`.
`npm run data` checks and joins them. `npm test`. `npm run dist` needs TypeScript. `npm run e2e` runs the whole journey on this machine.
Node 22.18 or later; nothing else to run it.
