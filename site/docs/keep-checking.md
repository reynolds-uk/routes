# Check before every job

Connect once, and go on being told. Rules and prices change, limits run out and trials end. This page makes Routes part of the work: **before a job, at a limit, and when something changes.**

## See it happen

The same job at three moments: before it starts, when its plan runs out, and when a company changes its rules. The change in the third is made up, and says so.

<check model="glm-5.4" application="opencode" owned="opencode-go-plus" no-extra="yes" moments="yes">

## In an AI

`routes connect` writes a short file that tells your AI when to ask, so you needn't do more. For a program it doesn't know, put this in `AGENTS.md`, or the file yours reads, such as `CLAUDE.md` or `GEMINI.md`:

```text
## Which AI plan may be used for what

Before setting up or running anything on an AI plan, call Routes check_use
with the whole job: model, application, unattended, business, no_extra_spend.

- Status "ready": go on.
- "requires_configuration": settle the "app" steps in next yourself.
  Ask me only the "person" ones. Then check again.
- "uncertain" or "incompatible": don't use it. Tell me why, with the source.

When a plan reaches its limit, call check_use again with that plan in used_up.
Before building on a model, or when one is missing, call whats_ending.
Don't switch provider, sign in or spend without my yes.
```

## In a script, with no AI and no code

List the jobs in a `routes.json` and run `routes check` before them, or on a timer. It ends with an error if one can't run. See [the command line](/docs/cli/).

## In an app: before every job

Ask, and go only on `ready`. This runs as it is:

```sh
cd "$HOME/.routes/app"
node --input-type=module <<'JS'
import { open } from './dist/open.js'
const live = await open()
const job = {
  id: 'nightly review', route: 'vercel-token-pass/restricted-key',
  need: { model: 'glm-5.4', application: 'custom', unattended: true, business: true, noExtraSpend: true,
    have: ['plan:vercel-pro', 'own:vercel-token-pass', 'set:vercel-token-pass-only'] }
}
const a = live.routes.one(job.route, job.need)
if (a.status === 'ready') console.log('run', job.id)
else console.log('pause', job.id, a.status, a.to_confirm.map((c) => c.code))
JS
```

It pauses, because nobody has said the key is connected. When your app has sent one test that answered, it adds `connected:vercel-token-pass/restricted-key`, and the job is ready.

## In an app: at a limit

Say how much is left, from 0 to 1. A plan with nothing left is never ready, and the others are weighed as usual.

```sh
cd "$HOME/.routes/app"
node --input-type=module <<'JS'
import { open } from './dist/open.js'
const live = await open()
const left = live.routes.evaluate({
  model: 'glm-5.4', application: 'opencode', unattended: false, business: false, noExtraSpend: true, onlyMine: true,
  mine: [{ tier: 'opencode-go-plus', left: 0 }, { tier: 'ollama-pro' }]
})
for (const a of left) console.log(a.route, a.status)
JS
```

## In an app: when something changes

`watch` runs for as long as your app does. It tells you only about your own jobs, when the market changes or when a fact grows old.

```sh
cd "$HOME/.routes/app"
node --input-type=module <<'JS'
import { open } from './dist/open.js'
const live = await open()
const jobs = [{ id: 'by hand', route: 'opencode-go/opencode', need: { model: 'glm-5.4', application: 'opencode', unattended: false, business: false, noExtraSpend: true } }]
const watch = live.watch({
  flows: () => jobs,
  onNews: (n) => { for (const f of n.flows) console.log(n.cause, f.flow, f.before, '->', f.after) },
  onState: (s) => console.log('registry', s.state)
})
await watch.tick()   // it also looks by itself, once an hour
console.log('watching', jobs.length, 'job')
watch.stop()
JS
```

- **If your app can't take the news,** it is told again next time.
- **If Routes' address goes away,** you are told once, and answers go on from the copy. As facts grow old they turn `uncertain`.
- **After a restart,** ask what changed while you were off: `live.routes.since('2026-12-30')`.

## Who does what

Asked a question, Routes only looks things up: it never spends, signs in or moves work. Your app keeps the jobs, asks for consent and holds the keys.

**Moving work is a separate thing, and only happens when you start it.** `routes do`, `routes run`, or `live.carry` in your app, moves a job between the plans and models you listed, and nowhere else. See [Leave a job to Routes](/docs/carry-on/).
