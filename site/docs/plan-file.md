# A file for AI companies

**If you run an AI plan, you can say what it allows in one small file on your own site, and software can stop guessing.** Agents already choose plans, run on them and hit their limits. Today they must read a pricing page, a help page and the terms, and often none of them says.

This is a draft, open to anyone, under Apache 2.0. It is ours to propose and not a standard. No company has taken it up yet.

## Where it goes

`https://your-site.com/.well-known/ai-plans.json`

## What it says

```json
{
  "ai_plans": "0.1",
  "company": "Example AI",
  "updated": "2026-12-30",
  "plans": [
    {
      "id": "example-pro",
      "name": "Example Pro",
      "page": "https://example.com/pricing",
      "tiers": [{ "name": "Pro", "price": { "amount": 20, "currency": "USD", "per": "month" } }],
      "rules": {
        "own_software": { "is": "limited", "text": "Coding agents that name themselves." },
        "unattended": { "is": "yes" },
        "business": { "is": "yes" },
        "sharing": { "is": "no" }
      },
      "at_limit": { "is": "stops" },
      "windows": [{ "name": "5 hours", "hours": 5 }, { "name": "week" }],
      "usage": "https://api.example.com/v1/usage",
      "models": "https://api.example.com/v1/models",
      "ends": [{ "model": "example-3", "on": "2027-03-31" }]
    }
  ]
}
```

Four questions matter most, because they are what software can't find out:

- May a person's **own software** use the plan?
- May it run with **nobody there**?
- May it be used for **a business**?
- At the limit, does it **stop or spend**?

`is` can be `yes`, `no` or `limited`, and `limited` must say how. If you haven't decided, leave the file out.

The whole form is in [the schema](/schema/ai-plans.json).

## Check yours

```sh by-hand
routes read your-site.com
```

It fetches the file from your site and says what is wrong with it, or what it means in plain words. It refuses a link to any other site, so that a file can never send somebody's key elsewhere.

## Begin from what we hold

There is a file in this form for each plan here, such as [OpenCode Go's](/plans/opencode-go.ai-plans.json). It's marked as written by Routes, because only the company speaks for the company. Put right what is wrong, fill in what we couldn't find, take our name out and put it on your site. Where your pages say nothing, our copy says `not_said`. Only you can put an answer there.

## What we do with it

Routes looks for the file once a day on the site of every company it holds. A new or changed one is put before a reader. It never changes a fact by itself, and it never pays to be listed.

## What else there is

[ai.txt](https://datatracker.ietf.org/doc/draft-car-ai-txt-wellknown/) says how a site's content may be used by AI. [terms.txt](https://www.ietf.org/ietf-ftp/internet-drafts/draft-chowdhury-terms-txt-00.html) says which pages machines may fetch, and at what price. [API Commons](https://apievangelist.com/blog/2026/05/04/publishing-plans-rate-limits-and-finops-for-3837-api-providers/) describes plans and rate limits for APIs in general. We found none that says what a person's own AI subscription may be used for.
