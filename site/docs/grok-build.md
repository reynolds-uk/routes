# Grok Build

You need [Routes on your machine](/docs/quickstart/) and Grok Build. Until November 2026 it was called Cursor.

## Add it

```sh by-hand
routes connect
```

It shows what it will do and asks first. If the Grok Build window is on this machine, it adds Routes to `~/.cursor/mcp.json`, which the window and the terminal program both read. If only the terminal program is there, it uses that program's own command:

```sh by-hand
grok mcp add routes -- "$HOME/.local/bin/routes" mcp
```

It also writes a short skill file to `~/.agents/skills/routes`, which tells it when to ask without being told.

## See it answer

Start Grok Build again and ask something real. Don't name Routes:

```text
I pay for OpenCode Go Plus and I've hit my limit. What else can carry on with GLM 5.4 without spending more?
```

**The proof is a Routes tool in the activity,** and an answer with sources and days. An answer in general words didn't come from Routes.

**Tried by us:** adding it beside the Grok Build window on a Mac, on the 31st December. **Not yet:** Grok Build asking Routes something. The command for the terminal program comes from its own pages.

## Take it out

`routes disconnect`, or `grok mcp remove routes`.

If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [Grok Build on MCP](https://docs.grok.com/build/features/mcp-servers), and [what its plan allows](/plans/x-subscription/).
