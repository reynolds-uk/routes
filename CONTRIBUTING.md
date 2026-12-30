# Putting something right

The short version, for people who only want to tell us, is at [routes.sh/docs/contribute](https://routes.sh/docs/contribute/). This page is for changing it yourself.

You need Node.js 22.18 or later. Nothing else is installed.

| To | Run |
|---|---|
| Join and check the data | `npm run data` |
| The same, when you mended our own holding and the market didn't move | `npm run data -- --ours` |
| Test everything | `npm test` |
| See the site on your machine | `npm run site` |
| Look at every source page now | `npm run pages` |

## Where things are

| Folder | Holds |
|---|---|
| `data/plans/` | One file for each plan. This is what people change |
| `data/upstream.json` | Model names and who carries them, made from [models.dev](https://models.dev) |
| `data/endings.json` | The days models stop |
| `v2/registry.json` | All of it joined. Made by `npm run data`, never by typing |
| `src/` | The engine, the command line and the MCP door. No package is needed to run it |
| `src/carry.ts`, `run.ts`, `programs.ts`, `signals.ts`, `ledger.ts` | Carrying a job on: where it may go, the commands, how each AI program is started, what an error means, what is remembered |
| `src/heard.ts`, `rules.ts`, `handover.ts`, `resume.ts`, `tell.ts` | When an AI runs out: what its program tells us, the owner's rules, the page for the next one, going on, and telling the owner |
| `src/credits.ts`, `v2/credits.json` | Prices by use, made from models.dev by `tools/import-prices.mjs`, never by typing |
| `schema/` | The shape of a plan, and of [the file a company can put out](https://routes.sh/docs/plan-file/) |
| `test/held/` | Facts that don't move, so the program's tests don't break when a price does |
| `site/`, `tools/` | The website, and what builds, checks and keeps it. `tools/home.ts` is the first page, `tools/rules.ts` the questions answered across every plan |

## Rules for a fact

- It has the address of the company's own page and the day it was read there. Nothing is dated "read" that wasn't.
- If the page doesn't say, write `not_said`. If you didn't look, `not_checked`. Never guess a yes.
- Somebody else's list is `secondhand`, and names it.
- Our own words, short. No praise, no referral links.
- A route's own rule wins over its plan's.

## What you agree to

What you send in goes out under the same terms as the rest: [Apache 2.0](LICENSE) for code and guides, [CC BY 4.0](LICENSE-DATA.md) for facts. Only send what is yours to give.

## Rules for the code

- Answers come only from the registry. No network, no key, no question sent anywhere, and no AI inside.
- `heard.ts` runs inside other people's work, often. It stays small, never fails loudly, never answers for the program that called it, and keeps no words of the work.
- What speaks against a use (a plan that has run out, a condition that isn't met) is never dropped because it wasn't recognised. It holds everything back until it is settled.
- Only `run`, `do` and `resume` start another program, and only one the owner has. A key that would be billed is never passed on, and what a program said is shown, never kept.
- An error nobody has seen before gets one go elsewhere, then the job stops. When you learn what a company really sends, put it in `src/signals.ts` with a test.
- What isn't known is never a yes.
- Within `/v2/`, fields may be added but never removed, renamed or given a new meaning.
- Every command and request in the guides is run by the tests, so change the guide with the code.

`tools/review.ts` keeps a written trail for a change of fact: `npm run review -- propose ...`, then `accept`.
