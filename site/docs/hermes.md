# Hermes

Connect Hermes to Routes, and its work can go on in another AI when it hits a limit. It can take work over from others too. You need [Routes on your machine](/docs/quickstart/) and Hermes.

## Add it

```sh by-hand
routes connect hermes
```

It shows what it will do and asks first. It adds Routes with Hermes' own command, writes a short skill file that tells it when to ask without being told, and adds a small plugin in `~/.hermes/plugins/routes`, so that Hermes can say when it has run out.

## When it runs out

At a limit, Hermes doesn't stop. It waits and tries again in the background, even with its window closed. So Routes hears the first refusal, and **you type `/stop` in Hermes** before another AI goes on. Routes sees by itself that it has stopped, and doesn't ask you again. Hermes takes work over from the others like any of them.

Routes never stops Hermes' background program, because your other chats and timed jobs run in it.

## What is left

Hermes is asked with its own command, `hermes usage --json`. It can say it where it draws on a ChatGPT or a Claude plan. For anything else Routes says "not known".

**Ready:** adding Routes, hearing when Hermes runs out, and taking work over. You stop it yourself. **Beta:** what is left.

## Ask it something

Once it's connected, Hermes can also look up what your plans allow. Start it again and ask something real. Don't name Routes:

```text
I pay for OpenCode Go Plus and I've hit my limit. What else can carry on with GLM 5.4 without spending more?
```

You should see a Routes tool being used, and an answer with sources and days. An answer in general words didn't come from Routes.

## Take it out

`routes disconnect`.

If it doesn't work: [Troubleshooting](/docs/troubleshooting/). See also [Hermes' own guide](https://hermes-agent.nousresearch.com/docs).
