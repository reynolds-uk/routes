# OpenCode

You need [Routes on your machine](/docs/quickstart/) and OpenCode.

## Add it

```sh by-hand
routes connect opencode
```

It shows what it will do and asks first. It does three things: adds Routes with OpenCode's own command, writes a short skill file that tells it when to ask without being told, and lets OpenCode [tell Routes when it has run out](/docs/when-it-runs-out/). To do only the first yourself:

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

**Tried by us:** adding it, with the real OpenCode on a Mac, on the 31st December. **Not yet:** OpenCode asking Routes something by itself, or going on with work.

## When it runs out

A small plugin, `~/.config/opencode/plugins/routes.js`, tells Routes when a session has failed, and the work can go on elsewhere. It is written for version 1 and version 2 by their own documents. It has been put in, and hasn't yet been seen to tell of a real limit. Version 2 keeps working in the background after you close its window, so Routes starts it with a server of its own (`--standalone`), and asks you to stop it where it was yours. See [When an AI runs out](/docs/when-it-runs-out/).

## Take it out

`routes disconnect` removes the skill file and the plugin. Delete the `routes` entry from `~/.config/opencode/opencode.json` yourself: OpenCode's pages give no command for it.

If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [OpenCode on MCP](https://opencode.ai/docs/mcp-servers/).
