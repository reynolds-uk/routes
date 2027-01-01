# Advice about your plans

You pay for a week, and use a third of it. Or it runs out on Thursday, every time. Routes sees both, and says so, in plain sums and with no AI.

```sh by-hand
routes advice
```

The same lines stand in [My AI](/docs/my-ai/), in `routes left`, in `routes now` and in what your own AI is told when it asks. Claude Code shows the pace in the line at its foot.

## What it can tell you

| | An example | What it rests on |
|---|---|---|
| **The pace** | "At the pace so far, this week of ChatGPT Plus will be used up on Saturday at about 06:30." It names what else you have with room | What the plan's own program last said |
| **What goes unused** | "88% of this week of Claude Max is still unused, and it starts again on Saturday" | The same |
| **Better hours** | "All use counts half now. The next busy hours begin at 06:00 tomorrow" | The company's own page, with the day it was read |
| **Offers** | An offer on a plan you hold, and when it ends | The company's own page |
| **It keeps running out** | How often in four weeks, and at what time of day, if there is one | What was seen on your machine |
| **Often too busy** | The hours in which a company often turned work away | What was seen on your machine |
| **The right size** | "Pro, at $20 a month in place of $100, would have been enough" | At least three whole weeks, and how the company compares its own sizes |
| **Hardly used** | A plan of which no more than 5% was used, week after week | At least three whole weeks |

## When it says nothing

- **Too little was seen.** A pace takes a little use. The right size takes three whole weeks.
- **The company gives no measure.** Sizes are compared only where their maker says how they compare.
- **The week wasn't an ordinary one.** Weeks with an offer, or in which a plan ran out, don't count towards the right size.
- **You don't hold the plan.** It never tells you to buy from somebody else. For what is like a plan, ask: `routes like "OpenCode Go Plus"`.

**The honest limit:** use in a chat app counts towards the same allowance, but it is only seen when a program on this machine next asks. So a size that looks too big may not be. Look at the company's own page before you change.

## Have less of it, or none

```sh by-hand
routes advice off offer
routes advice off
routes advice on
```

The first turns off one kind. The second turns off all of it, keeps no history and deletes what there was.

## What is kept

One file, `~/.routes/history.jsonl`: the name of a plan, how full a window was, when it starts again, and when it ran out. Sixty days of it. Nothing of your work, and nothing sends it. `routes advice forget` deletes it.
