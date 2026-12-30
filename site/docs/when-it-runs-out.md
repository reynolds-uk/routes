# When an AI runs out

You are in the middle of something, and the AI you are using hits its limit. **Routes hears it, tells you, and can carry the work on in another AI, from where it stopped.** Nothing goes on without your yes, unless you have written down that it may.

## Set it up

```sh by-hand
routes connect
```

It shows every change first. With your yes, Claude Code, Codex and OpenCode then tell Routes when they have run out. In Codex, type `/hooks` once and trust it: Codex asks that of any addition.

See how you are told:

```sh by-hand
routes tell test
```

To be told on your phone too, type `routes tell phone`. It makes a private address for the free ntfy app, or takes any https address of yours, such as a Slack or Discord webhook.

## What happens then

1. A question comes up on your screen: which AI ran out, in which folder, until when, and what could go on.
2. Press **Go on**, and the next AI opens in a terminal window, in the same folder.
3. It first reads a page called `.routes/handover.md`: what you asked for, the last thing the first AI said, its own note, and the state of the files.
4. If the first AI comes back later, it is told that another went on, so the work isn't done twice.

Nobody at the computer? It waits. Go on whenever you like, from the folder the work is in:

```sh by-hand
routes resume
```

`routes resume --dry` shows the page and starts nothing. Keys and passwords that were pasted into the talk are blanked out of it, as far as they can be recognised.

## So that nothing is lost

An AI that has run out can't write anything down. So at 80% used, Claude Code or Codex is asked to put where it has got to in `.routes/note.md`, and to keep that up to date. You are told too. The folder `.routes` keeps itself out of version control.

Claude Code says how much is used in the line at its foot, so `routes connect` reads it there. A line of your own stays as it is.

## Write your own rules

```sh by-hand
routes rules new
```

It asks a few questions and writes `ROUTES.md`. People and AIs can read it, and one small block in it is what Routes obeys:

```rules
when it runs out: ask me
go on with: codex, opencode with glm-5.4
for: me
warn me at: 80%
credits: openrouter up to $5 a month
```

| Setting | What you can write |
|---|---|
| `when it runs out` | `tell me`, `ask me` or `go on` |
| `go on with` | Programs, models, or both, in your order. Left out: any AI program you're signed in to |
| `for` | `me` or `work`. Plans allow some uses and not others |
| `may` | With nobody there: `read`, or `change files` |
| `warn me at` | A share such as `80%`, or `never` |
| `check` | A command that ends well only if the work is good, such as `npm test` |
| `credits` | [What may be spent](/docs/pay-by-use/) once your plans are out. Left out: nothing |
| `use although it isn't said` | Ways in to use where the company doesn't say. That is your decision |

`routes rules` says what the rules here mean, and what they could use right now. Rules for every project go in `~/.routes/ROUTES.md`, and a project's own win over those.

**The settings count only once you have agreed to them on your machine.** Agreeing takes a person at a terminal, and if anything changes the settings, you are asked again. So a project you fetched from somebody else can't spend your money, and an AI that edits the file isn't obeyed. **The honest limit:** an AI you have given the run of your whole computer can do anything you can, this included.

## Let it go on by itself

With `when it runs out: go on`, nobody is asked. It follows the same rules as [any job](/docs/carry-on/): only what you named, no way that is refused, your limit on spending, and your check at the end. What happened is in `.routes/answer.md`, and you are told. After three times in an hour in one folder, it asks you again.

## What it can't do

- **Move a conversation.** The next AI begins afresh, with the page and the files.
- **Hear every program.** Claude Code, Codex and OpenCode say when they run out. Gemini CLI, Grok Build and the chat apps don't tell Routes.
- **Stop Claude Code from starting again.** It may go on by itself once its limit resets. It is then told that another AI took over.

**Tried by us:** the real Claude Code, against a stand-in server that said the limit was reached: it told Routes, and it was given the message to write its note. Codex, OpenCode and the question on a Mac's screen have been tried with stand-ins only.

## What is kept

A record of which program, which folder and when, for a fortnight, in `~/.routes/handovers`. The page for the next AI is written in your project only when you go on. It goes to the AI you let carry on, and to nobody else. A notice names the AI, the folder and what happens next, and never the work.

To stop listening: `routes disconnect`. To stop only the notices: `routes tell off`.
