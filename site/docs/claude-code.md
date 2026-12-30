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

**Tried by us:** adding it and taking it out, with the real program. We haven't yet seen it answer in Claude Code. If it asks whether you trust the folder, that is your choice.

## Take it out

`routes disconnect`, or `claude mcp remove --scope user routes`.

If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [Claude Code on MCP](https://code.claude.com/docs/en/mcp).
