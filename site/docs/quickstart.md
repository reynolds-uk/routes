# Quickstart

Make one check here, then give your AI the same ability.

## 1. Check a real job

Your own program, running for a business with nobody there, that must never spend extra. Answer the questions it asks and watch what happens.

<check model="glm-5.4" application="custom" unattended="yes" business="yes" no-extra="yes">

## 2. Get a copy

Routes isn't published yet, so for now you need access to the private repository, Git, and Node.js 22.18 or later. On macOS or Linux:

```sh by-hand
git clone https://github.com/reynolds-uk/routes "$HOME/routes"
```

Then ask it something. There is nothing to install.

```sh
cd "$HOME/routes"
node src/cli.ts find_routes model=glm-5.4
```

You should see JSON that begins with `answer`.

## 3. Connect your AI

- [Claude Code](/docs/claude-code/)
- [OpenCode](/docs/opencode/)
- [Codex](/docs/codex/)
- [Cursor, Copilot, Gemini CLI, Windsurf and others](/docs/mcp/)

## 4. Ask it a real question

```text
Use Routes. I pay for Claude Ultra, ChatGPT Plus and OpenCode Go Plus.
I like OpenCode Go Plus. What else is like it?
```

Look for a Routes tool in your AI's activity. If you only get general advice, it didn't ask Routes: see [Troubleshooting](/docs/troubleshooting/).

## 5. Make it a habit

A connected tool is only used when something calls for it. [Keep checking](/docs/keep-checking/) has the words to add for an AI, and the code for an app.
