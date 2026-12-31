# How each tool is tested

The website says **ready**, **beta** or **not yet**. This is what stands behind each word. It is written from `data/tools.json`, and a test fails if the two differ.

| Tool | Says it has run out | Says what is left | Goes on from a note | Stops cleanly |
|---|---|---|---|---|
| Claude Code | Real program, our server | Real program, real account | Real program, real account | Real program, our server |
| Codex | Real program, real account | Real program, real account | Stand-in | Stand-in |
| OpenCode | Stand-in | Not built | Stand-in | Its owner does it |

| Word here | What it means | On the website |
|---|---|---|
| Real program, real account | Seen, with the real program and a real account | Ready |
| Real program, our server | Seen with the real program. Its company's server was played by ours | Ready |
| Stand-in | Built, and tested with a stand-in for the program | Beta |
| Its owner does it | Only its owner can do this part, and Routes asks for it | You confirm |
| Not built | Routes has no way to hear this yet | Not yet |

## Tool by tool

**Claude Code.** Version 2.1.358 told Routes that it had run out, was closed, and in another run took a half-done job over from a note and finished it. Asked for its own usage report, it said what was left and whether usage credits were on, with no model asked. The answers it was given came from a server of ours, so no real plan was used for those. On a real plan it has said what was left, and it has done a small job that Codex had to leave, from the note alone. Last tried on 31st December 2026.

**Codex.** The real Codex 0.180.0 met the real limit of a real plan and told Routes, and its owner was asked on the screen of a Mac which AI should go on. Claude Code did. It has also said what was left. The rest is built from OpenAI's own pages and code. Codex works on in the background after its window is closed, so where it ran out, Routes asks you whether it has stopped, and never closes what its windows share. Last tried on 31st December 2026.

**OpenCode.** The real OpenCode took Routes in, on a Mac. The rest is built from OpenCode's own pages and code. One OpenCode server may serve several windows, so Routes asks you to stop it, and never closes it. Last tried on 31st December 2026.

## Whole handovers

One between two real accounts has been seen, on 31st December 2026. Codex met the limit of its plan before it could begin a one-line job, its owner said yes on the screen, and Claude Code did the job from the note. Still to be seen: the other way round, one with a lot half done, and OpenCode.

## Whole jobs, with `routes do` and `routes run`

Tested with stand-ins for the programs. No way into a plan has a recorded test with a real account yet: [say what worked](https://routes.sh/docs/contribute/).

## Asking Routes from another AI

Seen in Claude Code, on a Mac: it asked by itself, and answered in 13 seconds with its sources. `routes connect` has put Routes into the real Codex, OpenCode and Grok Build there, and it hasn't yet been seen asked from them. Gemini CLI, GitHub Copilot in VS Code and Windsurf come from their makers' pages, and haven't been tried. The official MCP client has been used with the 2026-07-28 and 2025-11-25 versions of the protocol.
