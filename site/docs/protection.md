# How your files are protected

Moving work is the easy part. The danger is in what can be lost on the way: two AIs changing the same file, or half a day's work overwritten. So Routes checks these things each time, before another AI starts.

## One AI at a time

**The first must have stopped.** Routes notes which process said that it ran out, by its number and the moment it began, because numbers are used again. That process is closed the ordinary way, and watched until it is gone. It is never forced. If something it started is still running, you are told its name and asked.

**Codex and OpenCode 2 can work on in the background** after their window is closed, in one server that all their windows share. So:

- **Where one of them goes on with your work,** Routes starts it with a server of its own (`codex --no-daemon`, `opencode --standalone`). When you leave it, it has stopped.
- **Where one of them ran out,** Routes never closes the shared server, because that would stop your other work too. It asks that server, on your machine, which tasks are at work in this folder. In OpenCode, the task that ran out is told to stop if it is still going, and no other is touched. If something is still at work, or the server can't say, you are asked. With nobody there, nothing goes on.

**Nothing else may be at work there.** Routes looks for other AI programs in the same folder, one above it, or one below it. If there is one, you are asked.

**The folder is held** by whoever goes on. A second job in the same folder waits, `routes do` and `routes run` included. If the holder dies, the folder is free again.

When any of this can't be shown and nobody is there to ask, nothing goes on. **The honest limit:** this holds for programs on one machine. A second computer working in the same shared folder isn't seen.

## The files are copied first

In a project that uses git, the copy is kept inside git itself, under a name of its own. Your branches, your commits and what you have staged stay exactly as they were, and nothing is pushed. It holds what isn't committed yet, and new files too. Elsewhere, the files are copied to `~/.routes/copies`.

To put them back:

```sh by-hand
routes work
routes work back <its number>
```

What is there at that moment is copied too, so the same command again undoes it. Commits made since then stay, and so do files that git ignores.

**Left out of the copy, and named to you:** files that usually hold keys, such as `.env`, any file over 50 MB, and a project inside your project. Outside git, a folder with more than 20,000 files or 500 MB isn't copied: you are told, and asked. Copies go after 30 days.

## The record

```sh by-hand
routes work
```

It lists each handover here, and each job from `routes do` and `routes run`: which program and model did it, how long it took, whether it passed your check, and whether you had to step in. Below them are the counts for each program, by your own check. They are counts and not a verdict, because different work is a different test. For a handover, with its number, it gives every step and its time: when the first ran out, when you were asked, when it was closed, when the files were copied, when the next one started, the first thing it did, and whether your check passed. **What wasn't seen isn't filled in.** `--json` gives all of it to software.

The record holds the names of programs and the folder, times, counts, the names of files that went missing, and your check command. It holds no question, no answer and no line of your work. Which model is kept where the program was told one. It stays in `~/.routes/work` and `~/.routes/did.jsonl`, and nothing sends it.

**Looking back** reads the first program's own record of the talk, where that program keeps it. Routes makes no copy of it. An AI only gets it in the same folder, and only for work that you let it carry on. Keys are blanked, as far as they can be recognised.

## Share a picture of a handover

```sh by-hand
routes work share
```

It makes a picture of your last handover and opens it in your browser: which AI ran out, which carried on, how long it took, and whether your check passed. With a number, it takes that one. Save the picture or copy the words, and post them if you like. **Routes sends nothing,** and the picture holds no name of your project or your files, and none of the work.

## Rehearse it

```sh by-hand
routes rehearse
routes doctor
```

The first moves a small made-up job from a stand-in to the real next AI on your machine, by the same steps as a true handover, and says what it saw. It uses a little of that AI's plan. The second only looks: what is ready here, and what isn't.
