# Quickstart

One line puts Routes on your machine. A second gives it to your AI. After that you needn't think about it.

## 1. Install it

```sh by-hand
curl -fsSL https://routes.sh/install | sh
```

It needs Node.js 22.18 or later, on macOS or Linux. It uses no sudo, and puts everything in `~/.routes` with one command in `~/.local/bin`. [Read the script](/install) first if you like: it's short.

## 2. Ask it something

```sh
routes glm-5.4
```

Every way to reach the model is a line. Where the line stops is the answer. It first asks up to four short questions about your job, as plans allow some uses and not others. Type a number, or press Enter to skip. Or say it all at once:

<terminal run="routes glm-5.4 in opencode with me there for myself never spending extra" mine="opencode-go-plus">

It also knows plans, and families of models: `routes "OpenCode Go"`, `routes claude`.

## 3. Say what you pay for

```sh
routes mine add "OpenCode Go Plus, Claude Ultra"
```

This stays in one file on your machine. Your own plans then come first, and your AI needn't ask you.

## 4. Give it to your AI

```sh by-hand
routes connect
```

It finds Claude Code, OpenCode, Codex, Gemini CLI and Grok Build (which was Cursor), shows what it will change, and asks before it does. `routes disconnect` takes it out again.

Start your AI again. From now on it can ask for itself: before a job, at a limit, and when a model is on its way out.

## No AI, only a script?

`routes check` reads a list of jobs and fails if one can't run. See [the command line](/docs/cli/).
