# Quickstart

Three steps: install it, connect your AI tools, and try it. Or say this to your AI, and it does them for you: **"Set up routes.sh for me, so that my work goes on when you run out."** It asks before it changes anything.

## 1. Install it

```sh by-hand
curl -fsSL https://routes.sh/install | sh
```

You need a Mac or Linux, with Node.js 22.18 or later. There is no account to make, and it doesn't use sudo. It opens by itself the first time and offers to set itself up. Skip that if you like.

Everything goes in `~/.routes`, with one command in `~/.local/bin`. [Read the script](/install) first if you want to: it's short.

## 2. Connect your AI tools

```sh by-hand
routes connect
```

It finds Claude Code, OpenCode, Codex, GitHub Copilot, Grok Build (which was Cursor), Hermes and Gemini CLI, and lets you pick. You see every change before it is made. All but Gemini CLI can then tell Routes when they run out.

Then start your AI again. In Codex, also type `/hooks` once and trust what Routes added.

## 3. Try it on a made-up job

```sh by-hand
routes rehearse
```

It makes up a small half-done job, and moves it to your real next AI. You see each step, and whether the job was finished. It uses a little of that AI's plan.

**That's it.** From now on, when one of them runs out, Routes asks whether another may carry on. Something not right? `routes doctor` says what is ready here, and changes nothing.

The rest of this page is for when you want more.

## See what you have

```sh
routes mine
```

Tick what you pay for with the space bar. Plans that Claude Code, Codex or OpenCode say you're signed in to are marked, and the first time, Claude's size is ticked for you. Check it: Claude Code takes the size down when you sign in, so it can be old if you have changed plan since. Then you see [what each lets you do](/docs/my-ai/), what is left, and what you pay for twice. It stays in one file on your machine, and your AI needn't ask you.

## Say what should happen

```sh by-hand
routes tell test
routes rules new
```

The first shows how you are told. The second asks a few questions, and writes your rules down: tell me, ask me, or go on by itself, and with what. [When an AI runs out](/docs/when-it-runs-out/) has the rest.

## Let a job carry itself on

```sh by-hand
routes demo
routes do "Say in one line what this folder is for" --models glm-5.4,claude-opus-5-6 --for me
```

The first shows it with made-up limits, and asks no AI. The second runs on a plan you already pay for, and asks once for what it can't know. [Leave a job to Routes](/docs/carry-on/) says what moves it, and what stops it.

## Ask about a model

```sh
routes glm-5.4
```

It asks up to four short questions about the job, because plans allow some uses and not others. Move with the arrow keys and press Enter. The lines below the question move with you:

<screen keys="down down">

Then every way to the model is a line, and where the line stops is the answer. Go up and down to see why. Press Enter on one to settle what's left, and its line runs right across:

<screen keys="enter enter enter enter enter space space esc">

You can also say it all at once, and it only prints: `routes glm-5.4 in opencode with me there for myself never spending extra`.

It also knows plans, and families of models: `routes "OpenCode Go"`, `routes claude`.

Only want one answer, with nothing installed? `curl -fsSL https://routes.sh/try | sh -s -- glm-5.4 overnight`, or with npm, `npx routes.sh glm-5.4 overnight`

## Use it in a script

`routes check` reads a list of jobs and fails if one can't run. See [the command line](/docs/cli/).

## On Windows

Moving work between AIs doesn't work on Windows yet. Asking does, without installing anything: `npx routes.sh mine add "Claude Max"`, then `npx routes.sh mine` and `npx routes.sh advice`.

## Take it out again

`routes disconnect` takes Routes out of your AI tools. [The command line](/docs/cli/#take-it-all-away) has the line that removes the rest.
