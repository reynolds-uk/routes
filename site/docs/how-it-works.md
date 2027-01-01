# How it works

<what> It does three things for you:

<does>

The last two are [My AI](/docs/my-ai/). The rest of this page is the first. An AI hits its limit, and the next one you allow carries its job on. You say yes each time, or you write down beforehand that it may.

Routes is a neutral layer between the AIs you already use. It isn't an AI, and it belongs to none of the companies that make them.

## One handover, step by step

1. **It hears.** One of [the tools that can](/works-with/) tells Routes that it has run out, in which folder, and until when.
2. **It looks.** What else do you pay for? What is left there? What do your rules say, and what does that company allow?
3. **It asks.** "Claude Code has run out. Go on with Codex?" You say yes on the screen, on [your live page](/docs/page/) or [on your phone](/docs/when-it-runs-out/#say-yes-from-your-phone). With `when it runs out: go on` in your rules, it doesn't ask.
4. **It closes the first.** The program that ran out is closed the ordinary way, and Routes looks until it is gone. Codex and OpenCode can [work on in the background](/docs/protection/), so they are asked themselves whether anything is still going here. Wherever a stop can't be shown, you are asked. With nobody there, nothing goes on.
5. **It copies the files.** So that whatever comes next can be undone.
6. **The next one starts,** in the same folder, with [a page](/docs/what-moves/) that says what was asked, what was done and why, what failed and what is left. It can look up the rest of what was said.
7. **Your own check runs,** such as `npm test`, if your rules name one.
8. **It writes the record:** each step, when it happened, and how it ended.

Try all of it on a small made-up job, before it matters:

```sh by-hand
routes rehearse
```

## The five things behind it

| It | That means |
|---|---|
| **Watches** | Knows when an AI is running out, and what else you have |
| **Carries on** | Moves unfinished work to the next one |
| **Protects** | Copies the files first, and lets one AI at a time change them |
| **Obeys** | Keeps to your written rules, then to what each company allows. If it isn't sure, it stops |
| **Proves** | Runs your own check, keeps the record, and learns which AI does your work best |

## Who goes on next

Nobody can pay to be placed higher, and no tool is ours. This is the whole of the order:

1. **Your rules first,** then what each company allows.
2. **Then your own results.** Once each tool has been checked three times by your own check, the one that passed more often goes first.
3. **Until then, you pick.** The names are shown in order of the alphabet, and that is all the order means.
4. **Every choice says why.**
5. **Every tool passes the same tests,** those that come with Routes included: `routes plug test codex`.

## Where it runs

It runs wherever the work runs, because it has to see the files and the programs:

- **Your laptop.**
- **A machine of your own that is always on,** such as a Mac mini or a small server. Nobody needs to be there if your rules say `go on`.
- **A cloud workspace** with Node.js 22.18 or later, macOS or Linux, that the AI program itself runs in.

There is no service of ours in between. We can't see your work, your questions or your sign-ins, and there is no account to make.

## Two ways in

**Ask Routes.** Any program can ask what is left, what is allowed and what could go on: [in a terminal](/docs/cli/), [over MCP](/docs/mcp/), or [from your own code](/docs/library/).

**Plug into Routes.** Any AI tool, or a harness you built yourself, can take part in a handover by doing [four small things](/docs/plug/).

## What it can't do

- **Move the conversation itself.** The next AI begins afresh, with the page, the files and a way to [look back](/docs/what-moves/).
- **Work with the chat apps.** The ordinary Claude and ChatGPT apps don't tell anybody when they run out, and there are no files to go on from.
- **Get round a limit.** It moves work between things you already pay for, each signed in by you. It holds no sign-in, and never makes a second account look like a first.

Which parts are ready with each tool, and which are in beta, is in [Works with](/works-with/).
