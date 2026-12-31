# Other AI programs

Routes speaks the Model Context Protocol (MCP), over the program's own input and output. Any AI program that can start a local MCP server can use it.

## The quick way

`routes connect` adds it to Claude Code, OpenCode, Codex, Gemini CLI and Grok Build when it finds them. For any other, use the settings below. Claude Code, OpenCode and Codex are also set to [tell Routes when they run out](/docs/when-it-runs-out/).

## The settings

Most take this. Use the full path.

```json
{
  "mcpServers": {
    "routes": { "command": "/Users/you/.local/bin/routes", "args": ["mcp"] }
  }
}
```

| Program | Where it goes | Tried by us |
|---|---|---|
| GitHub Copilot in VS Code | `.mcp.json` in the project | No |
| Gemini CLI | `~/.gemini/settings.json` | No |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` | No |

These places come from each program's own documents, which can change. A program with its own window may need the full path to Node, which `command -v node` prints: then the command is that, and `~/.routes/app/dist/cli.js` comes before `mcp`.

## See it answer

Start the program again and look for `can_i_use` and `check_use` among its tools. Then ask:

```text
Which of my plans can run GLM 5.4 overnight?
```

## What we have tried

The official MCP client, with the 2026-07-28 and 2025-11-25 versions of the protocol: all the tools, and the form that asks a person. There is no hosted address: Routes runs on your machine, so your questions stay there.

It has been seen answering in Claude Code, on a Mac. It has been added to the real Codex, OpenCode and Grok Build there too, and we haven't yet seen it asked from them. Gemini CLI comes from its maker's pages, and hasn't been tried.

Next: [make it a habit](/docs/keep-checking/).
