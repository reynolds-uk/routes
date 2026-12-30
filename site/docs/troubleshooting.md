# Troubleshooting

First ask Routes something without your AI. That shows whether the trouble is in Routes or in the connection.

```sh
cd "$HOME/routes"
node --version
node src/cli.ts --version
node src/cli.ts find_models search=glm
```

## Node can't start it

Routes needs Node.js 22.18 or later. In an app with its own window, give the full path to Node, which `command -v node` prints.

## It seems to hang

`routes mcp` waits for an AI program to speak to it. If you started it yourself, press Ctrl+C.

## It's in the list, but the AI doesn't use it

Start the AI program again. Then ask for it by name: "Use Routes". To have it used without asking, add the words in [Keep checking](/docs/keep-checking/).

## A plan isn't recognised

The answer says so in `not_recognised`. Use the name as the company writes it, with its tier, such as "ChatGPT Plus". [The list of plans](/plans/) has every name held.

## Nothing is ready

That is often right. Look at `to_confirm` in each route: it says what is missing and who can settle it. If `left_out` is there, the job wasn't fully described. If all are `uncertain`, the pages don't say, or need reading again.
