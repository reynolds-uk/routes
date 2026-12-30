# Codex

You need [a copy of Routes](/docs/quickstart/) and the Codex command line, on macOS or Linux.

## Add it

```sh by-hand
codex mcp add routes -- node "$HOME/routes/src/cli.ts" mcp
```

Or write it in `~/.codex/config.toml` yourself, with the full path:

```toml
[mcp_servers.routes]
command = "node"
args = ["/path/to/routes/src/cli.ts", "mcp"]
```

## See that it's there

```sh by-hand
codex mcp list
```

Look for `routes`. This only shows that it's set up.

## See it answer

Start Codex again and ask:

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

**Not tried by us yet.** The commands come from OpenAI's own page.

## Take it out

Delete the `mcp_servers.routes` part from `~/.codex/config.toml`, or put `enabled = false` in it.

Next: [make it a habit](/docs/keep-checking/). If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [OpenAI on MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli).
