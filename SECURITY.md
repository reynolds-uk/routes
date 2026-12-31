# Security

Routes answers on your own machine. It never asks for a key or a password. By itself it fetches two files, at most once a day: the registry and the prices by use, both from `routes.sh`. It sends nothing with that but the request.

Anything else is started by you: `routes update` and `routes read` fetch what they say, `routes do`, `run`, `resume` and `rehearse` give work to the AI programs you use, and `routes tell phone` sends a short notice, without the work, to the address you chose.

**Tell us in private,** not in an open issue: [report a vulnerability](https://github.com/reynolds-uk/routes/security/advisories/new).

What matters most here:

- A way for the registry to send a key to an address its owner hasn't agreed to.
- A way for a registry, or a company's page, to run code or to change what an AI is told to do.
- A way round the install file's fingerprint.
- Anything that leaves the machine in any other way.
- A way for a project, or an AI, to have a command run or money spent without its owner's yes.
- A way to have two AIs change the same folder, or to have Routes close a program that isn't the one that ran out.

Only the newest version is looked after. `routes update` fetches it.
