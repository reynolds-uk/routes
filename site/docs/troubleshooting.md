# Troubleshooting

First ask Routes something without your AI. That shows whether the trouble is in Routes or in the connection.

```sh
node --version
routes --version
routes glm-5.4
```

## The command isn't found

It is at `~/.local/bin/routes`. Use that, or add `~/.local/bin` to your PATH.

## Node can't start it

Routes needs Node.js 22.18 or later. In an app with its own window, give the full path to Node, which `command -v node` prints.

## It seems to hang

`routes mcp` waits for an AI program to speak to it. If you started it yourself, press Ctrl+C.

## It's in the list, but the AI doesn't use it

Start the AI program again. Then ask for it by name: "Use Routes". To have it used without asking, run `routes connect` again: it writes the file that says when to ask. Or add the words in [Check before every job](/docs/keep-checking/).

## A plan isn't recognised

The answer says so in `not_recognised`. Use the name as the company writes it, with its tier, such as "ChatGPT Plus". [The list of plans](/plans/) has every name held.

## Nothing is ready

That is often right. Look at `to_confirm` in each route: it says what is missing and who can settle it. If `left_out` is there, the job wasn't fully described. If all are `uncertain`, the pages don't say, or need reading again.

## A job won't begin

Ask why, which runs nothing:

```sh by-hand
routes do "Tidy the tests" --models glm-5.4,claude-opus-5-6 --for me --dry
```

| It says | Do |
|---|---|
| No plan of yours is known | Sign in to Claude Code, Codex or OpenCode, or run `routes mine` |
| It can't begin until this is settled | Look where it says, then run it at a terminal and say yes. In a script, add the code it shows with `--met` |
| The company doesn't say | Read their page. To go on all the same, name the way with `--accept`. That is your decision |
| It isn't signed in | Sign in, in that program. Then add `--again` |
| Every way is shut for now | Wait until the time it gives, or allow another plan |

## A job stopped, and it isn't clear why

Under the line it says what the program itself said. Run that program by itself in the same folder, with the same model. Codex, for one, refuses to work in a folder without version control. A program that may not change files needs its own words for that, in `args`.

## The next AI didn't go on

`routes doctor` says what is ready on this machine. `routes work` says what happened, and why it stopped.

| It says | Do |
|---|---|
| Whether the first has stopped can't be seen | Close it yourself, then `routes resume`, and say yes when asked. `routes connect` once more lets it say which process it is |
| It keeps its work in the background | That is Codex or OpenCode, and it couldn't say whether it has stopped. Type `codex agents` to see what is still going, and press `x` to stop it. In OpenCode, press Esc in its window. Then `routes resume`, and say yes when asked |
| It is set to a model that it doesn't offer | Codex was left on an old model. In Codex, type `/model` and choose another |
| Another AI is open in this folder | Close that one, or say that it isn't changing files |
| Another job is at work in this folder | Wait for it. One at a time |
| The files couldn't be copied | Read why. Say yes only if you have a copy of your own |
| It left something running | Look at what it names. A server you want running is no trouble. Something that changes files is |

## I want my files back as they were

`routes work` gives each handover a number, and `routes work back` with that number puts the files back. [How your files are protected](/docs/protection/) says what that covers.

## I wasn't told that my AI ran out

1. `routes connect` again: it puts the listener in, and shows each change.
2. Start the AI program again. In Codex, type `/hooks` and trust what Routes added: there are three. `routes doctor` says how many it can see.
3. `routes tell test`. Nothing on a Mac? Look in System Settings, Notifications, for Script Editor.
4. `routes resume` shows what was noted, even if no notice came.

## My rules aren't followed

`routes rules` says why. They count only once you have agreed to them on this machine, and one line that isn't understood stops all of them.

## The site or the program seems old

`routes update` fetches the newest program, and `routes refresh` the newest facts. `routes --version` says what you have.

## It's wrong

Prices and rules change, and we make mistakes. Every page has **Report a mistake** at the foot. [Report a mistake, or help](/docs/contribute/) says what helps.

## Still stuck

Ask at [github.com/reynolds-uk/routes](https://github.com/reynolds-uk/routes/issues). Say what you typed and what came back. Never paste a key.
