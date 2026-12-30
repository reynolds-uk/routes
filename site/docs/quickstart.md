# Quickstart

Connect Routes to your AI, and ask it a real question. To see an answer first, [try the map](/).

## 1. Get a copy

Routes isn't published yet, so for now you need access to the private repository, Git, and Node.js 22.18 or later. On macOS or Linux:

```sh by-hand
git clone https://github.com/reynolds-uk/routes "$HOME/routes"
```

There is nothing to install. While it's private, your copy doesn't ask for updates.

## 2. Choose your AI

- [Claude Code](/docs/claude-code/)
- [OpenCode](/docs/opencode/)
- [Codex](/docs/codex/)
- [Cursor, Copilot, Gemini CLI, Windsurf and others](/docs/mcp/)

Each page says how to add it, how to see that it works, and how to take it out.

## 3. Ask it a real question

```text
Use Routes. I pay for Claude Ultra, ChatGPT Plus and OpenCode Go Plus.
I like OpenCode Go Plus. What else is like it?
```

Look for a Routes tool in your AI's activity. If you only get general advice, it didn't ask Routes: see [Troubleshooting](/docs/troubleshooting/).

## 4. Make it check by itself

A connected tool is only used when something calls for it. [Keep checking](/docs/keep-checking/) has the words to give your AI, and the code for an app.

## No AI to hand?

Ask from the terminal.

```sh
cd "$HOME/routes"
node src/cli.ts find_routes model=glm-5.4
```
