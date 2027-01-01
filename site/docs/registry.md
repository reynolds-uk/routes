# Where the facts come from

Routes has to know what each AI plan costs and allows. This page says where that comes from, how it is kept up to date, and how far to trust it. All of it is one file, called the registry. It is separate from the software, so new prices and rules arrive without installing anything again.

## Who says so

- **What a plan allows** is read on the company's own page, and kept with the address and the day.
- **Not said** means that the company's pages don't answer. **Not checked** means that nobody has looked yet. Neither counts as a yes.
- **Second-hand** means that it came from somebody else's list. A rule known only that way never counts as a yes.

Model names, and who carries them, come from [models.dev](https://models.dev). So do the [prices by use](/docs/pay-by-use/), in a file of their own: [/v2/credits.json](/v2/credits.json).

**Routes isn't the authority on prices.** What a plan costs a month comes, for most plans here, from open projects that keep such prices: [coding-plans](https://github.com/aetw-labs/coding-plans), [ai-subscription-catalog](https://github.com/asecond001/ai-subscription-catalog), [AllAIPrice](https://github.com/allaiprice/open-data) and [WhichAIPlan](https://github.com/whichaiplan/whichaiplan-data). Each is marked second-hand, with the project and the day. The rest, which none of them has, are read by us. The company's own page has the last word.

## How an app gets the newest

It looks when it is used, at most once a day, and keeps a copy on your machine. A file that hasn't changed isn't downloaded again. A file that is broken, older or the wrong shape is refused, and the copy kept. **Nothing is sent but the request itself:** no question, plan or key.

| Setting | Does |
|---|---|
| `ROUTES_ADDRESS` | Where it comes from. `off` for never |
| `ROUTES_REFRESH_HOURS` | How often at most. 24 unless you say |
| `ROUTES_HOME` | Where the copy is kept. `~/.routes` unless you say |
| `ROUTES_LOOK` | `off`: don't ask the AI programs here which plans they are signed in to |

The registry itself is at [/v2/registry.json](/v2/registry.json), for any software to read. The host keeps an ordinary record of requests, as every web server does. We add no cookies and no counting of our own.

## When a fact grows old

| | Counts as old after |
|---|---|
| Prices, allowances, models, spending | 14 days |
| Rules and how to connect | 30 days |
| Use of your data | 90 days |

An old yes becomes `uncertain`. An old no stays no.

If no line about money, terms or access has changed on a page since we read it, its facts stay good for longer, but never past 90 days. If such lines differ two days running, everything resting on that page turns `uncertain`, until it is read again or has been as it was for a week.

## What a program does alone, once a day

| It | Then |
|---|---|
| Looks at every page a fact came from | Says "the same" or "in doubt". It never changes a rule or an address |
| Reads the tables of end dates that Anthropic, OpenAI and Google publish | Puts the dates in, with their source. A page that has lost most of its rows isn't believed |
| Fetches the prices by use from [models.dev](https://models.dev) | Puts them out once a week, marked second-hand, with the day |
| Takes the monthly prices from those open projects, once a week | Puts them in, marked second-hand. Where they differ, it takes the price that more of them give. If that settles nothing, or a price has more than doubled or halved, the old one stays and it waits for a reader |
| Looks in [models.dev](https://models.dev) for models that came or went | Puts them in |
| Looks in three of those lists for plans that aren't here | Brings them in, with "not checked" for every rule. See below |

What it does alone can make an answer more careful, add a company's own date, or bring in a price that is marked second-hand. **Anything else takes somebody reading the page:** a change comes with the address and words that are on the page now, and every change is kept in the open history.

**A new plan comes in by itself** when models.dev holds it as a plan, or when two lists name the same company's site. From then on you can tick it, look it up and, where models.dev says so, see which models it has. What it allows is "not checked" until somebody has read the company's own page, so it is never a yes before that.

**The honest limit:** a program can see that a page has changed, and can't be trusted to say what the change means. That takes a reader, and there aren't many. If nobody reads, answers turn uncertain. They don't go on as if all were well.

The work it does each day is public: [see it run](https://github.com/reynolds-uk/routes/actions). What waits for a reader is [listed there too](https://github.com/reynolds-uk/routes/issues?q=label%3Ato-read).

## Use the facts yourself

The whole registry is one file, at [/v2/registry.json](/v2/registry.json), and any page may load it. Our own facts are under [CC BY 4.0](https://github.com/reynolds-uk/routes/blob/main/LICENSE-DATA.md): use them for anything, also for money, and give credit. This is enough: **"Facts from Routes (routes.sh), CC BY 4.0"**. If you changed them, say so.

Some came from other open projects, and [keep their own terms](https://github.com/reynolds-uk/routes/blob/main/THIRD-PARTY.md).
