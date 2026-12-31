# Carry a job on

Plans run out in the night, services get busy, and models are retired. With Routes, **a job runs on a plan you already pay for, and when that way shuts, it moves to the next one you allow.** It begins with a small model and steps up only if the work isn't good enough. Nobody has to be there.

See it first, with made-up limits and no AI asked:

<demo>

This is for a job you hand over from the start. For an AI that runs out while you work with it, see [When an AI runs out](/docs/when-it-runs-out/).

## In one line

```sh by-hand
routes do "Tidy the tests" --models glm-5.4,claude-opus-5-6 --for me --check "npm test"
```

- `--models` are the ones that will do, smallest first. It never uses one that isn't there.
- `--for me` or `--for work` must be said, because plans allow some uses and not others.
- `--credits openrouter:5` lets it [pay by use](/docs/pay-by-use/) once your plans are out, up to $5 a month with that seller. Without it, nothing is spent.
- `--check` is any command that ends well only if the work is good: your tests, a type check, a script of yours. Leave it out and the first answer is taken.

The first time, it asks what only you can know, such as whether spending past the plan is switched off. **A yes is remembered. A no leaves that plan out.** With nobody at the terminal it asks nothing, and leaves out what isn't settled.

Add `--dry` to see each way it could use, and why the rest are shut. That runs nothing. It works in the folder you are in, so use one with version control.

You can also begin from the screens: type `routes`, then **Carry a job on**.

## In a file, to use again

Put this in `routes.json`, in the folder the work is in:

```json
{
  "jobs": [
    {
      "id": "tidy-tests",
      "models": ["glm-5.4", "claude-opus-5-6"],
      "task": "task.md",
      "check": "npm test",
      "unattended": false,
      "business": false,
      "no_extra_spend": true
    }
  ]
}
```

- `models` and `check` are as above.
- `task` is a file with what to do, in your own words. Or leave it out and send it in: `routes run tidy-tests < task.md`.
- `unattended` says whether it runs with nobody there. `business` says whether it is for work. Both must be said.

Look first, then run it. What it does is told as it goes, and the answer comes out at the end:

```sh by-hand
routes run tidy-tests --dry
routes run tidy-tests
```

## What moves a job, and what doesn't

| What happened | What it does |
|---|---|
| The allowance ran out | Leaves the whole plan alone until it opens again, and goes to the next way |
| Busy | One more try in the same place, then the next way for five minutes |
| Signed out, or asked to pay | Goes to the next way, and leaves that one for six hours. Once it's put right: `routes run tidy-tests --again` |
| The model is gone | The same model somewhere else, then the next model |
| Nothing said for 20 minutes | Stops it, and goes to the next way. `quiet_minutes` changes that |
| Your check failed | The next model up, told what the check said |
| Something nobody can name | Shows what the program said, and gives a different program one go. If that fails too, it stops |
| The request itself was wrong | **Stops.** Another plan would only be spent on the same mistake |

The next AI is told that the work was begun, and to look at what is there first. It works in the same folder.

One job at a time runs in a folder, so that two AIs don't change the same files: a second one ends with 75. Routes doesn't copy your files before a job like this, so use version control if it may change them.

If every way is shut, it says when the first one opens. It ends with 75, which means "try later" to a timer. Or set `wait_minutes`, and it waits.

## How it knows which model is big enough

It doesn't guess how hard a task is. **It tries the small one, and your check decides.** What passed is remembered for each kind of job, on your machine. A model that passed fewer than one in three of its last tries is kept for last, and gets another go every tenth run, because models change.

Jobs of one sort can share what they learn: give them the same `kind`.

## What it never does

- **Use a plan you didn't name,** or one a program here isn't signed in to.
- **Use a way the rules refuse,** or one that may spend beyond the plan, unless you set `no_extra_spend` to `false`. Credits are used only with a seller you named, up to your limit.
- **Take silence for a yes.** Where a company doesn't say whether a use is allowed, that way is shut. If you have read the page and choose to go on, name it in `accept`. That is your decision, and it's shown each time.
- **Quietly bill you.** An API key left in your settings would make Claude Code or Codex charge for the work in place of using the plan. Those settings aren't passed on.
- **See a key.** Each program uses its own sign-in.

A `routes.json` can run commands, as a `package.json` can. Read one that somebody else wrote before you run it.

## What it can drive

| Program | How | Tried by us |
|---|---|---|
| Claude Code | `claude -p`, on the plan it's signed in to | It starts, and says when it isn't signed in. A whole job, only with a stand-in |
| Codex | `codex exec`, on the ChatGPT plan it's signed in to | It says what is left, and when it has run out, for real. A whole job, only with a stand-in |
| OpenCode | `opencode run`, on OpenCode Go | With a stand-in, not yet for real |

A model can also be named with where it runs: `program:codex` is Codex with its own usual model, `program:opencode:glm-5.4` is that model in OpenCode alone, `openrouter/z-ai/glm-5.4` is one seller alone, and `local/qwen3.6:35b` is a model on your own machine, run with Ollama.

To let a program change files or use tools by itself, give it its own words in `args`: `"args": { "claude-code": ["--permission-mode", "acceptEdits"] }`. For any other way in, give a command in `with`. The task comes on its input: `"with": { "vercel-token-pass/restricted-key": ["my-agent", "--model", "{model}"] }`.

## Every setting

| Name | What it does |
|---|---|
| `programs` | Only these, such as `["claude-code"]`. Otherwise all three |
| `prefer` | Plans or ways in to try first |
| `accept` | Ways in to use although the company doesn't say |
| `conditions_met` | Things you have settled, by the codes `--dry` shows |
| `credits` | Sellers to pay by use, each with the most to spend in a month in US dollars: `{ "openrouter": 5 }` |
| `keep` | Leave a plan alone once this share is left. `0.2` keeps a fifth for you |
| `kind` | Learn together with other jobs of this kind |
| `wait_minutes` | If all is shut, wait up to this long |
| `quiet_minutes` | Stop a program that says nothing for this long |
| `check_minutes` | Stop a check that takes longer than this. Otherwise 30 |
| `args`, `with` | A program's own words, or your own command |

In one line, `--programs`, `--credits`, `--accept`, `--kind` and `--met` (for `conditions_met`) do the same. `--alone` says that nobody will be there, and `--may-spend` allows spending past the plan.

## What is left

`routes left` shows how much is left of each plan. It asks Claude Code and Codex by itself, and remembers limits that jobs ran into. For the others, send in what the company answers. Your key stays in your own shell:

```sh by-hand
curl -s https://opencode.ai/inference/go/v1/usage -H "Authorization: Bearer $OPENCODE_KEY" | routes left opencode-go
```

Once Claude Code is connected, what it says at its foot is read too, so what is known stays fresh while you work.

## In your own app

The same engine, with your own calls. Throw what the company sent back, and it reads why:

```sh
cd "$HOME/.routes/app"
node --input-type=module <<'JS'
import { open } from './dist/open.js'
import { memoryLedger } from './dist/ledger.js'
const live = await open()
let calls = 0
const done = await live.carry({
  id: 'summary', models: ['glm-5.4'], programs: ['opencode'], unattended: false, business: false,
  mine: ['opencode-go-plus', 'vercel-token-pass'], have: ['set:opencode-use-balance-off', 'set:vercel-token-pass-only']
}, async (way) => {
  // Your own call goes here, with your own key for way.route. This one pretends the first plan is out.
  if (++calls === 1) throw { status: 429, headers: { 'retry-after': '7200' }, body: { error: { type: 'rate_limit_error' } } }
  return `${way.ask_for} answered`
}, { ledger: memoryLedger(), check: (text) => text.includes('answered') || 'No answer in it' })
console.log(done.why, done.steps.map((s) => `${s.way.plan}: ${s.went}`))
JS
```

Leave `ledger` out and what it learns is kept in `~/.routes/state.json`, for every job on the machine.
