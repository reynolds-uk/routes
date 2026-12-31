# Plug in a tool

Any AI tool can take part in a handover: one from a company, an open one, or a harness you built for yourself. **It does four things, and none of them needs our code inside it.** Claude Code, Codex, OpenCode, GitHub Copilot, Grok Build and Hermes are described in the same form, and pass the same tests. Does your agent speak the Agent Client Protocol? [Then it may work already](/docs/acp.md).

| It must | How |
|---|---|
| **Start from a note** | A command that takes one line of words. That line tells it to read `.routes/handover.md` |
| **Stop cleanly** | It ends when it is asked to in the ordinary way (`SIGTERM`), or it says that only its owner can stop it |
| **Say what is left** | A command that prints JSON, or a message to Routes. Leave it out, and it isn't known |
| **Say when it has run out** | One message to Routes. Leave it out, and its owner starts the handover with `routes resume` |

Only the first two are needed.

## Describe it

One small file. This is a whole one:

```json
{
  "routes_plug": "0.1",
  "id": "my-tool",
  "name": "My Tool",
  "command": "mytool",
  "start": { "open": ["mytool", ["--model", "{model}"], "{task}"] },
  "stop": "close",
  "come_back": ["mytool", "--resume", "{session}"],
  "left": ["mytool", "usage", "--json"],
  "tells": ["ran_out", "left"],
  "not_passed_on": ["MYTOOL_API_KEY"]
}
```

- Each word of a command stays one word. Nothing goes through a shell, so quotes and signs in the task are safe.
- A part in brackets of its own is left out when its `{model}` or `{session}` isn't known.
- `left` prints `{ "left": 0.4, "window": "5 hours", "resets": "2026-12-31T04:00:00Z" }`. It must not use up any of the plan.
- `not_passed_on` names settings that would move the work off a plan and onto a bill. They are taken away before it starts.
- To see ours in the same form: `routes plug show codex`. The [full schema](/schema/plug.json) checks every field.

## Try it, and add it

```sh by-hand
routes plug test mytool.json
routes plug add mytool.json
routes rehearse --with mytool
```

The first asks no AI anything. The second shows every command that Routes would run, and asks. The third moves a small made-up job to it for real, and says what it saw.

**Only a person at a terminal can add one,** because it lets a program be started. A project you fetched can't bring its own, and an AI can't add one for itself.

Then name it in your rules like any other: `go on with: my-tool, codex`. For now a tool you added is started only with you there, never by itself, because Routes doesn't know that company's rules.

## Tell Routes what happened

Send one line of JSON to `routes plug tell`, whenever it happens:

```sh by-hand
echo '{"event":"ran_out","folder":"'"$PWD"'","pid":'$$',"until":"2026-12-31T04:00:00Z"}' | routes plug tell my-tool
```

| Event | What goes with it |
|---|---|
| `ran_out` | `folder`. If known: `pid`, `until`, and `session` for the way back |
| `left` | `left` from 0 to 1. If known: `window` and `resets`. Kept for the plan in `draws_on` |
| `working` | `folder`. Sent at the first thing it does, so that the record can say it began |

Send no words of the work. Routes keeps only the fields above, and reads nothing else. With `pid`, it can show that the tool has stopped. Without it, the person is asked.

## From inside your own software

If your program makes the calls itself, it needn't be a plug. Let the [library](/docs/library/) carry the job: `live.carry(job, attempt)` moves it between the ways you allow, and learns from your own check.

## What this is not yet

It is a draft, 0.1, and it may change. No company has agreed to it, and no tool but those that come with Routes has been tried. If you make one, [tell us what was missing](https://github.com/reynolds-uk/routes/issues/new/choose).
