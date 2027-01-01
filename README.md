# Routes

**When your AI hits its limit, the work goes on.**

Routes is a free, open source tool. When one AI runs out, it passes the job to the next one you have, with a note of what is done and what is left.

| | |
|---|---|
| **Keep your work going** | Routes asks you, closes the AI that ran out, copies your files, and opens the next one in the same folder. |
| **Know what you have** | What you pay for, what is left of it and when it starts again, and which models you pay for twice. |
| **Know what you can do** | Which of your plans may run overnight, work in your own program, or be sure never to cost extra. Where a company doesn't say, you are told that. |

You're halfway through a job, and Claude Code hits its limit. Routes asks: go on with Codex? You say yes. Codex opens in the same folder, reads what was asked, done, tried and left, and finishes the job. Your own tests say whether it's right. It works the same from Codex to Claude Code, and with OpenCode, GitHub Copilot, Grok Build, Hermes and others. None is preferred.

It runs on your own computer. There is no account, no key to hand over and no server of ours in between.

**Never open a terminal?** Tick what you pay for at [routes.sh/my-ai](https://routes.sh/my-ai/) to see what your plans allow. It is worked out in your browser, and nothing is sent.

[routes.sh](https://routes.sh) · [My AI](https://routes.sh/my-ai/) · [How it works](https://routes.sh/docs/how-it-works/) · [Set up](https://routes.sh/connect/) · [Works with](https://routes.sh/works-with/) · [Plug in a tool](https://routes.sh/docs/plug/) · [Docs](https://routes.sh/docs/) · [Report a mistake](https://github.com/reynolds-uk/routes/issues/new/choose)

```sh
curl -fsSL https://routes.sh/install | sh     # macOS or Linux (not Windows yet), Node.js 22.18 or later
routes mine                                   # what you have, and what you can do with it
routes connect                                # let your AIs say when they run out
routes rehearse                               # try a handover on a small made-up job
```

Or name your AI tools and do both in one line. [Tick them here](https://routes.sh/connect/), and it is made for you:

```sh
curl -fsSL https://routes.sh/install | sh -s -- claude codex opencode
```

With npm, `npx routes.sh mine` tries it and keeps nothing installed, and `npm install routes.sh` puts it in your own app.

Or say to your AI: *Set up routes.sh for me, so that my work goes on when you run out.*

```
$ routes work

  Codex to Claude Code, in price-list, on 30th December 2026. A rehearsal

  22:45:04  Codex ran out
  22:45:04  You were asked, at a terminal
  22:45:08  You said yes
  22:45:08  Codex was closed
  22:45:08  2 files were copied
  22:45:08  Claude Code was started
  22:45:31  Claude Code did its first thing
  22:45:46  Claude Code ended
  22:45:46  Your check passed: node ../check.mjs
```

That is the record of a rehearsal. `routes rehearse` does one on your own machine.

## My AI

```
$ routes mine

  What you have
  ━━━ ChatGPT Plus  $20 a month         signed in (Codex), 62% left of the 5 hours
  ━━━ Claude Max    $100 a month        signed in (Claude Code), 59% left of the week

  Leave an agent running with nobody there
    ● ChatGPT Plus  Codex
    ○ Claude Max    Claude Code. Check first: Is this no more than one person would ordinarily do?

  Use it from your own program
    ○ ChatGPT Plus  Check first: Is the app open source? Does the app run on its owner's own machine?
    ┫ Claude Max    Other makers' apps may not offer Claude sign-in or send requests on a person's plan.
```

A part of it, with a made-up amount left. Allowed, signed in, what is left and ready to run are four different things, and are told apart. What nobody has said is never a yes. Pay by use too? `routes mine add "Anthropic API"` puts it beside your plans, with no key asked for. An AI asks the same with `my_ai`, and a program with `routes mine --json`: [My AI](https://routes.sh/docs/my-ai/).

## How it keeps work going

| | |
|---|---|
| **Watches** | Knows when an AI is running out, and what else you have |
| **Carries on** | Moves unfinished work to the next one, in the same folder, with a page that says where it got to |
| **Protects** | Copies your files first, and lets one AI at a time change them. `routes work back` puts them back |
| **Obeys** | Keeps to your written rules, then to what each company allows. If it isn't sure, it stops |
| **Proves** | Runs your own check, keeps the record, and learns which AI does your work best |

It runs wherever the work runs: a laptop, a machine of your own that is always on, or a cloud workspace. There is no service of ours in between, and no account.

## Works with

<!-- tools -->
| Tool | Says it has run out | Says what is left | Goes on from a note | Stops cleanly |
|---|---|---|---|---|
| Claude Code | Ready | Ready | Ready | Ready |
| Codex | Ready | Ready | Ready | Ready |
| OpenCode | Ready | Ready | Ready | Ready |
| GitHub Copilot | Ready | Beta | Ready | Ready |
| Grok Build | Ready | Beta | Ready | Ready |
| Hermes | Ready | Beta | Ready | You confirm |
| Your own | Any tool that does these four things can join |  |  |  |

**20 more coding agents** can take work over through one open way in, the Agent Client Protocol. Begin work in one with `routes open`, and Routes knows when it runs out. [How it works](https://routes.sh/docs/acp/)

- **Ready:** Goose, Kilo Code, Kimi Code, Qwen Code
- **Beta:** Auggie, Autohand Code, Cline, CodeBuddy, Devin, Dirac, Factory Droid, Gemini CLI, IBM Bob, Junie, Kimchi, Kiro CLI, Mistral Vibe, Muse Code, Qoder CLI, Stakpak
<!-- /tools -->

Beta means that it works in our tests, and is still being proven in everyday use. [Tool by tool](https://routes.sh/works-with/), and [how each part is tested](TESTING.md).

## No tool is preferred

Your rules first, then what each company allows. Then your own results, by your own check. Until there are enough of those, you pick. Every choice says why. Nobody can pay to be placed higher. Every tool passes the same tests, and those that come with Routes are described in [the same file](src/plugs.ts) as anybody else's would be: [Plug in a tool](https://routes.sh/docs/plug/).

## Your rules

Write them once, in `ROUTES.md`:

```
when it runs out: ask me
go on with: codex, opencode with glm-5.4
credits: openrouter up to $5 a month
check: npm test
```

Those settings count only once you have agreed to them on your machine. A project from somebody else can't spend your money, and an AI that edits the file isn't obeyed. [How it works](https://routes.sh/docs/when-it-runs-out/).

## What you can type

| Type | What it does |
|---|---|
| `routes` | Open it. Move with the arrow keys, or type a model or a plan |
| `routes mine` | My AI: your plans, their cost, what each allows, what is left, and what you pay for twice |
| `routes connect` | Let Claude Code, Codex, OpenCode, GitHub Copilot, Grok Build and Hermes say when they run out, and let those and Gemini CLI ask Routes. Name some to do only those: `routes connect claude codex` |
| `routes page` | A live page in your own browser: who is at work, what is left, and a yes by a press |
| `routes resume` | Go on, in another AI, with what one had to leave |
| `routes move` | The same before anything has run out: `routes move --with codex "Go on with step 2"` |
| `routes open goose "Fix the tests"` | Work in one of 20 more agents, so that Routes hears when it runs out |
| `routes recall "the login error"` | Look through what an earlier AI said, ran and decided in this folder |
| `routes work` | What happened at each handover and job, how long it took, and whether it passed your check. It puts the files back too, and `routes work share` makes a picture of a handover for you to post |
| `routes rules` | What happens here when one runs out: tell me, ask me, or go on |
| `routes tell` | How you are told, on your computer and your phone, and whether you can say yes from there |
| `routes rehearse`, `routes doctor` | Try a handover before it matters, and see what is ready here |
| `routes plugs` | The tools Routes can go on with, and adding your own |
| `routes left` | What is left of your plans |
| `routes advice` | What is worth knowing: a week that won't last, hours that count less, a size too big. With what each rests on |
| `routes now` | Which AI here can take work this minute, and why. `routes now codex --alone` asks about one, with nobody there |
| `routes do "Tidy the tests" --models glm-5.4,claude-opus-5-6 --for me --check "npm test"` | Do a job on the plans you pay for, and carry it on when one runs out or the work doesn't pass your check |
| `routes run tidy-tests`, `routes demo` | The same for a job written down in `routes.json`, and a showing of it with made-up limits |
| `routes glm-5.4 in opencode overnight` | Whether a job is allowed, on what you pay for, and where it would stop |
| `routes plans`, `like`, `ending`, `credits` | Looking things up |
| `routes check`, `routes proof`, `routes read example.com` | Check the jobs in `routes.json`, what has really answered here, and [a company's own file about its plans](https://routes.sh/docs/plan-file/) |

## Jobs that carry on by themselves

```
  ━━━━━━┄┄╴  glm-5.3-flash on OpenCode Go. It didn't pass your check.
  ━━━━━━┫    glm-5.4 on OpenCode Go. The allowance is used up, until 21:44.
  ━━━━━━━━●  glm-5.4 on Vercel Token Pass. It passed your check.
```

You name the models that will do, smallest first, and a check, such as your tests. It starts the AI programs you already have, on the plans they are signed in to. It steps up only when the check fails, moves on when a plan runs out, and remembers which model was enough. It never uses a plan or a model you didn't name, a way the rules refuse, or one that may cost extra. [How it works](https://routes.sh/docs/carry-on/).

## In software

**Which AI on this machine can take work now?** One small answer, for a script, an orchestrator or another agent:

```sh
routes now codex --alone && codex exec "Tidy the tests"
routes now --json      # yes, likely, check, unknown or no for each, with why, and which to pick
```

It puts together what the company allows, the sign-in, the company's own word on whether it may be used now, and what is left. It starts nothing and uses up none of a plan. It doesn't question you: Claude Code and Codex are asked about their own accounts. The shape is [fixed](https://routes.sh/schema/now.json), so you can build on it: [Who can take work now](https://routes.sh/docs/now/).

Add `--json` to any other question. `routes mcp` is what an AI program starts. In your own app:

```ts
import { open } from "routes.sh/open";   // npm install routes.sh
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
- It never forces an AI to close, never starts one while another is at work in the same folder, and with nobody there it stops when it can't be sure.
- Codex and OpenCode can work on in the background after their window is closed. When one of those runs out, Routes asks the program itself whether it has stopped, and you only if it can't say: [How your files are protected](https://routes.sh/docs/protection/).
- Asked a question, it never picks for you and never ranks. Given a job, it keeps to the models you named, in your order, on plans you allow.
- It doesn't get round a limit. It moves work between AIs you signed in to yourself, each used under its own company's rules.
- It never sees a key, sells nothing, and passes on nobody's AI. A task goes from your machine to the program you use, and never to us.
- `connection()` lists every host a key would go to. Ask the owner before a host you don't already trust.
- It doesn't hold the whole market. [These are the plans it knows](https://routes.sh/plans/), and new ones come in by themselves from open lists. Until somebody has read a company's own page, every rule of its plan says "not checked". **It isn't the authority on prices:** they come from [open projects that keep them](THIRD-PARTY.md), second-hand and dated, wherever one does. It has no evidence of its own on how well any model performs. What people report is [counted apart](https://routes.sh/v2/reports.json).

## The software and the registry change separately

- New prices, rules and models arrive in the registry. No new version of the package is needed.
- Within `/v2/` fields may be added, but never removed, renamed or given new values. Anything else is `/v3/`.
- A registry that is malformed, too big, older, or (when a key is set) unsigned is refused, and the copy kept. `routes rollback` goes back one.
- `ROUTES_ADDRESS` changes where it comes from (`off` for never), `ROUTES_REFRESH_HOURS` how often at most (24), `ROUTES_HOME` where the copy is kept.
- `watch` tells an app only about its own jobs, when the market changes or when a fact grows old. It begins from the registry held when it starts: after a restart, ask `since(day)` for what happened in between.

## How it stays true

Every page a fact came from is looked at once a day, [in the open](https://github.com/reynolds-uk/routes/actions/workflows/keep.yml). If its lines about money, terms or access have changed, the facts resting on it turn `uncertain` until somebody reads it again. A rule or an address is never changed by itself, and a price only from an open project, marked as theirs. [How it runs](ops/README.md), and [where the facts come from](https://routes.sh/docs/registry/).

**What waits to be read is [listed here](https://github.com/reynolds-uk/routes/issues?q=is%3Aopen+label%3Ato-read).** Reading one page and saying what it says now is the most useful thing anybody can do. [How to put something right](CONTRIBUTING.md).

New here? [These are small, and would help](https://github.com/reynolds-uk/routes/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22). To hear when a new version is out, press **Watch** at the top of this page on GitHub, then **Custom**, then **Releases**.

## Licence

Created by [David Reynolds](https://github.com/reynolds-uk). The software is [Apache 2.0](LICENSE). The facts are [CC BY 4.0](LICENSE-DATA.md): use them for anything, and say they came from Routes. Some came from other open projects and [keep their own terms](THIRD-PARTY.md). No company listed has approved or paid for this.

You can use it, change it and sell what you build with it. If you pass on a changed version, give it a name of its own. [The licence in plain words](https://routes.sh/docs/licence/).
