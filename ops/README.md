# Running Routes with nobody there

Everything the service does is one program, `tools/keep.ts`, run once a day. It is not tied to a person or a machine.

## Where it runs

An organisation of its own on GitHub, holding one public repository. That one place does all four jobs, at no cost:

| Job | By |
|---|---|
| The daily turn | GitHub Actions, free for public repositories (`ops/keep.yml`) |
| The site, the registry and the install file | GitHub Pages, at routes.sh |
| What it remembers | A branch called `memory` |
| Telling people what to read | Issues, which anybody can answer |

It acts under its own name, `routes`. No personal key is used: GitHub makes one for each run and throws it away.

If GitHub won't do, the same program runs from any timer on any machine: `node tools/keep.ts <folder>`, then `REGISTRY=<folder>/registry.json node tools/site.ts`, then copy `site-out/` to any web server.

## If nobody reads the issues

| After | What people get |
|---|---|
| A day | End dates still move by themselves. Changed pages turn their facts `uncertain` |
| 90 days | Every fact that nobody has read again is `uncertain` |
| If the job itself stops | Copies go on answering, and say how old their facts are |

It gets more careful, never more wrong. It can't get better by itself: a new price or a new plan needs somebody to read a page.

## If a run goes wrong

- **No internet, or half the pages unreadable:** nothing is remembered, nothing goes out, and the run is marked failed.
- **A page of end dates loses its rows:** it isn't believed.
- **The tests fail:** the site stays as it was.
