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

That is for version 2. In version 1, leave out `--global`: it adds it for all your projects anyway.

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

**Ready:** adding Routes, handing work on when OpenCode runs out, and taking work over. With version 2, seeing what is left of OpenCode Go too, if you are signed in to OpenCode's Console. **Beta:** OpenCode asking Routes by itself.

## When it runs out

A small plugin, `~/.config/opencode/plugins/routes.js`, tells Routes when OpenCode has run out, and the work can go on elsewhere. It works with version 1 (`opencode-ai` on npm) and version 2 (`@opencode/cli`). See [When an AI runs out](/docs/when-it-runs-out/).

**Version 1** waits at a limit, for hours if need be, and then tries again by itself. Routes hears of any wait over three minutes. If you let another AI go on, that window is closed first, so that the two don't meet later.

**Version 2** keeps working in the background after you close its window. Routes asks its server what is still going, and stops only the task that ran out. Where OpenCode goes on with your work, Routes starts it with a server of its own (`--standalone`).

**The first start after `routes connect` can take a few minutes in version 1,** with an empty screen. OpenCode is fetching its own plugin package, once.

## Take it out

`routes disconnect` removes the skill file and the plugin. Delete the `routes` entry from `~/.config/opencode/opencode.json` yourself: OpenCode's pages give no command for it.

If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [OpenCode on MCP](https://opencode.ai/docs/mcp-servers/).
