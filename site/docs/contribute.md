# Report a mistake, or help

A wrong price or a missed rule does harm, so mending one matters more here than any new feature.

## Say that something is wrong

Press **Report a mistake** at the foot of the page. It opens a short form on GitHub with the page filled in. What helps most:

- The address of the company's own page.
- The words on it that settle the matter.
- The day you saw it, and your country if prices differ.

You needn't know how Routes works inside. **Never paste a key, or anything private.**

## Ask for a plan

[Ask for it here](https://github.com/reynolds-uk/routes/issues/new?template=plan.yml). A plan fits if it gives AI models for a fixed price, and its price and rules are on a page anybody can read. Prices by the token come from [models.dev](https://models.dev): put those right there, and they reach us within a week.

## Say what worked

What works on a real account is worth more than anything we can read. If you have run jobs with Routes, it has counted, on your machine only, which ways really answered:

```sh by-hand
routes proof --share
```

You see every letter first, and nothing goes until you press Submit on GitHub. No jobs run? [Tell us in your own words](https://github.com/reynolds-uk/routes/issues/new?template=tried.yml): which plan, which program, whether it answered, and what happened at the limit.

Only totals are shown here, as what people report and not as our own word: [all of them](/v2/reports.json).

## Change it yourself

Each plan is one file in `data/plans`. You need Node.js 22.18 or later, and nothing else.

```sh by-hand
git clone https://github.com/reynolds-uk/routes
cd routes
npm run data -- --ours
npm test
npm run site
```

`npm run data` joins the files and refuses what doesn't hold together. `--ours` says that you filled in or mended what is held, so it isn't told as news. Leave it off when a company really changed something. `npm run site` shows the pages on your own machine.

A change needs the address of the page it was read on, and that page must still say so when the change is looked at.
