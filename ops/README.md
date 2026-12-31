# How it runs with nobody there

| Job | By | Cost |
|---|---|---|
| The daily turn | GitHub Actions, in this repository (`.github/workflows/keep.yml`) | Nothing, as it's public |
| The site, the registry and the install file | Vercel, from `main`. The tests run first, and if one fails the old site stays | Part of a plan already paid for |
| What it remembers | The branch `memory`: marks of each page, not its words, and a file telling Vercel not to build it | Nothing |
| What waits for a reader | One open issue, labelled `to-read`, kept up to date | Nothing |

One turn is one program, `tools/keep.ts`. It runs from any timer on any machine too: `node tools/keep.ts <folder> [a copy of models.dev]`.

It writes to `main` only when a reader would see a difference, or a week has gone by. That is what makes the site build.

In the same turn it also:

- **Takes in what people chose to share.** Reports sent with `routes proof --share` are issues labelled `proof`. They are added up into `data/reports.json`, as totals, with no names.
- **Fetches the prices by use** from models.dev, into `v2/credits.json`, and puts them out once a week. Fewer than 20 sellers isn't believed. If this step fails, the rest goes on.
- **Takes the monthly prices of plans** from two open projects, once a week (`tools/plan-prices.mjs`). They are marked second-hand. If the two differ, or a price has more than doubled or halved, the old one stays and it waits for a reader. If this step fails, the rest goes on.
- **Looks for companies' own files.** Each company held is asked for `/.well-known/ai-plans.json`. One that is found waits for a reader. It never changes a fact by itself.

## If nobody reads what waits

| After | What people get |
|---|---|
| A day | End dates still move by themselves. A page that differs two days running turns its facts `uncertain`. They stay so until somebody reads it, or it has been as it was for seven days running. Some pages show other words by turns, and without this each turn would put out a new registry |
| 90 days | Every fact that nobody has read again is `uncertain` |
| If the job itself stops | Copies go on answering, and say how old their facts are |

## If a run goes wrong

- **No internet, or half the pages unreadable:** nothing is remembered, nothing goes out, and the run is marked failed.
- **A page of end dates loses its rows:** it isn't believed.
- **The tests fail:** nothing goes out.

GitHub stops a timer after 60 days with no change in the repository. The weekly write keeps it alive.

## To move it

Everything is in the repository. Copy it, build with `PUBLIC=yes node tools/site.ts`, put `site-out/` on any web server, and point `routes.sh` there. **The address must answer by itself, with no redirect:** installed copies refuse to be sent elsewhere.
