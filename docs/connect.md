# Connect your AI

Not published yet, so this is from a copy on your own machine. In what follows, use the real path to your copy.
The command is always the same: `node /path/to/routes/src/cli.ts mcp`

| AI | How | Tried by us |
|---|---|---|
| Claude Code | `claude mcp add --scope user routes -- node /path/to/routes/src/cli.ts mcp` | Set-up accepted. Not yet seen answering |
| Codex | `codex mcp add routes -- node /path/to/routes/src/cli.ts mcp` | No |
| Cursor | The settings below, in `~/.cursor/mcp.json` | No |
| GitHub Copilot in VS Code | The settings below, in `.mcp.json` in the project | No |
| Gemini CLI | The settings below, in `~/.gemini/settings.json` | No |
| Windsurf | The settings below, in `~/.codeium/windsurf/mcp_config.json` | No |
| OpenCode | Its own form, further below, in `opencode.json` | No |

```json
{ "mcpServers": { "routes": { "command": "node", "args": ["/path/to/routes/src/cli.ts", "mcp"] } } }
```

```json
{ "$schema": "https://opencode.ai/config.json", "mcp": { "servers": { "routes": { "type": "local", "command": ["node", "/path/to/routes/src/cli.ts", "mcp"] } } } }
```

## Then ask

> Use Routes. I pay for Claude Ultra, ChatGPT Plus and OpenCode Go Plus. I like OpenCode Go Plus. What else is like it?

## The questions it answers

| Tool | What you get |
|---|---|
| `start_here` | Give it what you pay for. For each: what it allows, what happens at the limit, what to check |
| `check_use` | Allowed or not, by which route, and is it ready now |
| `find_alternatives` | What is the same, different, gained, lost and not known |
| `find_routes` | Every held way to reach a model |
| `find_models` | Names, and which plans carry each |
| `list_plans` | Tiers, prices and allowances |
| `compare_tiers` | Two tiers side by side, model by model |
| `get_connection` | Addresses, settings and steps. Never asks to see a key |
| `get_changes` | Since a day, and what is about to end |
| `get_evidence` | Sources, days and gaps |

Every answer has `answer` (words to pass on), `trust` (how far to rely on it) and `next` (what to do now, and whether the AI or the person must do it).
If the AI's program can show forms, `ask_person` puts the questions only you can answer in one. Without that, the same questions come back in `next`. Nothing ever waits for a form unless the AI asked for one.
