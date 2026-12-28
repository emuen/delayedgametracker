#!/bin/sh
# Last step of going live: refuses to finish unless the independent review is recorded and every
# bug, risk and tidy finding has an outcome. Open craft findings are moved to the maintenance backlog. Then saves the new "known good" and archives the change.
# Usage: ./scripts/finish.sh <change-name>     (commit and push afterwards; see guide/going-live.md)
cd "$(dirname "$0")/.."
name="$1"
dir="openspec/changes/$name"
review="$dir/review.md"
[ "$(git rev-parse --abbrev-ref HEAD)" = beta ] || { echo "Run this on the beta branch."; exit 1; }
[ -n "$name" ] && [ -d "$dir" ] || { echo "No change called '$name' in openspec/changes/"; exit 1; }
[ -f "$review" ] || { echo "Stopped: no review record ($review). Run the golive-reviewer agent first."; exit 1; }
grep -q '^Reviewed: ' "$review" || { echo "Stopped: $review has no 'Reviewed:' line."; exit 1; }
# craft findings never block: they go to the backlog (from every review round)
for r in "$dir"/review*.md; do python3 scripts/backlog.py "$r" "go-live $name ($(basename "$r" .md))" || exit 1; done
findings=$(grep -c '^### ' "$review")
outcomes=$(grep -c '^- Outcome: ' "$review")
open=$(grep -c '^- Outcome: open' "$review")
if [ "$findings" -ne "$outcomes" ]; then echo "Stopped: $findings findings but $outcomes outcomes in $review."; exit 1; fi
if [ "$open" -ne 0 ]; then echo "Stopped: $open finding(s) still open in $review."; awk '/^### /{t=$0} /^- Outcome: open/{print t}' "$review"; exit 1; fi
# Full reviews of existing code: every bug, risk and tidy finding must have an outcome too.
left=$(./scripts/open-findings.sh) || { echo "Stopped: findings still open in the full reviews (fix them on beta, then write what was done in place of 'Outcome: open'):"; echo "$left"; exit 1; }
# Upkeep past its limit: fixed in this release, or put off by the owner.
late=$(node scripts/upkeep.js --gate) || { echo "Stopped: upkeep is past its limit. Do it on beta, or ask the owner and write his \"not now\" in openspec/maintenance/not-now.md:"; echo "$late"; exit 1; }
OPENSPEC_TELEMETRY=0 openspec validate "$name" --strict || exit 1

started=""
CHECK_PORT=${CHECK_PORT:-8765}; export CHECK_PORT   # the checks' port (another one for a copy of the repo)
if ! curl -s -o /dev/null http://localhost:$CHECK_PORT/index.html; then
  python3 -m http.server "$CHECK_PORT" >/dev/null 2>&1 &
  started=$!
  sleep 1
fi
mkdir -p tests/out
node tests/run.js --accept > tests/out/finish-play.txt 2>&1; ok=$?
[ "$ok" -eq 0 ] && { node tests/visual.js --accept > tests/out/finish-visual.txt 2>&1 || ok=1; }
grep -E 'examples in|ERROR|golden' tests/out/finish-play.txt
[ -n "$started" ] && kill "$started"
[ "$ok" -eq 0 ] || exit 1
OPENSPEC_TELEMETRY=0 openspec archive "$name" -y | tail -n 3
echo "Review: $findings finding(s), all closed."
git add -A && git commit -qm "Go live: $name" && git push -q origin beta || { echo "Couldn't commit or push beta."; exit 1; }
body="openspec/changes/archive/$(date +%Y-%m-%d)-$name/proposal.md"
# GitHub's GraphQL API isn't available in Claude sessions: open the pull request through the REST API.
n=$(gh api repos/emuen/delayedgametracker/pulls -f title="Go live: $name" -f head=beta -f base=main -F body=@"$body" -q .number) || exit 1
# Only the owner can merge into main (ruleset): his tap on Merge, once the checks are green, is the go-live approval.
echo "Pull request #$n open: https://github.com/emuen/delayedgametracker/pull/$n. The owner merges it once its checks are green."
