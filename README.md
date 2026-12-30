# Routes

**Which AI your software may use, on the plans you already pay for.** For people, for software and for AI agents. It works on your own machine, costs nothing, and nothing you ask comes to us. When your AI runs out part of the way through, it tells you, and can carry the work on in another.

[routes.sh](https://routes.sh) · [Quickstart](https://routes.sh/docs/quickstart/) · [Plans](https://routes.sh/plans/) · [Models](https://routes.sh/models/) · [Report a mistake](https://github.com/reynolds-uk/routes/issues/new/choose)

```sh
curl -fsSL https://routes.sh/install | sh     # macOS or Linux, Node.js 22.18 or later
curl -fsSL https://routes.sh/try | sh -s -- glm-5.4 overnight     # or ask once, with nothing installed
```

Or say to your AI: *Set up routes.sh for me, then tell me which of my plans can run GLM 5.4 overnight.*

```
$ routes glm-5.4 in opencode with me there for myself never spending extra

  glm-5.4, in OpenCode, with you there, for yourself, never spending extra

  OpenCode Go: OpenCode itself               ━━━━━━━━━━━━━━○     2 things to settle
  OpenCode Go: Go key, in another coding ag… ━━━━━━━━━━━━━━○     2 things to settle
  Alibaba Cloud Token Plan                   ━━━━━━━━━━━━━━○     2 things to settle
  Vercel Token Pass: Key restricted to Toke… ━━━━━━━━━━━━━━○     3 things to settle
  Z.ai GLM Coding Plan                       ━━━━━━━━━━━━━━○     2 things to settle
  Kilo Pass                                  ━━━━━━┄┄            Silent on spending past the limit
  NanoGPT Pro                                ━━━━━━┄┄            Not checked: this program
  Ollama: Ollama key                         ━━━━━━┄┄            Silent on spending past the limit
  and 2 more that aren't certain or are ruled out: add --all

  For glm-5.4: nothing is ready yet. 5 are allowed once something is confirmed or set. 4 aren't
  certain.

  OpenCode Go: OpenCode itself needs:
    In the OpenCode Console, is 'Use balance' (or 'Extra Usage') off?
      Set Use balance (also shown as Extra Usage): off, in OpenCode Console, Go subscription
    Is this route connected, and has it answered a test?
```

Each line is a way in. It runs until something stops it. A line that runs right across is ready to use.

## What you can type

| | |
|---|---|
| `routes` | Open it. Move with the arrow keys, or type a model or a plan |
| `routes glm-5.4` | Every way to reach a model, and where each one stops |
| `routes claude`, `routes "OpenCode Go"` | A family of models, or a plan on one screen, with its sources |
| `routes mine` | Say what you pay for. It stays on your machine |
| `routes like "OpenCode Go Plus"` | What else is like a plan |
| `routes ending` | Which models and offers stop, and when |
| `routes connect` | Give it to Claude Code, OpenCode, Codex, Gemini CLI and Grok Build. They then ask for themselves |
| `routes do "Tidy the tests" --models glm-5.4,claude-opus-5-6 --for me --check "npm test"` | Do a job on the plans you pay for, and carry it on when one runs out or the work doesn't pass your check |
| `routes run tidy-tests` | The same, for a job written down in `routes.json` |
| `routes demo` | See that happen, with made-up limits |
| `routes resume` | Go on with what an AI had to leave, in another, from where it stopped |
| `routes rules` | What happens here when one runs out: tell me, ask me, or go on. Written in `ROUTES.md` |
| `routes tell` | How you are told, on your computer and your phone |
| `routes credits glm-5.4` | Who sells a model by use, without a plan, and for how much |
| `routes left` | What is left of your plans |
| `routes proof` | Which ways in have really answered on your machine |
| `routes read example.com` | Read [the file a company puts out about its own plans](https://routes.sh/docs/plan-file/) |
| `routes check` | Check the jobs in `routes.json`, and fail if one can't run |

## When your AI runs out

`routes connect` lets Claude Code, Codex and OpenCode say when they have hit their limit. You are asked, and with one yes the next AI opens in the same folder. It is given a page with what you asked for, what was done, and the state of the files. Or write it down once, in `ROUTES.md`:

```
when it runs out: go on
go on with: codex, opencode with glm-5.4
credits: openrouter up to $5 a month
check: npm test
```

Those settings count only once you have agreed to them on your machine. A project from somebody else can't spend your money, and an AI that edits the file isn't obeyed. [How it works](https://routes.sh/docs/when-it-runs-out/).

## Jobs that carry on by themselves

```
  ━━━━━━┄┄╴  glm-5.3-flash on OpenCode Go. It didn't pass your check.
  ━━━━━━┫    glm-5.4 on OpenCode Go. The allowance is used up, until 21:44.
  ━━━━━━━━●  glm-5.4 on Vercel Token Pass. It passed your check.
```

You name the models that will do, smallest first, and a check, such as your tests. It starts the AI programs you already have, on the plans they are signed in to. It steps up only when the check fails, moves on when a plan runs out, and remembers which model was enough. It never uses a plan or a model you didn't name, a way the rules refuse, or one that may cost extra. [How it works](https://routes.sh/docs/carry-on/).

## In software

Add `--json` to any question. `routes mcp` is what an AI program starts. In your own app:

```ts
import { open } from "@routes-sh/core/open";   // not on npm yet: use ~/.routes/app/dist/open.js
const live = await open();          // the registry that came with it, or the newer copy on this machine
const a = live.routes.one("opencode-go/key", { model: "glm-5.4", application: "custom", unattended: true, business: false, noExtraSpend: true, mine: [{ tier: "opencode-go-plus" }] });
if (a.status !== "ready") settle(a.to_confirm);   // each with a code, a question, and who can answer: "app" or "person"
live.watch({ flows: myJobs, onNews: tellMyApp }); // for an app that runs for weeks
await live.carry(job, (way) => myOwnCall(way));   // carries your own calls on: throw what the company sent back, and it reads why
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
- Asked a question, it never picks for you and never ranks. Given a job, it keeps to the models you named, in your order, on plans you allow.
- It never sees a key, sells nothing, and passes on nobody's AI. A task goes from your machine to the program you use, and never to us.
- `connection()` lists every host a key would go to. Ask the owner before a host you don't already trust.
- It holds 16 plans, not the whole market, and prices by use from [models.dev](https://models.dev), second-hand and dated. It has no evidence on how well any model performs. **No route has a recorded test with a real account yet.** What people report is [counted apart](https://routes.sh/v2/reports.json).

## The software and the registry change separately

- New prices, rules and models arrive in the registry. No new version of the package is needed.
- Within `/v2/` fields may be added, but never removed, renamed or given new values. Anything else is `/v3/`.
- A registry that is malformed, too big, older, or (when a key is set) unsigned is refused, and the copy kept. `routes rollback` goes back one.
- `ROUTES_ADDRESS` changes where it comes from (`off` for never), `ROUTES_REFRESH_HOURS` how often at most (24), `ROUTES_HOME` where the copy is kept.
- `watch` tells an app only about its own jobs, when the market changes or when a fact grows old. It begins from the registry held when it starts: after a restart, ask `since(day)` for what happened in between.

## How it stays true

Every page a fact came from is looked at once a day, [in the open](https://github.com/reynolds-uk/routes/actions/workflows/keep.yml). If its lines about money, terms or access have changed, the facts resting on it turn `uncertain` until somebody reads it again. A price, a rule or an address is never changed by itself. [How it runs](ops/README.md), and [how it's kept](https://routes.sh/docs/about/).

**What waits to be read is [listed here](https://github.com/reynolds-uk/routes/issues?q=is%3Aopen+label%3Ato-read).** Reading one page and saying what it says now is the most useful thing anybody can do. [How to put something right](CONTRIBUTING.md).

## Licence

The software is [Apache 2.0](LICENSE). The facts are [CC BY 4.0](LICENSE-DATA.md): use them for anything, and say they came from Routes. Some came from other open projects and [keep their own terms](THIRD-PARTY.md). No company listed has approved or paid for this.
