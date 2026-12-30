# Troubleshooting

First ask Routes something without your AI. That shows whether the trouble is in Routes or in the connection.

```sh
node --version
routes --version
routes glm-5.4
```

## The command isn't found

It is at `~/.local/bin/routes`. Use that, or add `~/.local/bin` to your PATH.

## Node can't start it

Routes needs Node.js 22.18 or later. In an app with its own window, give the full path to Node, which `command -v node` prints.

## It seems to hang

`routes mcp` waits for an AI program to speak to it. If you started it yourself, press Ctrl+C.

## It's in the list, but the AI doesn't use it

Start the AI program again. Then ask for it by name: "Use Routes". To have it used without asking, run `routes connect` again: it writes the file that says when to ask. Or add the words in [Keep checking](/docs/keep-checking/).

## A plan isn't recognised

The answer says so in `not_recognised`. Use the name as the company writes it, with its tier, such as "ChatGPT Plus". [The list of plans](/plans/) has every name held.

## Nothing is ready

That is often right. Look at `to_confirm` in each route: it says what is missing and who can settle it. If `left_out` is there, the job wasn't fully described. If all are `uncertain`, the pages don't say, or need reading again.

## It's wrong

Prices and rules change, and we make mistakes. Every page has **Report a mistake** at the foot. [Put something right](/docs/contribute/) says what helps.

## Still stuck

Ask at [github.com/reynolds-uk/routes](https://github.com/reynolds-uk/routes/issues). Say what you typed and what came back. Never paste a key.
