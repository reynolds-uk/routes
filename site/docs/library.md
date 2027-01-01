# Node.js library

The same engine inside your own app. No network is needed to answer, no key, and no AI. It needs no other package.

```sh by-hand
npm install routes.sh
```

Then `import { open } from "routes.sh/open"`. Each part below that names a file in `dist` has an address of its own in the same way, such as `routes.sh/myai`, `routes.sh/now`, `routes.sh/credits` and `routes.sh/ledger`. The same files are in `~/.routes/app/dist` if you used the install script, and that is what the example below uses.

## Ask

```sh
cd "$HOME/.routes/app"
node --input-type=module <<'JS'
import { open } from './dist/open.js'
const live = await open()
for (const a of live.routes.evaluate({ model: 'glm-5.4', application: 'custom', unattended: true, business: true, noExtraSpend: true }))
  if (a.status !== 'incompatible') console.log(a.route, a.status, a.may_spend_more)
JS
```

The library uses `noExtraSpend`, `have` and `haveNot` where the tools use `no_extra_spend`, `conditions_met` and `conditions_not_met`.

## What it has

| Call | Gives |
|---|---|
| `routes.evaluate(need)` | Every route, judged against a need |
| `routes.one(route, need)` | One route |
| `routes.to(model)` | The ways to reach a model |
| `myAi(routes, tiers, seen)` | [My AI](/docs/my-ai/): what somebody has, what they can do with it, and what overlaps. It is in `dist/myai.js`, and `seen` is what your app knows of sign-ins and what is left |
| `whoCan(routes, mine, job)` | [Who can take work now](/docs/now/), on this machine. It is in `dist/now.js` |
| `routes.connection(route, trustedHosts)` | How to connect, and the hosts that need the owner's yes |
| `routes.since(day)` | What changed |
| `routes.standing(plan, route)` | How far to trust what is held |
| `alternatives(routes, ask)` | What else is like a tier |
| `live.carry(job, attempt)` | Does a job through your own calls, moving it on at a limit. See [Leave a job to Routes](/docs/carry-on/) |
| `routes.credits` | Who sells each model by use, and at what price. `offers(routes.credits, model)` in `dist/credits.js` lists them |
| `live.watch(options)` | News about your own jobs. See [Check before every job](/docs/keep-checking/) |
| `live.refresh()`, `live.rollback()` | The newest registry, or the one before |

## Where a key may go

`connection()` lists every host a key would be sent to. Pass the ones your app already trusts, and ask the owner about the rest. **A new registry can never send a key somewhere new without that yes,** as long as your app asks.
