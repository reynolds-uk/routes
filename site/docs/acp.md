# More coding agents

Twenty more coding agents can take work over, through one open way in. Four are ready, and the rest are in beta. It is the [Agent Client Protocol](https://agentclientprotocol.com) (ACP), which lets one program drive another. You need [Routes on your machine](/docs/quickstart.md), and the agent installed and signed in, as it is now. There is nothing to connect.

## Start work in one

```sh by-hand
routes open goose "Fix the failing tests"
```

Routes draws a plain window for it. You see what it says and does. Each thing that it asks leave for is put to you, in full, with yes or no. Type more when it has finished, or press Enter on its own to end.

**Begin it this way, and Routes knows when it runs out.** You are asked which of your AIs should go on.

## Go on in one

```sh by-hand
routes resume --with goose
```

Or name it in [your rules](/docs/when-it-runs-out.md), like any other: `go on with: goose, codex`. It is given the page that says where the work got to, by the same steps: the first one is stopped, the files are copied, and your own check runs at the end.

## When one goes quiet

When a plan has run out, some agents wait for hours and don't say so. So when one has said nothing for three minutes, and nothing that it started is running, Routes asks you: go on waiting, or hand its work on?

## Which ones

| | Agents |
|---|---|
| **Ready** | Goose, Kilo Code, Kimi Code, Qwen Code |
| **Beta** | Auggie, Autohand Code, Cline, CodeBuddy, Devin, Dirac, Factory Droid, Gemini CLI, IBM Bob, Junie, Kimchi, Kiro CLI, Mistral Vibe, Muse Code, Qoder CLI, Stakpak |

Ready means that it works with the real tool. Beta means that the real tool answers Routes, and a whole job is still to be seen in it. `routes plugs` says which are on your machine.

## What it doesn't do

- **It never signs in for you,** and never sees a key. If an agent isn't signed in, you are told to open it by itself first.
- **It never says yes for you.** With nobody there, whatever an agent asks leave for is refused. So these are used only while you are there, and never by themselves.
- **It doesn't know who pays.** The agent uses the plan and the model that you have set in it. Name a model in your rules, and Routes asks the agent for that one, or stops.
- **It installs nothing,** and starts only what you have.
- **In a window of its own,** one of these can't tell Routes that it has run out. `routes resume --with` still moves work into it.

The list comes from the [open registry of agents](https://github.com/agentclientprotocol/registry). One that you know is missing? [Tell us](https://github.com/reynolds-uk/routes/issues/new/choose), or [describe it yourself](/docs/plug.md).
