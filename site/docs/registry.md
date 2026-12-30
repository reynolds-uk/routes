# Registry and updates

The software and the facts are separate. New prices, rules and models arrive as data, and nothing needs installing again.

## Where it comes from

Each fact was read on a company's own page, or says that it wasn't. It carries the address and the day. Model names, and who carries them, come from [models.dev](https://models.dev).

## How an app gets the newest

It looks when it is used, at most once a day, and keeps a copy on your machine. A file that is broken, older or the wrong shape is refused, and the copy kept. **Nothing is sent but the request itself:** no question, plan or key.

| Setting | Does |
|---|---|
| `ROUTES_ADDRESS` | Where it comes from. `off` for never |
| `ROUTES_REFRESH_HOURS` | How often at most. 24 unless you say |
| `ROUTES_HOME` | Where the copy is kept. `~/.routes` unless you say |

**Not published yet. Until it is, no copy asks for anything:** each uses the registry it came with.

## When a fact grows old

| | Counts as old after |
|---|---|
| Prices, allowances, models, spending | 14 days |
| Rules and how to connect | 30 days |
| Use of your data | 90 days |

An old yes becomes `uncertain`. An old no stays no.

## How a fact is changed

Every page is looked at by a program. **It can't change a fact or renew its date:** it says which page to read again. A change is then proposed with words that are on the page, and rules, prices, spending, sign-in, addresses and privacy need a second person's name. Each step is kept.
