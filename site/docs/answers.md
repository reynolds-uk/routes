# How to read an answer

Every answer has the same frame, whichever way you ask. There are three depths. `my_ai` takes no more than the plans, and says what they are good for. `can_i_use` takes whatever was said and answers in a few plain sentences. `check_use` wants the whole job, and is the one to ask before something is really run. The rest of this page is about that one.

| Field | What it is |
|---|---|
| `answer` | Words you can pass on |
| `routes`, `plans` and so on | The facts, each with its source and the day it was read |
| `trust` | How far to rely on it: old, not known, second-hand, disputed, tried for real |
| `next` | What to do now, and whether the app or only the person can do it |
| `warning` | Only there when something needs reading again: its day has passed, or the company has changed the page |

## Allowed is not ready

| `status` | Means | Do |
|---|---|---|
| `ready` | The whole job was described, and everything it needs is established | Go |
| `requires_configuration` | Not ruled out, but something isn't known or isn't set | Settle `to_confirm`, then ask again |
| `uncertain` | The evidence is missing, old, second-hand or disputed | Read the company's page. Saying yes can't settle it |
| `incompatible` | Ruled out, with the reason and source | Look elsewhere |

## Settle what's missing

Each thing in `to_confirm` has a code, a question, and who can answer: `app` or `person`. Send the codes found true in `conditions_met` and the ones found false in `conditions_not_met`. Here the setting is confirmed, and only the connection is left:

```json
{
  "name": "check_use",
  "arguments": {
    "model": "glm-5.4",
    "application": "opencode",
    "unattended": false,
    "business": false,
    "no_extra_spend": true,
    "owned_tiers": ["OpenCode Go Plus"],
    "only_owned": true,
    "conditions_met": ["set:opencode-use-balance-off"]
  }
}
```

If the AI's program can show forms, `ask_person` puts the person's questions in one. Without that, the same questions come back in `next`.

## The whole job, every time

A job has five parts: `model`, `application`, `unattended`, `business` and `no_extra_spend`. **With any of them left out, nothing is ever `ready`,** and `left_out` names them. `may_spend_more` is always told.

A code sent as both true and false counts as neither, and `said_both_ways` lists it. The same goes for one that doesn't agree with the job, such as saying a person is there for a job that runs with nobody there.

## Not said, and not checked

**Not said** means the company's pages were read and don't answer. **Not checked** means nobody has looked yet. Neither is ever counted as a yes. An old "no" stays a no.
