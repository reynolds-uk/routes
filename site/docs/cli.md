# Command line

The same questions, from a terminal or a script. Answers are JSON.

## Ask

```sh
cd "$HOME/routes"
node src/cli.ts help
node src/cli.ts start_here owned_tiers="Claude Ultra,OpenCode Go Plus"
node src/cli.ts find_alternatives to="OpenCode Go Plus" most_usd_a_month=40
```

Write lists with commas. Use `true` or `false` for each switch, and give both: with a part of the job left out, nothing is ever ready.

## Use it in a script

```sh
cd "$HOME/routes"
node src/cli.ts check_use model=glm-5.4 application=opencode unattended=false business=false no_extra_spend=true owned_tiers=opencode-go-plus only_owned=true \
  | node -e 'const a = JSON.parse(require("fs").readFileSync(0)); console.log(a.routes.some((r) => r.status === "ready") ? "go" : "stop: " + a.answer)'
```

A command ends with an error only when the question was wrong or nothing by that name is held. **"No route is ready" is an answer, not an error,** so read `status`.

## Keep the copy fresh

```sh by-hand
node src/cli.ts refresh
node src/cli.ts rollback
```

`refresh` asks for the newest registry now. `rollback` goes back to the one before. There is nothing to fetch until Routes is published.
