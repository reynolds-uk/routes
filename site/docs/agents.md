# Agent guide

For an AI that uses Routes. <what> You can ask it what somebody has, what they can do with it, what is left, and what could go on. Your own knowledge of AI prices and rules is probably out of date; this is looked up.

**Not set up yet?** [The first page](/index.md) says how to ask once with nothing installed, and how to keep it. Ask for any page here as `text/markdown` and you get it without the furniture. `routes.sh/` and a model's name is that model, such as <https://routes.sh/glm-5.4>.

**One question about every plan?** [What AI plans allow](/rules/) has overnight use, your own software, business, sharing, limits and data, plan by plan. [End dates](/ending/) and [every price](/compare/) are lists too. The skill is at [`/.well-known/agent-skills/index.json`](/.well-known/agent-skills/index.json), with its fingerprint.

## When to use it

- "Which plan or model should I use?"
- "What can I do with what I pay for?" "Am I paying for anything twice?"
- "What else is like the plan I have?"
- "Am I allowed to use this plan for that?"
- "I've hit my limit."
- Before you set up or run anything on a person's AI plan.

## What to call

- **A question from a person: `can_i_use`, at once, with only what they said.** Don't ask them anything first. It sees which plans this machine is signed in to, works through what was left out, and says if it matters. Pass on its `answer`.
- **What can I do with my subscriptions, with no model named? `my_ai`.** It gives what they have, what each plan allows, what is left where that is known, and which models they pay for twice. Pass on its `answer`, then only the part of `can` they asked about. `allowed`, signed in, left and `ready` are four things: never say one for another. Their own words are understood: "Claude Ultra". An API account goes in `accounts`, as "Anthropic API", with no key. What it costs is on top of any plan.
- **Before you hand work to another agent, or start one: `who_can_work`.** It says which AI on this machine can take work this minute: `yes`, `likely`, `check`, `unknown` or `no`. Use the one in `pick`. With no `pick`, ask the person. `unknown` is never a yes, and `yes` can still be refused. Claude Code and Codex were asked about their own accounts, so don't ask the person whether credits are on when `goes_on` says. From a terminal: `routes now --json`. [The whole of it](/docs/now/).
- Before something is really set up or run: `check_use`. Give **the whole job**: model, application, unattended, business, no_extra_spend. With one left out, nothing is ever ready. Add owned_tiers.
- At a limit: `check_use` again, with the plan in `used_up`. `whats_left` says when each plan opens again.
- Work that should go on by itself, through limits and models that go: offer `routes do`, in one line, or write a job for `routes run`. Both use up the person's plans, so only with a yes. With nobody at the terminal it asks nothing: show the person what `--dry` says is unsettled, and add a code with `--met` only once they have said so. [How](/docs/carry-on/).
- No plan can, or they are all out: `pay_by_use` says who sells the model by use, and for how much. Never spend without a yes.
- Something like a plan: `find_alternatives`. Two side by side: `compare_tiers`.
- Setting one up: `get_connection`. Doubts: `get_evidence`. News: `get_changes`.
- Before building on a model, or when one is missing: `whats_ending`. A plan can drop a model long before its maker does.
- `found_on_this_machine` names plans the programs here are signed in to. Keep it short: two to four sentences, no table. `plans_from_this_machine` names those the person saved. Don't ask again.

## What to do with the answer

- Follow `next`. Do the `app` steps yourself. Ask the person only the `person` ones, one at a time, and only if you don't already know. **Answer first, ask after:** a question that wouldn't change the answer isn't worth asking.
- Only `ready` means go. **Never say yes for the person, and never guess a code.**
- `uncertain` can't be settled by asking. Read the company's page, or say it isn't known.
- If there is a `warning`, don't state those facts as current.
- If there is an `instead`, say it: those are plans they already pay for that may do the job with another model.
- Look at `not_recognised`: a plan listed there wasn't counted. With `not_understood`, something said against the use wasn't clear, so nothing is ready until you settle it.

## When you, or another AI, run out

- The person asks what happens when you run out? `routes doctor` says what is ready here. `routes rehearse` shows it, but only with the person at a terminal, because it asks them.
- Never start `routes resume` or `routes move` for them. Each closes the AI that was at work, which may be you. They can type `routes move` themselves, in another terminal window, to change AI before anything runs out.

- You may be asked to keep a note, or told that little of a plan is left. Then write where you have got to in `.routes/note.md`: what was asked, what is done, what was decided and why, what didn't work, what is left, how to check it. No keys. Keep it up to date.
- You begin, and there is a `.routes/handover.md`? Another AI was here before you. Read it, look at what is done, and don't do it twice. Before you guess why something was done, or try what may have failed already, ask [`recall`](/docs/recall/) with a few words, or type `routes recall "a few words"`.
- `ROUTES.md` holds the person's own rules. Follow its words, and never change its settings: a changed one is not obeyed until the person agrees to it.

## What to tell the person

The answer, the reason, its source and the day it was read, what is still not known, and whether it could cost extra. Say that a route hasn't been tried for real unless `tried_for_real` is true.

## Never

- Ask to see a key, or put a key, a prompt or private work in an argument.
- Sign in, pay, accept terms, or switch provider without the person's yes.
- Call one plan the best. Routes gives facts and no order of merit.

Every page here has a plain version: `/docs/check_use/` is also `/docs/check_use.md`. The list is at `/llms.txt`.
