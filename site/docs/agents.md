# Agent guide

For an AI that uses Routes. Your own knowledge of AI prices and rules is probably out of date; this is looked up.

**Not set up yet?** [The first page](/index.md) says how to ask once with nothing installed, and how to keep it. Ask for any page here as `text/markdown` and you get it without the furniture. `routes.sh/` and a model's name is that model, such as <https://routes.sh/glm-5.4>.

## When to use it

- "Which plan or model should I use?"
- "What else is like the plan I have?"
- "Am I allowed to use this plan for that?"
- "I've hit my limit."
- Before you set up or run anything on a person's AI plan.

## What to call

- Don't know what they pay for? `start_here`. Ask once, then pass their own words: "Claude Ultra" is understood.
- A use to check: `check_use`. Give **the whole job**: model, application, unattended, business, no_extra_spend. With one left out, nothing is ever ready. Add owned_tiers.
- At a limit: `check_use` again, with the plan in `used_up`.
- Something like a plan: `find_alternatives`. Two side by side: `compare_tiers`.
- Setting one up: `get_connection`. Doubts: `get_evidence`. News: `get_changes`.
- Before building on a model, or when one is missing: `whats_ending`. A plan can drop a model long before its maker does.
- If `plans_from_this_machine` is there, the person already saved what they pay for. Don't ask again.

## What to do with the answer

- Follow `next`. Do the `app` steps yourself. Ask the person only the `person` ones, one at a time, and only if you don't already know.
- Only `ready` means go. **Never say yes for the person, and never guess a code.**
- `uncertain` can't be settled by asking. Read the company's page, or say it isn't known.
- If there is a `warning`, don't state those facts as current.
- Look at `not_recognised`: a plan listed there wasn't counted.

## What to tell the person

The answer, the reason, its source and the day it was read, what is still not known, and whether it could cost extra. Say that a route hasn't been tried for real unless `tried_for_real` is true.

## Never

- Ask to see a key, or put a key, a prompt or private work in an argument.
- Sign in, pay, accept terms, or switch provider without the person's yes.
- Call one plan the best. Routes gives facts and no order of merit.

Every page here has a plain version: `/docs/check_use/` is also `/docs/check_use.md`. The list is at `/llms.txt`.
