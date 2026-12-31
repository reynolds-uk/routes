# What the next AI is given

A new AI knows nothing of the talk before it. It can read your files, but files don't say **why** something was done, what was tried and didn't work, or what you said on the way. So Routes hands that over too, in three parts.

## 1. A page to begin with

The next AI first reads `.routes/handover.md`. Routes writes it from the record that the first AI's own program keeps. No AI writes it, so it costs nothing, and it is there even when the first one stopped in the middle of a word.

| On the page | Where it comes from |
|---|---|
| What you asked, and each thing you said after that | Your own words. A short answer, such as "yes", comes with the question it answered |
| What it changed, and what it said just before | Each file it wrote to |
| What it ran, and whether that worked | Commands and tests. Merely looking about is left out |
| What was still failing | The end of the error itself |
| Its own list, with what is done and what is left | If it kept one |
| What it had asked you, and got no answer to | Its last words |
| Its note | `.routes/note.md`, see below |
| The state of the files, and the last commits | Git |

See it for the folder you are in, with nothing started:

```sh by-hand
routes resume --dry
```

## 2. A note, kept while it works

Some things only the AI at work can write down: what was decided and why, and what is left. Once a job is well under way, Claude Code, Codex and the others that `routes connect` reaches are asked to put that in `.routes/note.md`, in under 40 lines, and to bring it up to date now and then. A small question never brings one.

Don't want it? Put `keep a note: no` in [your rules](/docs/when-it-runs-out/).

## 3. A way to look back

A page can't hold a whole day. So the next AI can look things up in what the first one said, ran and decided, in the moment it needs them:

```sh by-hand
routes recall "why the cookie"
```

You can type that too. An AI that is [connected](/connect/) has the same as a tool, called [`recall`](/docs/recall/).

- **Nothing is copied.** It reads the record where the first program keeps it, on your machine.
- **Only in the same folder,** and an AI only gets it for work that you let it carry on.
- **Keys and passwords are blanked,** as far as they can be recognised.
- It finds by words, with no AI and no network.

## Does it help?

<carried>

## What still doesn't move

- **What was only thought.** What an AI worked out and neither said nor did is gone.
- **What the program has deleted.** Some clear old conversations after a while. The page stays.
- **How well the next AI reads.** A page makes a good hand-over. It doesn't make a weaker AI stronger.
