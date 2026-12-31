# Claude Code

You need [Routes on your machine](/docs/quickstart/) and Claude Code.

## Add it

```sh by-hand
routes connect claude
```

It shows what it will do and asks first. It does three things: adds Routes with Claude Code's own command, writes a short skill file that tells it when to ask without being told, and lets Claude Code [tell Routes when it has run out](/docs/when-it-runs-out/). To do only the first yourself:

```sh by-hand
claude mcp add --scope user routes -- "$HOME/.local/bin/routes" mcp
```

## See it answer

Start Claude Code again and ask something real. Don't name Routes:

```text
I pay for OpenCode Go Plus and I've hit my limit. What else can carry on with GLM 5.4 without spending more?
```

**The proof is a Routes tool in the activity,** and an answer with sources and days. An answer in general words didn't come from Routes. `claude mcp list` only shows that it's set up.

## Three different things

| | How you know |
|---|---|
| It's set up | It's in the list |
| It answers | You saw a Routes tool used |
| A plan works | You connected the plan yourself, and it answered a test. Routes can't tell you this |

**Tried by us:** adding it, taking it out, and asking it, with the real program on a Mac, on the 30th December. The answer came in 13 seconds, with its sources. On the 31st it did a small job that Codex had to leave at a real limit. If it asks whether you trust the folder, that is your choice.

## When a plan runs out

Routes hears it, tells you, and can carry the work on in Codex, OpenCode or on credit: [When an AI runs out](/docs/when-it-runs-out/). The line at the foot of Claude Code shows what is left, unless you have a line of your own: that stays. `routes left` and `routes now` ask Claude Code itself, which also says whether usage credits are on.

## Take it out

`routes disconnect` takes out all three. `claude mcp remove --scope user routes` takes out only the first.

If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [Claude Code on MCP](https://code.claude.com/docs/en/mcp).
