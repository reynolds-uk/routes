# When an AI runs out

You are in the middle of something, and the AI you are using hits its limit. **Routes hears it, asks you, and carries the work on in another AI, from where it stopped.** Nothing goes on without your yes, unless you have written down that it may.

## Set it up

```sh by-hand
routes connect
```

It shows every change first. With your yes, Claude Code, Codex, OpenCode, GitHub Copilot, Grok Build and Hermes then tell Routes when they have run out. In Codex, type `/hooks` once and trust it: Codex asks that of any addition.

See what is ready here, and how you are told:

```sh by-hand
routes doctor
routes tell test
```

Then try the whole of it on a small made-up job, before it matters: `routes rehearse`.

To be told on your phone too, type `routes tell phone`. It makes a private address for the free ntfy app, or takes any https address of yours, such as a Slack or Discord webhook. [You can say yes from there too](#say-yes-from-your-phone).

## What happens then

1. A question comes up on your screen: which AI ran out, in which folder, until when, and what could go on. Where your rules don't say which, you pick.
2. Press **Go on**. The first AI is closed, and [your files are copied](/docs/protection/), before anything else happens. Codex and OpenCode 2 can work on in the background, so there Routes makes sure with the program itself, and leaves its window open. Its conversation is kept, and you are shown the command that opens it again.
3. The next AI opens in a terminal window, in the same folder. It first reads a page called `.routes/handover.md`: what you asked for, what was changed and why, what ran and what still fails, its own note, and the state of the files. It can [look up the rest](/docs/what-moves/) as it goes.
4. When you leave it, your own check runs, if your rules name one, and you are told what is different.
5. If the first AI comes back later, it is told that another went on, so the work isn't done twice.

You can press the same on [your live page](/docs/page/): `routes page`.

Nobody at the computer? It waits. Go on whenever you like, from the folder the work is in:

```sh by-hand
routes resume
```

`routes resume --with codex` names the one to use. `routes resume --dry` shows the page and starts nothing. Keys and passwords that were pasted into the talk are blanked out of it, as far as they can be recognised.

## Before it runs out

You needn't wait for the limit. When little of a week is left, or another AI suits the rest better, move the work yourself. Open a second terminal window in the same folder:

```sh by-hand
routes move --with codex
```

The same things happen, in the same order: you are asked, the first AI is closed, the files are copied, and the next one goes on from the same page. Leave out `--with codex` to choose from what is open to you. `routes move --dry` shows the page and changes nothing.

Say what comes next if the last thing you asked for is done, or if you want something else now. Type it where you are asked to go on, or put it in the same line:

```sh by-hand
routes move --with codex "Go on with step 2"
```

It stands first on the page for the next AI, and it isn't kept anywhere else. Without it, the next AI goes by what you had asked the first one. `routes resume` takes the same words.

- **It knows of** Claude Code, Codex, GitHub Copilot and Grok Build, from the first thing you ask them after `routes connect`. OpenCode and Hermes don't say that they are at work in a folder, so theirs can be moved only once they have run out.
- **Out of Codex:** press Esc in its window first, if it is still busy. It works in the background, so closing it isn't enough.

## Say yes from your phone

```sh by-hand
routes tell phone
routes tell phone yes
```

The second asks two things: whether a press on your phone may let the next AI go on, and whether it may change files then. After that, the message on your phone has a button for each AI that may go on, and one for "Not now". Press one, and the work goes on with nobody at the computer. You are told how it ended.

- **It keeps to the same rules as any job with nobody there:** what each company allows, the files copied first, your check at the end, and never anything that costs more. An AI whose company doesn't allow that has no button.
- **Off until you turn it on,** at a terminal. `routes tell phone no` stops it.
- **Nothing of ours is in between.** The press goes through ntfy, an open service, or your own copy of it, by words made up for that one question. They work once, for an hour.
- **The honest limit:** whoever can read your ntfy topic could press too. So keep its name to yourself.

## So that nothing is lost

An AI that has run out can't write anything down. So once a job is well under way, it is asked to keep a short note in `.routes/note.md`: what was decided and why, what didn't work, and what is left. At 80% used, Claude Code or Codex is asked for it again, and you are told too. The folder `.routes` keeps itself out of version control.

Claude Code says how much is used in the line at its foot, so `routes connect` reads it there. GitHub Copilot and Grok Build get such a line too, with what is left and how the pace is. A line of your own stays as it is.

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
| `go on with` | Programs, models, or both, in your order. Left out: any AI program you're signed in to, and [how it is chosen](/docs/how-it-works/) |
| `for` | `me` or `work`. Plans allow some uses and not others |
| `may` | With nobody there: `read`, or `change files` |
| `warn me at` | A share such as `80%`, or `never` |
| `keep a note` | `yes` or `no`. Left out: yes. Whether the AI at work is asked to [keep a short note](/docs/what-moves/) for whoever goes on |
| `check` | A command that ends well only if the work is good, such as `npm test` |
| `credits` | [What may be spent](/docs/pay-by-use/) once your plans are out. Left out: nothing |
| `use although it isn't said` | Ways in to use where the company doesn't say. That is your decision |

`routes rules` says what the rules here mean, and what they could use right now. Rules for every project go in `~/.routes/ROUTES.md`, and a project's own win over those.

**The settings count only once you have agreed to them on your machine.** Agreeing takes a person at a terminal, and if anything changes the settings, you are asked again. So a project you fetched from somebody else can't spend your money, and an AI that edits the file isn't obeyed. **The honest limit:** an AI you have given the run of your whole computer can do anything you can, this included.

## Let it go on by itself

With `when it runs out: go on`, nobody is asked. It follows the same rules as [any job](/docs/carry-on/): only what you named, no way that is refused, your limit on spending, and your check at the end. The first AI is closed and the files are copied, as before. If it can't be shown that the first has stopped, or that no other AI is at work there, nothing goes on, and you are told why. Where nothing settles which AI goes on, you are asked. What happened is in `.routes/answer.md`, and you are told. After three times in an hour in one folder, it asks you again.

## Not in your home folder

An AI opened in your home folder, and not in a project, has everything you own around it. If it runs out there, you are told and nobody is offered. Open your AI in the project's own folder, and the question comes. `routes resume` still goes on in the home folder if you ask it to, and says first that the files can't be copied.

## What it can't do

- **Move a conversation as it stands.** The next AI begins afresh, with the page, the files, and a way to [look things up](/docs/what-moves/) in what was said before.
- **Hear every program.** Claude Code, Codex, OpenCode, GitHub Copilot, Grok Build and Hermes say when they run out. [Twenty more](/docs/acp/) are heard when you begin them with `routes open`. In a window of their own, those and the chat apps don't tell Routes.
- **Close what is shared.** Codex and OpenCode keep one server in the background for all their windows, so only the task that ran out is ever stopped.

[Works with](/works-with/) says which of this is ready with each tool, and which is in beta.

## What is kept

Which program, which process, which folder and when, for a fortnight, in `~/.routes/handovers`. So that work can be moved before anything runs out, the last conversation that each AI had in a folder is noted too, for as long: the name the program itself gives it, and where the program keeps it. What was said isn't copied. The [record of each handover](/docs/protection/) is in `~/.routes/work`: the last two hundred. The page for the next AI is written in your project only when you go on. It goes to the AI you let carry on, and to nobody else. A notice names the AI, the folder and what happens next, and never the work.

To stop listening: `routes disconnect`. To stop only the notices: `routes tell off`.
