#!/bin/sh
# Go-live check: bring beta's work into the root files, run every check, and list each difference from
# "known good" (tests/golden.json) for the owner to confirm. Commits and accepts nothing.
# Usage: ./scripts/golive.sh     (see "Going live" in CLAUDE.md for the steps around it)
cd "$(dirname "$0")/.."
mkdir -p tests/out
./scripts/from-beta.sh

started=""
if ! curl -s -o /dev/null http://localhost:8765/index.html; then
  python3 -m http.server 8765 >/dev/null 2>&1 &
  started=$!
  sleep 1
fi

node tests/run.js --strict > tests/out/golive-play.txt 2>&1; play=$?
node tests/delay.js > tests/out/golive-delay.txt 2>&1; delay=$?
node tests/rules.js > tests/out/golive-rules.txt 2>&1; rules=$?
node tests/ui.js > tests/out/golive-ui.txt 2>&1; ui=$?
[ -n "$started" ] && kill "$started"

res() { [ "$1" -eq 0 ] && echo "pass" || echo "FAIL"; }
echo
echo "Play check:  $(res $play)   $(tail -n 1 tests/out/golive-play.txt | grep -o '[0-9]* errors · [0-9]* changed vs golden')"
echo "Delay check: $(res $delay)   $(grep -o '[0-9]* delay checks · [0-9]* failed' tests/out/golive-delay.txt)"
echo "Rules check: $(res $rules)   $(grep -o '[0-9]* rules checks · [0-9]* failed' tests/out/golive-rules.txt)"
echo "UI check:    $(res $ui)   $(grep -o '[0-9]* screens · [0-9]* flags' tests/out/golive-ui.txt)"
echo
if grep -q '^~ ' tests/out/golive-play.txt; then
  echo "Differences from known good (explain each one to the owner in plain words):"
  grep -A2 '^~ ' tests/out/golive-play.txt
fi
[ "$delay" -ne 0 ] && grep 'FAIL' tests/out/golive-delay.txt
[ "$rules" -ne 0 ] && grep 'FAIL' tests/out/golive-rules.txt
[ "$ui" -ne 0 ] && sed -n '/^$/,$p' tests/out/golive-ui.txt | head -40
# A "FAIL" on the play check is expected when there are differences: they are what the owner confirms.
# Errors, delay and rules failures and UI flags must be fixed on beta first.
exit 0
