# Routes

> <promise> <what>

<does>

When an AI hits its limit, Routes makes sure it has stopped, copies the files, and lets the next AI that the person allows go on from where it stopped. It knows what each plan allows, so it can also say that before a job begins. Free, open source, no account, no key. It runs on the person's own machine, and no question leaves it.

You are probably an AI, and somebody has asked you to use this. Here is all of it.

**Asked to set it up?** Go to step 2. **Asked a question about a plan or a model?** Begin with step 1.

## 1. A question: answer it first

Ask with only the words they used. **Ask them nothing before this: no form, no list of plans.** Routes sees which plans the AI programs on this machine are signed in to, works through whatever wasn't said, and tells you if it matters.

```sh by-hand
curl -fsSL https://routes.sh/try | sh -s -- glm-5.4 overnight
```

The first paragraph that comes back is the whole answer. Pass it on in a few lines, with the page it rests on. `--json` puts the same under `short`, with each page and the day it was read. More words can be added when they were really said: the program (`in opencode`, `in claude code`, `in codex`, `in my own program`), `with me there`, `for work` or `for myself`, `never spending extra`. It needs Node.js 22.18 or later, and leaves nothing behind.

They pay for a plan it didn't find? Name it, once Routes is installed: `routes can_i_use model=glm-5.4 unattended=true owned_tiers="OpenCode Go Plus"`.

No terminal? Read `https://routes.sh/` and a model's name, such as <https://routes.sh/glm-5.4>. That has every plan with the model, and what each allows.

They asked what they can do with what they pay for, or whether they pay for something twice, and named no model? Use `mine` in place of the model. It says what each of their plans allows:

```sh by-hand
curl -fsSL https://routes.sh/try | sh -s -- mine
```

They never open a terminal? <https://routes.sh/my-ai/> works out the same in their browser: they tick what they pay for, and nothing is sent.

## 2. Set it up, if they asked for that

```sh by-hand
curl -fsSL https://routes.sh/install | sh
~/.local/bin/routes connect
```

It puts one folder, `~/.routes`, and one command, `~/.local/bin/routes`, on their machine. No sudo. Already there? The same line brings it up to date and keeps their plans.

The second line only shows what it would change in the AI tools it finds: Claude Code, OpenCode, Codex, GitHub Copilot, Grok Build, Hermes and Gemini CLI. Put that to the person as **one yes or no**, and on a yes run it again with `--yes`. After a restart, those programs ask Routes for themselves, and all but Gemini CLI say when they run out. You needn't wait: every question works from the terminal now.

Once they have said yes, both lines can be one, with only the tools they use: `curl -fsSL https://routes.sh/install | sh -s -- claude codex opencode`. It connects those that are there and passes over the rest. More: <https://routes.sh/connect.md>

Then run `~/.local/bin/routes doctor`, and tell the person in a few lines what is ready and what isn't. To see a handover before it matters, they type `routes rehearse` themselves, in a terminal: it asks them, and uses a little of the next AI's plan.

If they named plans, save them, so nobody asks again: `~/.local/bin/routes mine add "OpenCode Go Plus, Claude Ultra"`

## 3. Later, and only if they ask you to run the job itself

**Asked a question? You finished at step 1. Asked to set it up too? You finished at step 2.** This part is for the moment before a job is really started. Then give the whole of it: the model, the program, whether anybody is there, for work or not, and whether it may spend more.

<terminal run="routes glm-5.4 in my own program overnight for work never spending extra" mine="vercel-token-pass-plus">

- **Only "Ready" means go.** Anything else has things to settle. `--json` lists them in `to_confirm`: the question to put to the person, and where the setting is. Never answer yes for them. Once settled, ask again with `routes check_use`, their codes in `conditions_met`.
- "Silent on" and "Not checked" mean nobody knows. It isn't a yes.
- With `--json`, each way carries the page it was read on, and the day. Tell the person both.
- Never ask to see a key, and never put one in a command.

## More

- Work that goes on by itself when a plan runs out: `routes do "..." --models glm-5.4,claude-opus-5-6 --for me`. It uses the person's plans, so only with their yes. [How it works](/docs/carry-on.md)
- What a model costs without a plan: `routes credits glm-5.4`. Spending is the person's decision, never yours
- An AI that ran out part of the way through: the person types `routes resume`. Don't start it for them: it closes the AI that ran out. [How it works](/docs/how-it-works.md), and [what is protected](/docs/protection.md)
- What they have, and what they can do with it: `routes mine`, or `routes my_ai` for JSON. [My AI](/docs/my-ai.md)
- What happened at each handover and job: `routes work`
- Another AI tool, or a harness somebody built: [plug it in](/docs/plug.md). [What works today](/works-with.md)
- How much is left: `routes left`
- A plan's price, rules and limits: `routes "OpenCode Go"`, or [look it up](/look-up.md)
- What else is like a plan: `routes like "OpenCode Go Plus"`
- A model that is going away: `routes ending claude-opus-4-5`
- The plan ran out: `routes check_use model=glm-5.4 application=opencode unattended=false business=false no_extra_spend=true used_up=opencode-go-plus`
- Everything an AI can do with it: [the agent guide](/docs/agents.md). Every page: [the list](/llms.txt)
