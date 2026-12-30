# Claude Code

You need [Routes on your machine](/docs/quickstart/) and Claude Code.

## Add it

```sh by-hand
routes connect claude
```

It shows what it will do and asks first. It does two things: adds Routes with Claude Code's own command, and writes a short skill file that tells it when to ask without being told. To do only the first yourself:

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

**Tried by us:** adding it, taking it out, and asking it, with the real program on a Mac, on the 30th December. The answer came in 13 seconds, with its sources. If it asks whether you trust the folder, that is your choice.

## When a plan runs out

Claude Code can carry on by itself on your next plan: [Carry a job on](/docs/carry-on/). To see what is left as you work, set its status line to `routes left claude`.

## Take it out

`routes disconnect`, or `claude mcp remove --scope user routes`.

If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [Claude Code on MCP](https://code.claude.com/docs/en/mcp).
