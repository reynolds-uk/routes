# GitHub Copilot

You need [Routes on your machine](/docs/quickstart/) and GitHub Copilot.

## Add it

```sh by-hand
routes connect copilot
```

This is for Copilot in the terminal, the program called `copilot`. It shows what it will do and asks first. It adds Routes with Copilot's own command, writes a short skill file that tells it when to ask without being told, and puts one file in `~/.copilot/hooks`, so that Copilot can say when it has run out.

## When it runs out

Copilot tells Routes at once. You are asked which AI may go on, Copilot is closed, and the next one starts from a note in the same folder. Its conversation is kept: Routes gives you the line that opens it again. It works the other way round too.

If you use Copilot with a key of your own for another company's models, a limit there isn't taken for a limit of your Copilot plan.

## What is left

Copilot is asked how much of the month is left, by the call its makers publish, and says if a budget of yours lets it go on for money. `routes connect` also puts that in the line at Copilot's foot. If you have a line of your own there, yours stays.

**Ready:** adding Routes, handing work on when Copilot runs out, and taking work over. **Beta:** what is left.

## See it answer

Start GitHub Copilot again and ask something real. Don't name Routes:

```text
I pay for OpenCode Go Plus and I've hit my limit. What else can carry on with GLM 5.4 without spending more?
```

**The proof is a Routes tool in the activity,** and an answer with sources and days.

## Take it out

`routes disconnect`.

If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [GitHub on hooks](https://docs.github.com/en/copilot/reference/hooks-reference), and [what its plans allow](/plans/github-copilot/).
