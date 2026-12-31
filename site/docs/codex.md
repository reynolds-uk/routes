# Codex

You need [Routes on your machine](/docs/quickstart/) and Codex.

## Add it

```sh by-hand
routes connect codex
```

It shows what it will do and asks first. It does three things: adds Routes with Codex's own command, writes a short skill file that tells it when to ask without being told, and lets Codex [tell Routes when it has run out](/docs/when-it-runs-out/). To do only the first yourself:

```sh by-hand
codex mcp add routes -- "$HOME/.local/bin/routes" mcp
```

## See it answer

Start Codex again and ask something real. Don't name Routes:

```text
I pay for OpenCode Go Plus and I've hit my limit. What else can carry on with GLM 5.4 without spending more?
```

**The proof is a Routes tool in the activity,** and an answer with sources and days. An answer in general words didn't come from Routes. `codex mcp list` only shows that it's set up.

## Three different things

| | How you know |
|---|---|
| It's set up | It's in the list |
| It answers | You saw a Routes tool used |
| A plan works | You connected the plan yourself, and it answered a test. Routes can't tell you this |

**Ready:** adding Routes, seeing what is left of your plan, handing work on when Codex runs out, and taking work over. **Beta:** Codex asking Routes by itself.

## When it runs out

Type `/hooks` in Codex once, and trust what Routes added: Codex asks that of any addition. It then tells Routes when it has run out, and the work can go on elsewhere. `routes doctor` says how much of that trust was seen. It also says if Codex is set to a model that it doesn't offer on your account: then it can't answer at all, whatever is left of the plan. Type `/model` in Codex and choose another. See [When an AI runs out](/docs/when-it-runs-out/).

**Codex keeps working after you close its window,** in a server in the background that all its windows share. So when Codex runs out, Routes asks that server whether anything is still at work in this folder. If it can't say, you are asked. Leave the old window alone until the other AI has finished. Where Codex goes on with your work, Routes starts it with a server of its own (`codex --no-daemon`), which ends with its window. To see and stop what is still going: `codex agents`.

## Take it out

`routes disconnect`, or delete the `mcp_servers.routes` part from `~/.codex/config.toml`.

If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [OpenAI on MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli).
