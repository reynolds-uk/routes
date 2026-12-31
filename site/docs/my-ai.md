# My AI

What you have, and what you can do with it: your plans and their cost, what each allows, which models you pay for twice, and what is ending. One answer, in three places, and the same in each.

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

Each answer names the plan, gives the company's own words where they matter, and links the page they were read on.

## Four things that are not the same

| | Who says so |
|---|---|
| **Allowed** | The company, on its own pages. Where it says nothing, the answer is "not clear", and never yes |
| **Signed in** | The AI programs on your machine, when Routes asks them |
| **Left** | The programs again, or a limit that a job here ran into. Otherwise "not reported" |
| **Ready** | All three, and nothing left to check. "Ready now" when the company itself says so at that moment. "Looks ready" when only a meter with some left does |

A plan can allow a job and have nothing left. It can have plenty left and not allow it. So they are told apart, and nothing is worked out from silence.

## What each place can see

| | In the browser | On your machine |
|---|---|---|
| What each plan allows, its cost and its models | Yes | Yes |
| Which plans you are signed in to | No. You tick them | Yes, from Claude Code, Codex and OpenCode |
| What is left | No | From Codex, from Claude Code while it is connected, and from limits a job ran into |

**Nobody can see what is left in the chat apps.** ChatGPT, Claude and Gemini show it to you, inside the app, and tell it to no one else. Routes never claims to know.

In the browser, what you tick is worked out in the page and kept in that browser. On your machine it is in one file, `~/.routes/mine.json`. Neither is sent anywhere.

## What it doesn't do

It doesn't say which plan to keep or drop, and it puts none first. When two plans have the same model, it says so, and says that each has its own limits and programs. What that is worth to you is yours to judge.

What it says of a use is for your own ends. Work is a question of its own, because plans often treat it apart. To check one job in full, before it runs, there is [`check_use`](/docs/answers/). To see which AI could take work this minute: [`routes now`](/docs/now/).
