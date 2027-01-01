# Quickstart

Say this to your AI, and it does the rest: **"Set up routes.sh for me, so that my work goes on when you run out."** It asks before it changes anything. Or do it yourself, below.

## 1. Install it

```sh by-hand
curl -fsSL https://routes.sh/install | sh
```

It opens by itself the first time, and offers to set itself up in two steps: what you pay for, and which of your AIs may ask. Skip either if you like. After that, type `routes`.

It needs Node.js 22.18 or later, on macOS or Linux. **On Windows, moving work between AIs doesn't work yet.** Asking does, without installing anything: `npx routes.sh mine add "Claude Max"`, then `npx routes.sh mine` and `npx routes.sh advice`. It uses no sudo, and puts everything in `~/.routes` with one command in `~/.local/bin`. [Read the script](/install) first if you like: it's short.

## 2. See what you have

```sh
routes mine
```

Tick what you pay for with the space bar. Plans that Claude Code, Codex or OpenCode say you're signed in to are marked, and the first time, Claude's size is ticked for you. Check it: Claude Code takes the size down when you sign in, so it can be old if you have changed plan since. Then you see [what each lets you do](/docs/my-ai/), what is left, and what you pay for twice. It stays in one file on your machine, and your AI needn't ask you.

## 3. Connect your AIs

To install and connect in one go, [tick your tools](/connect/) and copy the line it makes.

```sh by-hand
routes connect
```

It finds Claude Code, OpenCode, Codex, GitHub Copilot, Grok Build (which was Cursor), Hermes and Gemini CLI, lets you pick, shows every change, and makes none until you say so. All but Gemini CLI also tell Routes when they run out. In Codex, type `/hooks` once and trust it. `routes disconnect` takes it out again.

Start your AI again. From now on it can ask for itself: before a job, at a limit, and when a model is on its way out.

## 4. Rehearse it

```sh by-hand
routes doctor
routes rehearse
```

The first says what is ready here, and changes nothing. The second makes up a small half-done job, with a stand-in for the AI that ran out, and moves it to your real next AI. You see each step, and a check at the end says whether the job was finished. It uses a little of that AI's plan.

## 5. Say what should happen

```sh by-hand
routes tell test
routes rules new
```

The first shows how you are told. The second asks a few questions, and writes your rules down: tell me, ask me, or go on by itself, and with what. [When an AI runs out](/docs/when-it-runs-out/) has the rest.

## 6. Let a job carry itself on

```sh by-hand
routes demo
routes do "Say in one line what this folder is for" --models glm-5.4,claude-opus-5-6 --for me
```

The first shows it with made-up limits, and asks no AI. The second runs on a plan you already pay for, and asks once for what it can't know. [Leave a job to Routes](/docs/carry-on/) says what moves it, and what stops it.

## 7. Ask it something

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

## No AI, only a script?

`routes check` reads a list of jobs and fails if one can't run. See [the command line](/docs/cli/).
