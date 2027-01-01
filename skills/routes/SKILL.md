---
name: routes
description: Use before choosing, recommending or starting work on an AI model, plan or subscription; when a usage limit, quota, rate-limit or credit error appears; when a model is retired, missing or renamed; and before running anything on an AI plan with nobody watching or for a business. Also for what somebody can do with the AI they pay for, or whether they pay for a model twice. Gives current rules, limits, end dates and other ways to carry on.
---

# Routes

Routes is a free, open source tool. When one AI runs out, it passes the job to the next one you have, with a note of what is done and what is left. It runs on this machine, and answers from company pages, each with the day it was read. What you remember of AI plans, prices and models is likely out of date.

**Somebody asks which of their plans can do something?** Call `can_i_use` at once with only what they said, and pass on its answer. Ask them nothing first: no form, no list of plans. It sees which plans this machine is signed in to, works through whatever they left out, and says if it matters.

**What can they do with what they pay for, with no model named?** `my_ai`: what they have, what each plan allows, what is left where it is known, and what they pay for twice. An API account is a second bill, in `by_use`: never offer it in place of a plan they already pay for. Allowed, signed in, left and ready are four things: never say one for another.

Ask it without being told to:

- **When you run out yourself,** Routes hears it and asks the person whether another AI may go on. Never start `routes resume` or `routes move` for them: each closes the AI that was at work, which may be you. `routes doctor` says what is ready here.
- **Before a job** that will use a plan or a model: `check_use` with the whole job. Only `ready` means go.
- **Before you hand work to another agent, or start one:** `who_can_work` says which AI on this machine can take it now. `unknown` is never a yes.
- **At a limit:** `check_use` again with `used_up`. `whats_left` says when each plan opens again. Say what else could carry on, first what they already pay for (`instead`). No plan can? `pay_by_use` says what the model costs without one. Don't switch, spend or buy without a yes.
- **Work that should go on by itself,** through limits, busy times and models that go: offer `routes do "the task" --models a,b --for me`, and start it only with a yes, because it uses their plans. See https://routes.sh/docs/carry-on.md
- **When you take over from another AI:** read `.routes/handover.md`, then ask `recall` before you guess why something was done or try what may have failed already.
- **When you are asked to keep a note:** write what was decided, what didn't work and what is left in `.routes/note.md`, briefly, and go on with the work. If `ROUTES.md` is in the project, it is the owner's own rules for what happens then: read it, and never change its settings.
- **When a model fails, or before building on one:** `whats_ending`.

Do the steps marked `app` yourself. Put only those marked `person` to the person. Pass on the source and the day.

No Routes tools here? The same questions work from a terminal: `routes glm-5.4 overnight`, or `routes help`.

No `routes` command either? Ask once with nothing installed: `curl -fsSL https://routes.sh/try | sh -s -- glm-5.4 overnight`, or `npx routes.sh glm-5.4 overnight`. Or read https://routes.sh and a model's name, such as https://routes.sh/glm-5.4. To keep it, the person can agree to what https://routes.sh says.
