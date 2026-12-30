# Routes

Every route to AI, answered on your own machine. `routes.sh`. **Draft: not published.**

```
curl -fsSL https://routes.sh/install | sh     # once it is published. Until then: npm run site, then the command it shows
routes glm-5.4                                # every way to reach a model, and where each one stops
routes mine add "OpenCode Go Plus"            # say what you pay for
routes connect                                # give it to the AIs on this machine: they then ask for themselves
routes check                                  # check the jobs in routes.json; fails if one can't run
```

One registry, one engine, three ways in: the command line (words for people, `--json` for software), `routes mcp` for an AI program, and `import { open } from "@routes-sh/core/open"` for your own software.

```ts
const live = await open();          // the registry that came with the package, or the newer copy on this machine
const a = live.routes.one("opencode-go/key", { model: "glm-5.4", application: "custom", unattended: true, business: false, noExtraSpend: true, mine: [{ tier: "opencode-go-plus" }] });
if (a.status !== "ready") settle(a.to_confirm);   // each with a code, a question, and who can answer: "app" or "person"
live.watch({ flows: myJobs, onNews: tellMyApp }); // for an app that runs for weeks
```

## Allowed is not ready

| `status` | Means |
|---|---|
| `ready` | The whole job was described, and the rules, the settings, the plan and a working connection are all established |
| `requires_configuration` | Not ruled out, but something in `to_confirm` is not yet known or not yet set |
| `uncertain` | The evidence is missing, old, second-hand or disputed. Nobody can settle this by saying yes |
| `incompatible` | Ruled out, with the reason and its source |

`verdict` (`fits`, `unsure`, `does_not_fit`) is about the rules alone. `may_spend_more` is told even when nobody asked. `not_asked` lists the parts of the job you left out: with any left out, nothing is ever `ready`. A code given as both true and false counts as neither.

## What it will and won't do

- Every answer carries its source, the day it was read, how far to trust it, and what to do next. What nobody has said, checked or read lately is never a yes.
- It never picks for you, never ranks, never sees a key or a question, and never sits between you and a model.
- `connection()` lists every host a key would go to. Ask the owner before a host you don't already trust.
- It holds 15 plans, not the whole market, and no evidence on how well any model performs. **No route has yet been tried with a real account.**

## The software and the registry change separately

- New prices, rules and models arrive in the registry. No new version of the package is needed.
- Once published, within `/v2/` fields may be added, but never removed, renamed or given new values. Anything else is `/v3/`.
- A registry that is malformed, too big, older, or (when a key is set) unsigned is refused, and the copy kept. `routes rollback` goes back one.
- `ROUTES_ADDRESS` changes where it comes from (`off` for never), `ROUTES_REFRESH_HOURS` how often at most (24), `ROUTES_HOME` where the copy is kept.
- `watch` tells an app only about its own jobs, when the market changes or when a fact grows old. It begins from the registry held when it starts: after a restart, ask `since(day)` for what happened in between.

## Keeping it true

`node tools/keep.ts <folder> [a copy of models.dev]` is one turn of the service, once a day. It needs Node, the internet and a folder to remember things in, so it can run anywhere. `ops/README.md` says where, and what happens if nobody is there.

| | Who | What happens |
|---|---|---|
| A page is as it was, in every line about money, terms or access | The daily turn | Its facts stay good for longer, up to 90 days from the day they were read |
| Such lines have changed, two looks running | The daily turn | Everything resting on that page turns `uncertain`. No fact is changed |
| A maker's table gives an end date, or moves one | The daily turn | The date goes in, with its source |
| A plan we don't hold | The daily turn | A lead for somebody to read. `data/leads.json` keeps what was decided |
| A proposed change of fact | `npm run review -- propose ...` | Kept apart, with words that must be on the page now |
| A checked change | `npm run review -- accept ...` | Applied, dated and written to `data/history.jsonl`. Rules, prices, spending, sign-in, addresses and privacy need a second name |

The day a fact was read moves only through `review`, with a quote from the page. The names are what people type: this is a record, not a lock.

## The website

`npm run site` builds it into `site-out/` and shows it at `http://localhost:4180`, on this machine only. It reads without scripts, every page has a plain twin (`.md`), and the live examples run this engine in the browser. The guides are in `site/docs/`; the reference pages and plan pages are written from the code and the registry. `npm test` runs every request and every command in them.
It also holds `/v2/registry.json`: **once published, the website is where installed copies get their updates.** `PUBLIC=yes` lets search engines in.

## Working on it

`data/plans/` is kept by hand, one file for each plan. `data/upstream.json` is made from [models.dev](https://models.dev) (MIT) by `tools/import-models.mjs`.
`npm run data` checks and joins them. `npm test`. `npm run dist` needs TypeScript. `npm run e2e` runs the whole journey on this machine.
Node 22.18 or later; nothing else to run it.

Software: Apache 2.0. The registry's data: see [THIRD-PARTY.md](THIRD-PARTY.md).
