#!/bin/sh
# New plans from three open lists come in by themselves, and never at the cost of the daily check: what came in is built and tested here first.
# If that fails, they are taken out again, and a reader is told. Use: sh ops/new-plans.sh <models.dev> <open-data> <whichaiplan-data> <day> <notes file>
set -eu
node tools/market.ts "$1" "$2" "$3" "$4" --write --notes "$5"
[ -n "$(git status --porcelain data/plans)" ] || exit 0
if node tools/import-models.mjs "$1" "$4" && node tools/build.ts "$4" && npm test > /tmp/new-plans.txt 2>&1; then
  # They pass. Only the plans stay: the turn that follows builds the rest as on any other day.
  git checkout -q -- v2 data/upstream.json README.md TESTING.md server.json skills
  echo "New plans passed every test."
else
  grep -E "^not ok" /tmp/new-plans.txt || true
  git checkout -q -- . && git clean -fdq data/plans
  printf '\n## New plans were found, and taken out again\nWith them in, the build or the tests failed. Run `sh ops/new-plans.sh` in a copy to see why.\n' >> "$5"
fi
