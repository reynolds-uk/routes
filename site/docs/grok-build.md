# Grok Build

Connect Grok Build to Routes, and its work can go on in another AI when it hits a limit. It can take work over from others too. You need [Routes on your machine](/docs/quickstart/) and Grok Build. Until November 2026 it was called Cursor.

## Add it

```sh by-hand
routes connect
```

It shows what it will do and asks first. If the Grok Build window is on this machine, it adds Routes to `~/.cursor/mcp.json`, which the window and the terminal program both read. If only the terminal program is there, it uses that program's own command:

```sh by-hand
grok mcp add routes -- "$HOME/.local/bin/routes" mcp
```

It also writes a short skill file to `~/.agents/skills/routes`, which tells it when to ask without being told.

## When it runs out

This is for Grok Build in the terminal, the program called `grok`. `routes connect grok` puts one file in `~/.grok/hooks`, so that it can say when it has run out. You are asked which AI may go on, Grok Build is closed, and the next one starts from a note in the same folder. Its conversation is kept. It works the other way round too.

Now and then Grok Build tries again for up to two minutes before it says so.

## What is left

Grok Build is asked with its own command, `grok usage --json`. Some installs answer that they can't show it yet: then Routes says "not known", and `/usage` inside Grok Build shows it to you. `routes connect` also puts what is left in the line at its foot, which Grok Build has off until something is put there. If you have a line of your own, yours stays.

## Ask it something

Once it's connected, Grok Build can also look up what your plans allow. Start it again and ask something real. Don't name Routes:

```text
I pay for OpenCode Go Plus and I've hit my limit. What else can carry on with GLM 5.4 without spending more?
```

You should see a Routes tool being used, and an answer with sources and days. An answer in general words didn't come from Routes.

## What is ready

**Ready:** adding Routes, handing work on when Grok Build runs out, and taking work over. **Beta:** Grok Build asking Routes by itself, and what is left.

## Take it out

`routes disconnect`, or `grok mcp remove routes`.

If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [Grok Build on MCP](https://docs.grok.com/build/features/mcp-servers), and [what its plan allows](/plans/x-subscription/).
