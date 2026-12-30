# Command line

Plain words for a person, JSON for software, and the same facts in both. Everything is answered on your machine.

## Open it

```sh
routes
```

Type part of a model or a plan to find it, or move through the list with the arrow keys. Enter opens, Esc goes back, and the keys for each screen are along its foot. What you looked at last stays in your terminal when you leave, with the words that ask for it again.

Only a person at a terminal gets screens. In a script, a pipe or a build, and with `--plain` or `--json`, it only prints. Set `ROUTES_STILL=1` for no movement, or `NO_COLOR=1` for no colour.

## Ask about a model

```sh
routes glm-5.4
routes glm-5.4 in opencode with me there for myself never spending extra
routes glm-5.4 in my own program overnight for work --json
```

Say as much of the job as you know. At a terminal it asks for the rest, with choices to pick from. **With a part left out, nothing is ever ready.**

## Look up a plan or a family of models

```sh
routes "OpenCode Go"
routes claude
routes plans
routes models gemini
```

A plan comes on one screen, with what it costs, what it allows, what happens at the limit, and where that was read:

<terminal run="routes opencode go">

## Your own plans

```sh
routes mine
routes mine add "OpenCode Go Plus"
routes mine remove "OpenCode Go Plus"
```

The first gives a list to tick. The others are for scripts. They are kept in `~/.routes/mine.json`, on your machine only. Your AI gets them too, so it needn't ask.

## What else is like it, and what is ending

```sh
routes like "OpenCode Go Plus"
routes ending
routes ending claude-opus-4-5
```

## Look after your jobs

Put the jobs that must keep running in a `routes.json`:

```json
{
  "jobs": [
    {
      "id": "nightly",
      "route": "vercel-token-pass/restricted-key",
      "model": "glm-5.4",
      "application": "custom",
      "unattended": true,
      "business": true,
      "no_extra_spend": true,
      "conditions_met": ["plan:vercel-pro", "set:vercel-token-pass-only", "connected:vercel-token-pass/restricted-key"]
    }
  ]
}
```

- `routes check` says which can run now. It ends with an error if any can't, so a script, a timer or a build stops in time. Add `--json` for software.
- `routes watch` stays running, and prints one line of JSON when a job is touched: a rule changed, a trial ended, or a fact grew old.

A job here must be on a plan you gave to `routes mine`.

## How it knows your plans

When you ask what your plans can do, Routes asks the AI programs on this machine which plan they are signed in to, with their own status commands: `claude auth status`, `codex login status` and `opencode auth list`. It takes the name of the plan and nothing else. It reads no key and no email address, saves nothing, and sends nothing. `ROUTES_LOOK=off` stops it.

A program doesn't always say the size of a plan, and being signed in isn't proof that a plan is paid up. So this is used to answer you, and never to call a job ready. `routes mine` is where you say it for certain.

## Every question, as JSON

Any question by its own name gives JSON. Write lists with commas, and `true` or `false` for each switch.

```sh
routes find_alternatives to="OpenCode Go Plus" most_usd_a_month=40
routes check_use model=glm-5.4 application=opencode unattended=false business=false no_extra_spend=true owned_tiers=opencode-go-plus only_owned=true \
  | node -e 'const a = JSON.parse(require("fs").readFileSync(0)); console.log(a.routes.some((r) => r.status === "ready") ? "go" : "stop: " + a.answer)'
```

A question ends with an error only when it was wrong, or nothing by that name is held. **"No route is ready" is an answer, not an error.** `routes check` is the one that fails.

## Keep it fresh

It looks for newer facts by itself, at most once a day. `routes refresh` looks now, and `routes rollback` goes back one. Only the facts are fetched that way.

For a newer program, run `routes update`. It fetches the same [install script](/install), checks the download against its fingerprint, and keeps your plans.

## Take it all away

```sh by-hand
routes disconnect
rm -rf ~/.routes ~/.local/bin/routes
```
