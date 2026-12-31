# How fast it is

It has to be quick, because it is asked in the middle of other work, and it listens to every step of an AI that you connect.

<speed>

The first line is what Node.js itself takes to start, so the rest of a command is what is above that. Most of the My AI page is the facts, which are kept by your browser after the first time.

## Check it

Every sample is [kept in the open](https://github.com/reynolds-uk/routes/blob/main/data/speed.json), and the figures are worked out from them. In a copy of the source:

```sh by-hand
node tools/speed.ts --check
npx tsc -p . && node tools/speed.ts
```

The first works the figures out again from the samples. The second takes them afresh on your machine, where they will differ.

## Why it is quick

- A question goes to no server. The facts are on your machine, or in the page.
- No AI is asked anything, so there is nothing to wait for.
- It needs no other package, and loads only the parts of itself and of Node.js that the question needs.
- What it has checked once is sealed, and not checked again until it changes.
- A page loads the engine only when you use it, and carries no tracker and no outside font.
