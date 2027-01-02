# Who can take work now

One question that any software can ask before it starts an AI: **which one on this machine can take work this minute?**

```sh by-hand
routes now
```

```prints
Who can take work now
With you there, for yourself

Codex        yes
  OpenAI says it may be used now,
  and 62% of the 5 hours is left.
Claude Code  may cost
  59% of the week is left. Past its
  limit it goes on, and costs extra:
  usage credits are on.
```

That is an example, shortened, with a made-up amount left. It starts nothing, asks no AI, and uses up none of a plan.

**It doesn't question you.** It asks the programs, which know more about your account than you may:

| Asked | Says |
|---|---|
| Claude Code | The size of your plan when you signed in to it, what is left, and [whether usage credits are on](https://code.claude.com/docs/en/agent-sdk/typescript#sdkusagereport) |
| Codex | The size of your plan, what is left, whether it may be used now, and whether you hold bought credits |
| OpenCode | Which plans it is signed in to. Not what is left, or whether paying for more is on |

Claude Code doesn't take down a change of plan until you sign in to it again, so Routes says when the size comes from there (`size_from` for software). Your own word always wins: `routes mine`.

Where a program doesn't say, you are told so, and where to look. If you know the answer, `routes now --ask` takes it once and keeps it on your machine. No key and no name is read.

## Say what the job is

| Add | For |
|---|---|
| `codex`, `claude` or another program | Only that one |
| `--alone` | A job with nobody there. Some plans allow the one and not the other |
| `--work` or `--me` | Whose job it is. Left out, your [rules](/docs/when-it-runs-out/) say, or else it is your own |
| `--may-spend` | It may cost more than the plan. Left out, it may not |
| `--ask` | Be asked what no program here can say |
| `--json` | The answer for software |

## In a script

It ends with `0` when one can, `3` when none is known to be able to, and anything else if something went wrong. So this starts Codex only if it is allowed and open:

```sh by-hand
routes now codex --alone && codex exec "Tidy the tests"
```

From an AI, the same question is [`who_can_work`](/docs/who_can_work/). In Node.js it is `whoCan()`, in `dist/now.js`.

## The five answers

| `can` | Means |
|---|---|
| `yes` | The rules allow it, it is signed in, and the company itself says it may be used now |
| `likely` | The same, but only a meter with some left on it says so |
| `check` | Allowed, once what is in `settle` has been checked or set. On the screen it is "may cost" when only money is in question. Each says whether an `app` or only a `person` can do that |
| `unknown` | Something isn't known, such as what the company allows, or how much is left. Saying yes to it settles nothing |
| `no` | The rules, a limit or the company says no. `until` is when it opens, if that was said |

**Why a meter is only "likely".** A percentage isn't permission. Codex gives a plain yes or no of its own, and its makers say not to work one out from percentages or reset times. So Routes takes that word where there is one, and says "likely" where there isn't. Even a yes can be refused a moment later, so be ready for that.

## Accounts paid by use

An account you added with `routes mine add "Anthropic API"` has a row of its own, after the plans, with `"pays": "by_use"` and its name in `account`. It is `no` unless you add `--may-spend`, and never more than `unknown` or `check` with it, because nothing says how much credit is left. **It is never the `pick`.**

If `ANTHROPIC_API_KEY` is set where this runs, Claude Code on a Claude plan is `check` and not `yes`: the key could be charged in place of the plan.

## Which one to use

`pick` names one, and says why: your rules first, then the only one there is, then your own results. When none of those settles it, there is no `pick`, and the choice is yours.

## A shape you can build on

```json
{
  "routes_now": 1,
  "anyone": true,
  "pick": { "program": "codex", "plan": "openai-chatgpt", "why": "It is the only one known to be able to." },
  "workers": [
    { "program": "codex", "name": "Codex", "plan": "openai-chatgpt", "plan_name": "ChatGPT Plus", "can": "yes",
      "why": "OpenAI says it may be used now, and 62% of the 5 hours is left.",
      "allowed": "yes", "signed_in": "yes", "company_says": "yes", "goes_on": "no", "left": 0.62, "window": "5 hours" }
  ]
}
```

A part of it. The whole is in the [schema](/schema/now.json). While `routes_now` is `1`, a field may be added, and **none is taken away, renamed or given another meaning.** Leave alone what you don't know, and treat a value of `can` that you don't know as `unknown`.

To see it in a real app, read [how AGNTI takes this answer in](https://github.com/reynolds-uk/AGNTI/blob/v0.1.0/packages/shared/src/routes-now.ts). It is open source too.

## What it can't see

- What is left in Claude Code, if yours is too old to say (seen with version 2.1.358).
- What is left on OpenCode, which doesn't say.
- Anything on another machine. It is about the one it runs on.
