# Pay by use

You can use a model without a subscription: buy credits from a seller, or hold a key, and pay for the tokens you use. Routes holds who sells each model that way, and at what price.

```sh by-hand
routes credits glm-5.4
```

It lists the model's maker and the sellers with the most models, with prices for a million tokens. `--all` gives every seller. `routes credits openrouter` gives what one of them sells.

An AI asks the same with [`pay_by_use`](/docs/pay_by_use/), and can have a cost worked out from a number of tokens.

## Where the prices come from

They come from [models.dev](https://models.dev), an open project that keeps them, and are fetched once a week. **Routes isn't the authority on them, and hasn't checked the sellers.** Every answer says the day they were fetched. Look at the seller's own page before you pay. Be careful where a price is far below the rest: it may be for less than you expect. The monthly price of a plan is second-hand too, for most of them, and [comes from two other open projects](/docs/registry/). What a plan allows is different: we read that on the company's own page.

## Say which accounts you have

```sh by-hand
routes mine add "Anthropic API, OpenRouter"
```

Then [My AI](/docs/my-ai/) shows them beside your plans, and a question about a model says whether an account of yours has it, and at what price. `routes mine remove "OpenRouter"` takes one away. It is only a name. Your key is never asked for.

## Let a job spend, up to your limit

Your plans always come first, because they are already paid for. Credits are used only once no plan you allow is open, only with a seller you name, and only up to the sum you set:

```sh by-hand
routes do "Tidy the tests" --models glm-5.4 --for me --credits openrouter:5
```

That is at most $5 a month with OpenRouter, for all your jobs together. The same can stand in `routes.json` as `"credits": { "openrouter": 5 }`, or in your [rules for when an AI runs out](/docs/when-it-runs-out/) as `credits: openrouter up to $5 a month`.

- **Your key stays where it is.** Sign in to the seller in OpenCode, with `opencode auth login`. Routes starts OpenCode and never sees the key. Claude Code and Codex can be used with a key of your own from their makers, if `ANTHROPIC_API_KEY` or `CODEX_API_KEY` is set.
- **It is counted as it goes.** A job is stopped at the first step past your limit. `routes credits` shows what this month's jobs have spent.
- **A program that doesn't say what it cost isn't used again** until you have looked, because your limit couldn't be kept.
- **A model that has failed your check isn't bought** to fail again somewhere else.

**The count here is a reckoning, not a bill.** One step can go past the limit before it is seen. In a window you open yourself, nothing here can count or stop anything. So set a limit on the key at the seller too: that is the one that holds.

## On your own machine

A model that runs on your own computer costs nothing for each use, and has no limit to hit. Name it with `local/` in front, and it takes its turn in your order:

```sh by-hand
routes do "Sum up the notes in notes.md" --models local/qwen3.6:35b,glm-5.4 --for me
```

It is run with Ollama. That way it only answers: it can't open or change files. To run it with a program that can, put that command in `routes.json`, under `with` and `local`.
