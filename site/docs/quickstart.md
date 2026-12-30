# Quickstart

Say this to your AI, and it does the rest: **"Set up routes.sh for me, then tell me which of my plans can run GLM 5.4 overnight."** It answers first, and asks before it changes anything. Or do it yourself, below.

Only want one answer? This needs nothing installed, and leaves nothing behind:

```sh by-hand
curl -fsSL https://routes.sh/try | sh -s -- glm-5.4 overnight
```

## 1. Install it

```sh by-hand
curl -fsSL https://routes.sh/install | sh
```

It opens by itself the first time, and offers to set itself up in two steps: what you pay for, and which of your AIs may ask. Skip either if you like. After that, type `routes`.

It needs Node.js 22.18 or later, on macOS or Linux. It uses no sudo, and puts everything in `~/.routes` with one command in `~/.local/bin`. [Read the script](/install) first if you like: it's short.

## 2. Ask it something

```sh
routes glm-5.4
```

It asks up to four short questions about the job, because plans allow some uses and not others. Move with the arrow keys and press Enter. The lines below the question move with you:

<screen keys="down down">

Then every way to the model is a line, and where the line stops is the answer. Go up and down to see why. Press Enter on one to settle what's left, and its line runs right across:

<screen keys="enter enter enter enter enter space space esc">

You can also say it all at once, and it only prints: `routes glm-5.4 in opencode with me there for myself never spending extra`.

It also knows plans, and families of models: `routes "OpenCode Go"`, `routes claude`.

## 3. Say what you pay for

```sh
routes mine
```

Tick them with the space bar. Plans that Claude Code, Codex or OpenCode say you're signed in to are marked, and Claude's size is ticked for you. It stays in one file on your machine. Your own plans then come first, and your AI needn't ask you.

## 4. Give it to your AI

```sh by-hand
routes connect
```

It finds Claude Code, OpenCode, Codex, Gemini CLI and Grok Build (which was Cursor), lets you pick, shows every change, and makes none until you say so. The first three also tell Routes when they run out. `routes disconnect` takes it out again.

Start your AI again. From now on it can ask for itself: before a job, at a limit, and when a model is on its way out.

## 5. Let work go on when a plan runs out

```sh by-hand
routes demo
```

That shows it with made-up limits, and asks no AI. Then try a small job of your own:

```sh by-hand
routes do "Say in one line what this folder is for" --models glm-5.4,claude-opus-5-6 --for me
```

It runs on a plan you already pay for, and asks once for what it can't know. [Carry a job on](/docs/carry-on/) says what moves it, and what stops it.

## 6. Choose what happens when an AI runs out

```sh by-hand
routes tell test
routes rules new
```

The first shows how you are told. The second asks a few questions, and writes your rules down: tell me, ask me, or go on by itself, and with what. [When an AI runs out](/docs/when-it-runs-out/) has the rest.

## No AI, only a script?

`routes check` reads a list of jobs and fails if one can't run. See [the command line](/docs/cli/).
