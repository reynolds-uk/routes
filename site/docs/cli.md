# Command line

Plain words for a person, JSON for software, and the same facts in both. Every question is answered on your machine. Only `routes do`, `routes run`, `routes open`, `routes resume`, `routes move` and `routes rehearse` pass anything on: they give a task to the AI programs you already use.

## Open it

```sh
routes
```

Type part of a model or a plan to find it, or move through the list with the arrow keys. From here you can also see what you have and what you can do with it, see what is left, carry a job on, choose what happens when an AI runs out, and connect your AI. Enter opens, Esc goes back, and the keys for each screen are along its foot. What you looked at last stays in your terminal when you leave, with the words that ask for it again.

Only a person at a terminal gets screens. In a script, a pipe or a build, and with `--plain` or `--json`, it only prints. Set `ROUTES_STILL=1` for no movement, or `NO_COLOR=1` for no colour.

## What you have, and what you can do

```sh
routes mine
```

[My AI](/docs/my-ai/): your plans and their cost, which are signed in, what is left, what each allows, which models you pay for twice, and what is ending. With `--json`, the same for software. At a terminal it opens as a screen, and `c` changes what you pay for. In a script:

```sh
routes mine add "OpenCode Go Plus"
routes mine add "Anthropic API"
routes mine remove "OpenCode Go Plus"
```

What you say is kept in `~/.routes/mine.json`, on your machine only. Your AI gets it too, so it needn't ask. `routes left` gives only what is left.

```sh by-hand
routes advice
```

[What is worth knowing](/docs/worth-knowing/): a week that won't last, hours in which use counts less, a size that is too big. `routes advice off` stops it, whole or by kind.

```sh by-hand
routes now
```

[Who can take work now](/docs/now/): which AI on this machine is allowed, signed in and open this minute. Add a program to ask about one, `--alone` for a job with nobody there, `--work` or `--me`, and `--may-spend` if it may cost more than the plan. It asks the programs and not you. It ends with `0` when one can and `3` when none is known to be able to, so a script can use it.

## When an AI runs out

| Type | What it does |
|---|---|
| `routes connect` | Let the AIs on this machine say when they run out, and ask Routes for themselves. It shows each change first. Name some to do only those: `routes connect claude codex` |
| `routes open goose "Fix the tests"` | Work in [one of 20 more agents](/docs/acp/), in a window that Routes draws, so that it hears when that one runs out |
| `routes page` | [A live page](/docs/page/) in your browser: who is at work, what is left, and a yes by a press |
| `routes move` | Go on in another AI now, [before anything has run out](/docs/when-it-runs-out/#before-it-runs-out). `--with codex` names it, and words in quotes say what it should do next. `--dry` shows what it would be given |
| `routes resume` | Go on with what an AI had to leave in this folder, in another. `--with codex` names it. `--dry` shows what it would be given |
| `routes recall "the login error"` | Look through what an earlier AI said, ran and decided in this folder. [What the next AI is given](/docs/what-moves/) |
| `routes work` | What happened at each handover and each job: what did it, how long it took, whether it passed your check, and whether you had to step in. `routes work back <its number>` [puts the files back](/docs/protection/), and `routes work share` makes [a picture you can post](/docs/protection/#share-a-picture-of-a-handover) |
| `routes rehearse` | Move a small made-up job to your real next AI, before it matters. `--with codex` names it |
| `routes doctor` | What is ready on this machine, and what isn't. It changes nothing |
| `routes rules` | What happens here when one runs out, and what it could use now. `routes rules new` writes your own |
| `routes tell` | How you are told. `routes tell test` tries it, `routes tell phone` sets up your phone, and `routes tell phone yes` lets you say yes from it |

[When an AI runs out](/docs/when-it-runs-out/) has the whole of it.

## Add an AI tool

| Type | What it does |
|---|---|
| `routes plugs` | The tools Routes can go on with |
| `routes plug add mytool.json` | Add one of your own. It takes a person at a terminal |
| `routes plug test codex` | The same tests for every tool. No AI is asked, and none of a plan is used |
| `routes plug show codex` | How a tool is described |
| `routes plug tell my-tool` | What a tool sends its messages to |

[Plug in a tool](/docs/plug/) has the whole of it.

## Ask about a model

```sh
routes glm-5.4
routes glm-5.4 in opencode with me there for myself never spending extra
routes glm-5.4 in my own program overnight for work --json
```

Say as much of the job as you know. At a terminal it asks for the rest, with choices to pick from. Ordinary English works too: `routes "can I use glm-5.4 while I sleep?"`. No AI reads it, so a part that isn't understood is told, not guessed. **With a part left out, nothing is ever ready.**

## Look up a plan or a family of models

```sh
routes "OpenCode Go"
routes claude
routes plans
routes models gemini
```

A plan comes on one screen, with what it costs, what it allows, what happens at the limit, and where that was read:

<terminal run="routes opencode go">

## What else is like it, and what is ending

```sh
routes like "OpenCode Go Plus"
routes ending
routes ending claude-opus-4-5
```

## Do a job, and carry it on

```sh by-hand
routes do "Tidy the tests" --models glm-5.4,claude-opus-5-6 --for me --check "npm test"
```

It runs on a plan you already pay for. When that runs out, or the work doesn't pass your check, the next one you allow takes over. What you leave out it asks, and it remembers each yes. [Leave a job to Routes](/docs/carry-on/) has the whole of it.

| Type | What it does |
|---|---|
| `routes do "..."` | One job, said in one line. Add `--dry` to see which ways it could use, and run nothing |
| `routes run nightly` | A job written down in `routes.json` |
| `routes run nightly --again` | The same, once you have signed in again or put something right |
| `routes left` | What is left of each plan, as far as this machine knows |
| `routes proof` | Which ways in have really answered here. `--share` opens a form for you to send, or not |
| `routes demo` | See a job carried on, with made-up limits and no AI asked |

Each ends with a number a script can use: 0 for done, 75 for "everything is shut, try later", 130 if you stopped it, and 1 for anything else.

## What a model costs by use

```sh by-hand
routes credits glm-5.4
routes credits openrouter
routes credits
```

The first gives who sells a model without a plan, and for how much. The second, what one seller has. The last, what your jobs have spent this month. See [Pay by use](/docs/pay-by-use/).

## Look after jobs of your own software

When your own software makes the calls, name the one route it uses, in a `routes.json`:

```json
{
  "jobs": [
    {
      "id": "nightly",
      "route": "vercel-token-pass/restricted-key",
      "model": "glm-5.4",
      "application": "custom",
      "unattended": true,
      "business": true,
      "no_extra_spend": true,
      "conditions_met": ["plan:vercel-pro", "set:vercel-token-pass-only", "connected:vercel-token-pass/restricted-key"]
    }
  ]
}
```

- `routes check` says which can run now. It ends with an error if any can't, so a script, a timer or a build stops in time. Add `--json` for software.
- `routes watch` stays running, and prints one line of JSON when a job is touched: a rule changed, a trial ended, or a fact grew old.

A job here must be on a plan you gave to `routes mine`. The same file can hold jobs for `routes run`: those have `models` where these have `route`, and `routes check` looks at both.

## How it knows your plans

When you ask what your plans can do, Routes asks the AI programs on this machine which plan they are signed in to, with their own status commands: `claude auth status`, `codex login status` and `opencode auth list`. Claude Code and Codex are also asked what is left, and whether they can go on past the plan for money: with Claude Code's own `/usage` report, and the way Codex's own editor add-on asks. That uses no model and none of your plan. It takes those facts and the name of the plan. It reads no key and no email address, and sends nothing. What is left is kept in `~/.routes/state.json`. `ROUTES_LOOK=off` stops it.

A program doesn't always say the size of a plan, and being signed in isn't proof that a plan is paid up. Claude Code takes the size down when you sign in to it, so after a change of plan it can be old. So this is used to answer you, and never to call a job ready. Your own word always wins. `routes mine` is where you say it for certain.

## Read a company's own file

```sh by-hand
routes read example.com
```

A company can put its plans and rules in [one file on its site](/docs/plan-file/). This reads it, says what it holds, and says what is wrong with it.

## Every question, as JSON

Any question by its own name gives JSON. Write lists with commas, and `true` or `false` for each switch.

```sh
routes find_alternatives to="OpenCode Go Plus" most_usd_a_month=40
routes check_use model=glm-5.4 application=opencode unattended=false business=false no_extra_spend=true owned_tiers=opencode-go-plus only_owned=true \
  | node -e 'const a = JSON.parse(require("fs").readFileSync(0)); console.log(a.routes.some((r) => r.status === "ready") ? "go" : "stop: " + a.answer)'
```

A plan in `used_up`, or a code in `conditions_not_met`, that isn't recognised holds everything back until you say which was meant. What speaks against a use is never dropped for a spelling mistake.

A question ends with an error only when it was wrong, or nothing by that name is held. **"No route is ready" is an answer, not an error.** `routes check` is the one that fails.

## Keep it fresh

It looks for newer facts by itself, at most once a day. `routes refresh` looks now, and `routes rollback` goes back one. Only the facts are fetched that way.

For a newer program, run `routes update`. It fetches the same [install script](/install), checks the download against its fingerprint, and keeps your plans.

## Settings

| Setting | Does |
|---|---|
| `ROUTES_LISTEN=off` | An AI program started with this tells Routes nothing when it runs out. For programs of yours that handle that themselves |
| `ROUTES_TELL=off` | No notices and no questions on the screen |

More are in [Where the facts come from](/docs/registry/).

## Take it all away

```sh by-hand
routes disconnect
rm -rf ~/.routes ~/.local/bin/routes
```
