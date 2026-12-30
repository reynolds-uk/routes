# OpenCode

You need [Routes on your machine](/docs/quickstart/) and OpenCode.

## Add it

```sh by-hand
routes connect opencode
```

It shows what it will do and asks first. It does two things: adds Routes with OpenCode's own command, and writes a short skill file that tells it when to ask without being told. To do only the first yourself:

```sh by-hand
opencode mcp add routes --global -- "$HOME/.local/bin/routes" mcp
```

## See it answer

Start OpenCode again and ask something real. Don't name Routes:

```text
I pay for OpenCode Go Plus and I've hit my limit. What else can carry on with GLM 5.4 without spending more?
```

**The proof is a Routes tool in the activity,** and an answer with sources and days. An answer in general words didn't come from Routes. `opencode mcp list` only shows that it's set up.

## Three different things

| | How you know |
|---|---|
| It's set up | It's in the list |
| It answers | You saw a Routes tool used |
| A plan works | You connected the plan yourself, and it answered a test. Routes can't tell you this |

**Not tried by us yet.** The commands come from OpenCode's own page.

## Take it out

`routes disconnect` removes the skill file. Delete the `routes` entry from `~/.config/opencode/opencode.json` yourself: OpenCode's pages give no command for it.

If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [OpenCode on MCP](https://opencode.ai/docs/mcp-servers/).
