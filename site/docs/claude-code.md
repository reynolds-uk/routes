# Claude Code

Connect Claude Code to Routes, and its work can go on in another AI when it hits a limit. It can take work over from others too. You need [Routes on your machine](/docs/quickstart/) and Claude Code.

## Add it

```sh by-hand
routes connect claude
```

It shows what it will do and asks first. It does three things: adds Routes with Claude Code's own command, writes a short skill file that tells it when to ask without being told, and lets Claude Code [tell Routes when it has run out](/docs/when-it-runs-out/). To do only the first yourself:

```sh by-hand
claude mcp add --scope user routes -- "$HOME/.local/bin/routes" mcp
```

## When it runs out

Routes hears it, asks you, and can carry the work on in Codex, OpenCode or on credit: [When an AI runs out](/docs/when-it-runs-out/). The line at the foot of Claude Code shows what is left, unless you have a line of your own: that stays. `routes left` and `routes now` ask Claude Code itself, which also says whether usage credits are on.

## Ask it something

Once it's connected, Claude Code can also look up what your plans allow. Start it again and ask something real. Don't name Routes:

```text
I pay for OpenCode Go Plus and I've hit my limit. What else can carry on with GLM 5.4 without spending more?
```

You should see a Routes tool being used, and an answer with sources and days. An answer in general words didn't come from Routes, and `claude mcp list` only shows that it's set up.

## What is ready

**Ready:** Claude Code asks Routes by itself, hands work on, and takes work over. If it asks whether you trust the folder, that is your choice.

## Take it out

`routes disconnect` takes out all three. `claude mcp remove --scope user routes` takes out only the first.

If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [Claude Code on MCP](https://code.claude.com/docs/en/mcp).
