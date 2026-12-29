#!/bin/sh
# Go-live check, on the beta branch: run every check and list each difference from "known good"
# (tests/golden.json = production) for the owner to confirm. Commits and accepts nothing.
# Usage: ./scripts/golive.sh     (see guide/going-live.md for the steps around it)
cd "$(dirname "$0")/.."
mkdir -p tests/out
[ "$(git rev-parse --abbrev-ref HEAD)" = beta ] || { echo "Run this on the beta branch (git checkout beta)."; exit 1; }
git pull -q --ff-only origin beta || { echo "Couldn't update beta from GitHub."; exit 1; }

started=""
CHECK_PORT=${CHECK_PORT:-8765}; export CHECK_PORT   # the checks' port (another one for a copy of the repo)
if ! curl -s -o /dev/null http://localhost:$CHECK_PORT/index.html; then
  python3 -m http.server "$CHECK_PORT" >/dev/null 2>&1 &
  started=$!
  sleep 1
fi

node tests/run.js --strict > tests/out/golive-play.txt 2>&1; play=$?
node tests/delay.js > tests/out/golive-delay.txt 2>&1; delay=$?
node tests/rules.js > tests/out/golive-rules.txt 2>&1; rules=$?
node tests/unit.js > tests/out/golive-unit.txt 2>&1; unit=$?
node tests/visual.js > tests/out/golive-visual.txt 2>&1; visual=$?
node tests/load.js > tests/out/golive-load.txt 2>&1; load=$?
node tests/ui.js > tests/out/golive-ui.txt 2>&1; ui=$?
node tests/monitor.js > tests/out/golive-monitor.txt 2>&1; monitor=$?
node tests/types.js > tests/out/golive-types.txt 2>&1; types=$?
node tests/lint.js > tests/out/golive-lint.txt 2>&1; lint=$?
node tests/design.js > tests/out/golive-design.txt 2>&1; design=$?
node tests/harness.js > tests/out/golive-harness.txt 2>&1; harness=$?
[ -n "$started" ] && kill "$started"

res() { [ "$1" -eq 0 ] && echo "pass" || echo "FAIL"; }
echo
echo "Play check:  $(res $play)   $(grep -o '[0-9]* errors · [0-9]* changed vs golden\|[0-9]* errors · no golden yet' tests/out/golive-play.txt | tail -n 1)"
echo "Delay check: $(res $delay)   $(grep -o '[0-9]* delay checks · [0-9]* failed · [0-9]* page errors' tests/out/golive-delay.txt)"
echo "Unit check:  $(res $unit)   $(grep -o '^# pass [0-9]*' tests/out/golive-unit.txt | sed 's/# //') · $(grep -o '^# fail [0-9]*' tests/out/golive-unit.txt | sed 's/# //')"
echo "Visual check: $(res $visual)  $(grep -o '[0-9]* pictures · [0-9]* changed vs known good' tests/out/golive-visual.txt)"
echo "Rules check: $(res $rules)   $(grep -o '[0-9]* rules checks · [0-9]* failed · [0-9]* page errors' tests/out/golive-rules.txt)"
echo "Load check:  $(res $load)   $(grep -o '[0-9]* load checks · [0-9]* failed · [0-9]* page errors' tests/out/golive-load.txt)"
echo "UI check:    $(res $ui)   $(grep -o '[0-9]* screens · [0-9]* flags · [0-9]* page errors' tests/out/golive-ui.txt)"
echo "Design check: $(res $design)  $(grep -o '[0-9]* design checks · [0-9]* failed' tests/out/golive-design.txt)"
echo "Reporting check: $(res $monitor)   $(grep -o '[0-9]* reporting checks · [0-9]* failed · [0-9]* page errors' tests/out/golive-monitor.txt)"
echo "Type check:  $(res $types)   $(grep -o '[0-9]* new problems · [0-9]* known' tests/out/golive-types.txt)"
echo "Lint check:  $(res $lint)   $(grep -o '[0-9]* new problems · [0-9]* known · [0-9]* new links' tests/out/golive-lint.txt)"
echo "Harness check: $(res $harness)   $(grep -o '^# fail [0-9]*' tests/out/golive-harness.txt | sed 's/# //')"
findings=$(./scripts/open-findings.sh); echo "Review records: $([ -z "$findings" ] && echo "pass   no bug, risk or tidy finding open" || echo "FAIL   findings still open (finish.sh refuses):")"
[ -n "$findings" ] && echo "$findings"
late=$(node scripts/upkeep.js --gate) && echo "Upkeep:      pass   nothing past its limit" || { echo "Upkeep:      FAIL   do it now, or ask the owner (finish.sh refuses):"; echo "$late"; }
# Size: a go-live should be small enough to undo in one go (scripts/undo-golive.sh): about a week of beta work.
oldest=$(git log origin/main..HEAD --no-merges --reverse --format=%ct | head -n 1)
if [ -n "$oldest" ]; then
  days=$(( ($(date +%s) - oldest) / 86400 )); commits=$(git rev-list --count --no-merges origin/main..HEAD)
  echo "Size: $commits beta commits over $days days$([ "$days" -gt 7 ] && echo " (more than a week: tell the owner; smaller, more frequent go-lives are easier to undo)")"
fi
echo
# Errors (including page errors) on any check must be fixed on beta first.
grep -h 'ERROR' tests/out/golive-play.txt tests/out/golive-delay.txt tests/out/golive-rules.txt tests/out/golive-ui.txt tests/out/golive-monitor.txt
if grep -q '^~ ' tests/out/golive-visual.txt; then
  echo "Changed pictures (show the owner the diff images in tests/out/visual-diff/ and explain each one):"
  grep '^~ ' tests/out/golive-visual.txt
fi
if grep -q '^~ ' tests/out/golive-play.txt; then
  echo "Differences from known good (explain each one to the owner in plain words):"
  grep -A2 '^~ ' tests/out/golive-play.txt
fi
[ "$delay" -ne 0 ] && grep 'FAIL' tests/out/golive-delay.txt | grep -v 'PAGE ERROR'
[ "$load" -ne 0 ] && grep 'FAIL' tests/out/golive-load.txt
[ "$unit" -ne 0 ] && grep '^not ok' tests/out/golive-unit.txt | grep -v '# TODO'
[ "$rules" -ne 0 ] && grep 'FAIL' tests/out/golive-rules.txt | grep -v 'PAGE ERROR'
[ "$design" -ne 0 ] && grep 'FAIL' tests/out/golive-design.txt
[ "$harness" -ne 0 ] && grep '^not ok' tests/out/golive-harness.txt
[ "$monitor" -ne 0 ] && grep 'FAIL' tests/out/golive-monitor.txt | grep -v 'PAGE ERROR'
[ "$types" -ne 0 ] && grep 'FAIL' tests/out/golive-types.txt
[ "$lint" -ne 0 ] && grep 'FAIL' tests/out/golive-lint.txt
[ "$ui" -ne 0 ] && sed -n '/^$/,$p' tests/out/golive-ui.txt | grep -v 'PAGE ERROR' | head -40
# A "FAIL" on the play check is expected when there are differences: they are what the owner confirms.
# Errors, page errors, delay, rules, design, type and lint failures and UI flags must be fixed on beta first.
exit 0
