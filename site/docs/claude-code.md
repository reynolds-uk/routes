# Claude Code

You need [a copy of Routes](/docs/quickstart/) and Claude Code, on macOS or Linux.

## Add it

```sh by-hand
claude mcp add --scope user routes -- node "$HOME/routes/src/cli.ts" mcp
```

`--scope user` makes it available in every project. Leave it out for this project only.

## See that it's there

```sh by-hand
claude mcp list
```

Look for `routes`. This only shows that it's set up.

## See it answer

Start Claude Code again and ask:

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

**Tried by us:** adding and taking out both work. We haven't yet seen it answer in Claude Code. If it asks whether you trust the folder, that is your choice.

## Take it out

```sh by-hand
claude mcp remove --scope user routes
```

Next: [make it a habit](/docs/keep-checking/). If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [Claude Code on MCP](https://code.claude.com/docs/en/mcp).
