#!/bin/sh
# Runs automatically at the start of every Claude session (SessionStart hook in .claude/settings.json).
# Installs the tools, switches to the beta branch (up to date, with production merged in), and prints what's pending.
# Safe to run again by hand: ./scripts/session-start.sh
cd "$(dirname "$0")/.."
export OPENSPEC_TELEMETRY=0
command -v openspec >/dev/null 2>&1 || npm i -g @fission-ai/openspec@latest >/dev/null 2>&1 || echo "! openspec install failed"
# The type and lint checks' tools, at the versions GitHub uses (.github/workflows/checks.yml).
tsc -v 2>/dev/null | grep -q "Version 6\.0\.2" || npm i -g typescript@6.0.2 >/dev/null 2>&1 || echo "! TypeScript install failed"
eslint -v 2>/dev/null | grep -q "v10\.1\.0" || npm i -g eslint@10.1.0 >/dev/null 2>&1 || echo "! ESLint install failed"
T=/home/claude/test3d
[ -f "$T/node_modules/three/build/three.min.js" ] || { mkdir -p "$T" && cd "$T" && npm init -y >/dev/null && npm i -s three@0.128.0 >/dev/null 2>&1; cd - >/dev/null; } || echo "! three.js install failed"
# Work happens on the beta branch; production (main) changes only through a go-live pull request.
if [ -z "$(git status --porcelain)" ]; then
  # session clones are often shallow and track only main: track every branch first
  git config remote.origin.fetch "+refs/heads/*:refs/remotes/origin/*"
  git fetch -q --depth=50 origin main beta 2>/dev/null || echo "! git fetch failed"
  # beta exactly as on GitHub (a fresh session has no local work to keep)
  git checkout -q -B beta origin/beta 2>/dev/null && git branch -q --set-upstream-to=origin/beta || echo "! couldn't switch to the beta branch"
  # bring in what reached production since (go-lives, hotfixes, the roster bot)
  if ! git merge-base --is-ancestor origin/main HEAD; then
    git merge -q --no-edit origin/main >/dev/null 2>&1 && echo "Merged production's newer commits into beta (push beta to save it)." || { git merge --abort 2>/dev/null; echo "! beta and production conflict: merge origin/main into beta by hand"; }
  fi
  echo "On branch $(git rev-parse --abbrev-ref HEAD)."
else echo "! uncommitted changes: skipped fetch and branch switch"; fi
echo "Pending changes:"; openspec list 2>/dev/null | sed 's/^/  /'
# Latest GitHub checks: red means fix that first.
c=$(gh run list -R emuen/delayedgametracker -w Checks -b beta -L 1 --json conclusion,status,headSha -q '.[0] | "\(.status) \(.conclusion) \(.headSha[0:7])"' 2>/dev/null)
case "$c" in
  "completed success"*) echo "GitHub checks: green (${c##* })";;
  completed*) echo "! GitHub checks: RED on ${c##* }: fix before anything else";;
  "") echo "GitHub checks: unknown (gh not available)";;
  *) echo "GitHub checks: still running on ${c##* }";;
esac
# Another session may be active if someone pushed in the last 30 minutes.
age=$(( ( $(date +%s) - $(git log -1 --format=%ct origin/beta 2>/dev/null || echo 0) ) / 60 ))
[ "$age" -lt 30 ] && echo "! Last push to beta was $age min ago: another session may be active. Pull before pushing."
# A lab experiment left untouched for a week: keep it (merge into beta) or delete it.
if git ls-remote --exit-code --heads origin lab >/dev/null 2>&1; then
  git fetch -q --depth=1 origin lab 2>/dev/null
  days=$(( ( $(date +%s) - $(git log -1 --format=%ct origin/lab 2>/dev/null || date +%s) ) / 86400 ))
  [ "$days" -ge 7 ] && echo "! The lab experiment hasn't changed for $days days: ask the owner to keep it (merge into beta) or delete it."
fi
# What's waiting on beta (the running note).
n=openspec/changes/next-release/proposal.md
if [ -f "$n" ]; then echo "On beta, not live yet:"; sed -n '/^## What Changes/,/^## /p' "$n" | grep '^- ' | head -15 | sed 's/^/  /'; else echo "On beta, not live yet: nothing"; fi
# Upkeep reminders: not blocking; mention them to the owner once, and do them when he agrees.
now=$(date +%s)
ago() { d=$(date -d "$1" +%s 2>/dev/null) && echo $(( (now - d) / 86400 )) || echo 9999; }
rev=$(grep -ho '^Reviewed: [0-9-]*' openspec/maintenance/review-*.md 2>/dev/null | sed 's/Reviewed: //' | sort | tail -n 1)
[ "$(ago "${rev:-1970-01-01}")" -gt 90 ] && echo "Due: a full code review (last ${rev:-never}): golive-reviewer in full mode, one area at a time (see openspec/maintenance/)."
drill=$(grep -o '^Last run: [0-9-]*' openspec/maintenance/drill.md 2>/dev/null | sed 's/Last run: //')
[ "$(ago "${drill:-1970-01-01}")" -gt 30 ] && echo "Due: the sabotage drill (last ${drill:-never}): node scripts/drill.js, then add tests for what got through."
open=$(sed -n '/^## Open/,/^## Done/p' openspec/maintenance/backlog.md 2>/dev/null | grep -c '^### M-')
known=$(cat tests/types-baseline.json tests/lint/known.json 2>/dev/null | awk -F': ' '/: [0-9]+,?$/{gsub(/,/,"",$NF); s+=$NF} END{print s+0}')
echo "Upkeep: $open open maintenance items, ${known:-?} known type and lint problems$([ "$open" -gt 10 ] && echo " (over 10: suggest a maintenance batch to the owner)")."
