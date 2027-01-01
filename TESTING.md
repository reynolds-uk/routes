# How each tool is tested

The website says **ready**, **beta** or **not yet**. This is what stands behind each word. It is written from `data/tools.json`, and a test fails if the two differ.

| Tool | Says it has run out | Says what is left | Goes on from a note | Stops cleanly |
|---|---|---|---|---|
| Claude Code | Real program, our server | Real program, real account | Real program, real account | Real program, real account |
| Codex | Real program, real account | Real program, real account | Real program, real account | Real program, our server |
| OpenCode | Real program, our server | Real program, our server | Real program, our server | Real program, our server |
| GitHub Copilot | Real program, our server | Stand-in | Real program, our server | Real program, our server |
| Grok Build | Real program, our server | Stand-in | Real program, our server | Real program, our server |
| Hermes | Real program, our server | Stand-in | Real program, our server | Its owner does it |

| Word here | What it means | On the website |
|---|---|---|
| Real program, real account | Seen, with the real program and a real account | Ready |
| Real program, our server | Seen with the real program. Its company's server was played by ours | Ready |
| Stand-in | Built, and tested with a stand-in for the program | Beta |
| Its owner does it | Only its owner can do this part, and Routes asks for it | You confirm |
| Not built | Routes has no way to see this yet | Not yet |

## Tool by tool

**Claude Code.** Version 2.1.358 told Routes that it had run out, was closed, and in another run took a half-done job over from a note and finished it. Asked for its own usage report, it said what was left and whether usage credits were on, with no model asked. The answers it was given came from a server of ours, so no real plan was used for those. On a real plan it has said what was left, and it has done a small job that Codex had to leave, from the note alone. On a Mac, in the middle of a job on a real plan, it was closed by Routes with its conversation kept, and Codex finished the job. Last tried on 1st January 2027.

**Codex.** The real Codex 0.180.0 met the real limit of a real plan and told Routes, and its owner was asked on the screen of a Mac which AI should go on. Claude Code did. It has also said what was left of that plan. On the same Mac and plan it took over a half-done job from a note, finished it, and passed the check. That was a rehearsal: the AI that ran out was a stand-in. Since then it has taken a half-done job over from the real Claude Code there, both on real plans, and finished it. Being asked by Routes through its own server whether it had stopped was seen with the real program on Linux, its company's server played by ours. Last tried on 1st January 2027.

**OpenCode.** The real OpenCode 1.19.6 and 2.7.0 told Routes that they had run out, were stopped, and took half-done jobs over from a note, on Linux, with the seller's server played by ours. Version 1 waits at a limit instead of ending, and is heard all the same. Version 2 said what was left of OpenCode Go, from a Console played by ours. No real plan at its real limit has been seen. Last tried on 31st December 2026.

**GitHub Copilot.** The real Copilot 1.0.129 told Routes that it had run out with half a job done, was closed, and Claude Code finished it from the note. It has also finished a job that Claude Code had to leave. Its company's server was played by ours, on Linux. What is left is asked by the call its makers publish: the real program answered it, and said rightly that nobody was signed in. An answer with an amount in it has only been read from a stand-in. No real plan at its real limit has been seen. Last tried on 31st December 2026.

**Grok Build.** The real Grok Build 1.0.122 told Routes that it had run out with half a job done, was closed, and Claude Code finished it from the note. It has also finished a job that Claude Code had to leave. Its company's server was played by ours, on Linux. What is left is asked with grok usage --json. The real program said that it couldn't show it on that install, so an amount has only been read from a stand-in, in the form its guide gives. No real plan at its real limit has been seen. Last tried on 31st December 2026.

**Hermes.** The real Hermes 1.1.2 told Routes at the first refusal, with half a job done. Its owner typed /stop, Routes saw by itself that it had stopped, and Claude Code finished the job from the note. It has also finished a job that Claude Code had to leave. What is left is asked with hermes usage --json: the real program said that no account was set up, and an amount has only been read from a stand-in, in the form its code gives. The seller's server was played by ours, on Linux. Last tried on 31st December 2026.

## Whole handovers

**Between two real accounts, on a Mac:**

- **31st December 2026.** Codex met the limit of its plan before it could begin a one-line job, its owner said yes on the screen, and Claude Code did the job from the note.
- **1st January 2027.** Nothing had run out. Claude Code had done the first of four steps, and its owner typed `routes move`. Claude Code was closed and Codex read the note and checked that step. It stopped there, because the job had said to stop after the first step. Told to go on, it did the other three, and the five tests it wrote passed. It also kept to what had been settled before it came: a number once used isn't used again.

Still to be seen between real accounts: a real limit reached with a job half done, and OpenCode.

**Between the real programs, each with a job half done:** `tools/real.ts` installs Claude Code, Codex, OpenCode 1, OpenCode 2, GitHub Copilot, Grok Build and Hermes as anybody would, starts them in a terminal, lets the first run out half way, and has the second finish. Then it checks the work. The first four pass work in every direction, and each of the others both ways with Claude Code and on to the next. Their companies are played by a small server of ours, so there is no account, no model and no cost. It runs on GitHub, on Linux, when the code changes and once a day, with the newest version of each. If one stops working, an issue is opened: [the runs](https://github.com/reynolds-uk/routes/actions/workflows/real.yml). What it can't show is a real plan at its real limit, a Mac, or how good a real model's work is.

## Agents driven by the open protocol

**A half-done job passed both ways with Claude Code, with the real program:** Goose, Kilo Code, Kimi Code, Qwen Code. The same made-up companies, once a day. Qwen Code has also taken over from Goose. Refused, Goose, Kilo Code and Qwen Code went on trying without a word, so what was seen there is that Routes noticed the silence and asked: after 15 seconds here, and after three minutes for a person. Kimi Code said that it was refused, and Routes asked at once.

**The real program answers Routes, and says rightly that nobody is signed in or begins a conversation:** Auggie, Autohand Code, Cline, CodeBuddy, Devin, Dirac, Factory Droid, Gemini CLI, IBM Bob, Junie, Kimchi, Kiro CLI, Mistral Vibe, Muse Code, Qoder CLI, Stakpak. Tried once, on 31st December 2026, on Linux. No job has been done in any of these.

Everything else about them, such as leave being asked, silence, a changed model and words that would alter a terminal, is tested against a small agent of our own: `test/acp.test.ts`.

## Whole jobs, with `routes do` and `routes run`

Tested with stand-ins for the programs. No way into a plan has a recorded test with a real account yet: [say what worked](https://routes.sh/docs/contribute/).

## Asking Routes from another AI

Seen in Claude Code, on a Mac: it asked by itself, and answered in 13 seconds with its sources. `routes connect` has put Routes into the real Codex, OpenCode and Grok Build there, and it hasn't yet been seen asked from them. Gemini CLI, GitHub Copilot in VS Code and Windsurf come from their makers' pages, and haven't been tried. The official MCP client has been used with the 2026-07-28 and 2025-11-25 versions of the protocol.
