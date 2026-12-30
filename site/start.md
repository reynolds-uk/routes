# Routes

> Tells you which AI plans can do a job, before the job runs: what each plan allows, what it costs, and what stops it. Free, no account, no key. It answers on the person's own machine, so no question leaves it.

You are probably an AI, and somebody has asked you to use this. Here is all of it.

## Ask one thing, with nothing installed

```sh by-hand
curl -fsSL https://routes.sh/try | sh -s -- glm-5.4 in opencode overnight for work
```

Change the words to fit the job: the model, then the program (`opencode`, `claude code`, `codex`, `grok build` or `my own program`), then `overnight` or `with me there`, `for work` or `for myself`, and `never spending extra` or `may spend extra`. Say all of it, or nothing can be called ready. Add `--json` for data. It needs Node.js 22.18 or later. It leaves nothing behind. It is the same program as the installed one, so the answer is the same: nothing here needs an install first.

No terminal? Read `https://routes.sh/` and a model's name, such as <https://routes.sh/glm-5.4>. That has every plan with the model, and what each allows.

## Keep it, if the person wants it

Tell them first what this puts on their machine: one folder, `~/.routes`, and one command, `~/.local/bin/routes`. No sudo.

```sh by-hand
curl -fsSL https://routes.sh/install | sh
~/.local/bin/routes connect
```

The second line only shows what it would change in Claude Code, OpenCode, Codex, Gemini CLI and Grok Build. When the person has agreed, run it again with `--yes`. They then ask Routes for themselves, after a restart. **You needn't wait for one: every question works from the terminal now.**

Then ask the person once which AI plans they pay for, and save it:

```sh by-hand
~/.local/bin/routes mine add "OpenCode Go Plus, Claude Ultra"
```

## What comes back

<terminal run="routes glm-5.4 in my own program overnight for work never spending extra" mine="vercel-token-pass-plus">

- **Only "Ready" means go.** Anything else has things to settle. `--json` lists them in `to_confirm`: the question to put to the person, and where the setting is. Never answer yes for them. Once settled, ask again with `routes check_use`, their codes in `conditions_met`.
- "Silent on" and "Not checked" mean nobody knows. It isn't a yes.
- With `--json`, each way carries the page it was read on, and the day. Tell the person both.
- Never ask to see a key, and never put one in a command.

## More

- A plan's price, rules and limits: `routes "OpenCode Go"`, or [the plans](/plans.md)
- What else is like a plan: `routes like "OpenCode Go Plus"`
- A model that is going away: `routes ending claude-opus-4-5`
- The plan ran out: `routes check_use model=glm-5.4 application=opencode unattended=false business=false no_extra_spend=true used_up=opencode-go-plus`
- Everything an AI can do with it: [the agent guide](/docs/agents.md). Every page: [the list](/llms.txt)
