# OpenCode

You need [a copy of Routes](/docs/quickstart/) and OpenCode, on macOS or Linux.

## Add it

```sh by-hand
opencode mcp add routes --global -- node "$HOME/routes/src/cli.ts" mcp
```

`--global` makes it available in every project. Or write it in `opencode.json` yourself, with the full path:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "routes": { "type": "local", "command": ["node", "/path/to/routes/src/cli.ts", "mcp"] }
    }
  }
}
```

## See that it's there

```sh by-hand
opencode mcp list
```

Look for `routes`. This only shows that it's set up.

## See it answer

Start OpenCode again and ask:

```text
Use Routes. I have OpenCode Go Plus. What else can reach GLM 5.4, and what do the rules allow?
```

**The proof is a Routes tool in the activity,** and an answer with sources and days. An answer in general words didn't come from Routes.

## Three different things

| | How you know |
|---|---|
| It's set up | It's in the list |
| It answers | You saw a Routes tool used |
| A plan works | You connected the plan yourself, and it answered a test. Routes can't tell you this |

**Not tried by us yet.** The commands come from OpenCode's own page.

## Take it out

Delete the `routes` entry from `opencode.json`. Its pages give no command for this.

Next: [make it a habit](/docs/keep-checking/). If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [OpenCode on MCP](https://opencode.ai/docs/mcp-servers/).
