# Any other AI program

Routes speaks the Model Context Protocol (MCP), over the program's own input and output. Any AI program that can start a local MCP server can use it.

## The quick way

[Connect](/connect/) has a line for the tools you use, and links that add Routes to VS Code, Kiro, Goose and LM Studio with a click.

`routes connect` adds it to Claude Code, OpenCode, Codex, GitHub Copilot, Grok Build, Hermes and Gemini CLI when it finds them. For any other, use the settings below. All but Gemini CLI are also set to [tell Routes when they run out](/docs/when-it-runs-out/).

## The settings

Most take this. Use the full path.

```json
{
  "mcpServers": {
    "routes": { "command": "/Users/you/.local/bin/routes", "args": ["mcp"] }
  }
}
```

| Program | Where it goes |
|---|---|
| GitHub Copilot in VS Code | `.mcp.json` in the project |
| Gemini CLI | `~/.gemini/settings.json` |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` |

These places come from each program's own documents, which can change. A program with its own window may need the full path to Node, which `command -v node` prints: then the command is that, and `~/.routes/app/dist/cli.js` comes before `mcp`.

## See it answer

Start the program again and look for `can_i_use` and `check_use` among its tools. Then ask:

```text
Which of my plans can run GLM 5.4 overnight?
```

## What it works with

The 2026-07-28 and 2025-11-25 versions of the protocol: all the tools, and the form that asks a person. It is ready in Claude Code, and in beta in the others. There is no hosted address: Routes runs on your machine, so your questions stay there. [How each part is tested](https://github.com/reynolds-uk/routes/blob/main/TESTING.md).

Next: [make it a habit](/docs/keep-checking/).
