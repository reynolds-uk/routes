# My AI

What you have, and what you can do with it: your plans and what you pay for by use, their cost, what each allows, which models you pay for twice, and what is ending. One answer, in three places, and the same in each.

| Where | How |
|---|---|
| In a browser, with nothing to install | [routes.sh/my-ai](/my-ai/): tick what you pay for |
| In a terminal | `routes mine` |
| From an AI, or your own program | [`my_ai`](/docs/my_ai/), or `routes mine --json` |

## What it answers

- Can I run a coding agent on what I pay for? **Can I leave one running with nobody there?**
- May my own program use it?
- What has to be switched off, so that it never costs more than the plan?
- May I use it for work? May I share it? Does the company learn from what I send, and can I stop that?
- Which models do I pay for more than once?
- What has changed on my plans, and what is ending?
- [What is worth knowing](/docs/worth-knowing/): a week that won't last, hours that count less, a size that is too big?

Each answer names the plan, gives the company's own words where they matter, and links the page they were read on.

## Four things that are not the same

| | Who says so |
|---|---|
| **Allowed** | The company, on its own pages. Where it says nothing, the answer is "not clear", and never yes |
| **Signed in** | The AI programs on your machine, when Routes asks them |
| **Left** | The programs again, or a limit that a job here ran into. Otherwise "not reported" |
| **Ready** | All three, and nothing left to check. "Ready now" when the company itself says so at that moment. "Looks ready" when only a meter with some left does |

A plan can allow a job and have nothing left. It can have plenty left and not allow it. So they are told apart, and nothing is worked out from silence.

## Paid by use as well

Many people have a plan **and** an API key, and those are two bills. Tick the account in the browser, or say it once on your machine:

```sh by-hand
routes mine add "Claude Ultra, Anthropic API"
```

It is shown beside your plans and never mixed in with them. You see what a plan of yours already puts into it, and what jobs here have spent of it. **No key is asked for, and none is read.** If a key is set on your machine, only its name is noticed.

**One trap it looks for.** With `ANTHROPIC_API_KEY` set, Claude Code [uses that key](https://code.claude.com/docs/en/authentication) in place of your Claude plan: always when it runs by itself, and otherwise once you have said yes to it. Then you pay for work that your plan would have covered. `routes mine` and `routes now` tell you when that could happen here.

## What each place can see

| | In the browser | On your machine |
|---|---|---|
| What each plan allows, its cost and its models | Yes | Yes |
| Which plans you are signed in to | No. You tick them | Yes, from Claude Code, Codex, OpenCode, GitHub Copilot, Grok Build and Hermes, as far as each says |
| What you pay for by use | You tick it | You say it, or a maker's key is set here |
| What is left | No | From the same programs, and from limits a job ran into |
| What is worth knowing | Offers and better hours | Those, and your pace, what goes unused, and the right size |
| Whether it could cost more than the plan | No | From Codex, Claude Code, GitHub Copilot and Grok Build, where they say if paying for more is on |

**Nobody can see what is left in the chat apps.** ChatGPT, Claude and Gemini show it to you, inside the app, and tell it to no one else. Routes never claims to know.

In the browser, what you tick is worked out in the page and kept in that browser. On your machine it is in one file, `~/.routes/mine.json`. Neither is sent anywhere.

## What it doesn't do

It doesn't say which plan to keep or drop, and it puts none first. When two plans have the same model, it says so, and says that each has its own limits and programs. What that is worth to you is yours to judge.

What it says of a use is for your own ends. Work is a question of its own, because plans often treat it apart. To check one job in full, before it runs, there is [`check_use`](/docs/answers/). To see which AI could take work this minute: [`routes now`](/docs/now/).
