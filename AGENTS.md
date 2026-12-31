# Working on Routes

For anybody changing this repository, person or AI. How the code is laid out, and the rules for a fact, are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Before you push

- **Batch your work.** Each push to `main` runs every test twice and rebuilds the site. Finish the change, run `npm test` on your machine, then push it once.
- **Only `main` deploys.** No preview builds, for people or for bots. The `memory` branch tells Vercel so in a file of its own.
- **Keep every place in step:** the program, its help, the README, the guides, the skill and the site. `test/sync.test.ts` fails if they differ.
- Look at a changed page at 390, 1,440 and 2,560 wide, in light and dark.

## Keep it small

- The site is static: no serverless functions, no database, no cron service, no paid API. The `memory` branch stays a branch.
- Routes isn't the authority on prices. Take them from open projects that keep them, once a week, marked second-hand. Read a page for a price only where none has it.
- `keep.yml` runs once a day. Run it by hand only to test a change to it.
- `real.yml` tries whole handovers between the real programs, once a day and when the code changes. It needs no account and costs nothing. To try one pair on Linux: `node tools/real.ts codex:opencode`.
- Every workflow has `timeout-minutes` and `cancel-in-progress`.
- An installed copy asks for news at most once in 24 hours, and downloads a file only when it has changed. Don't shorten that.
- The program needs no other package. Keep it so.
- Don't question a person about what a program on their machine can say. Ask the program. Where none can say, tell them so, and where to look.

## Ask the owner first

- Before anything that costs money, runs on a schedule or loops. Say how many runs a day, and what each one costs.
- Before `v2/registry.json` or `v2/credits.json` grows by more than a quarter.
- Before publishing to npm or anywhere else, or writing to a company or another project.
- If the same fix fails twice, stop, and say what you found.

## Never

- Put a key, a sign-in, somebody's work or anything about an account in this repository. It is public.
- Count silence as a yes, renew the day a fact was read without reading it, or hide that a page has changed.
- Take a field away from `v2/` or `schema/now.schema.json`, or change what one means.
