#!/bin/sh
# Runs automatically at the start of every Claude session (SessionStart hook in .claude/settings.json).
# Installs the tools, pulls, brings beta's work into the root files, and prints what's pending.
# Safe to run again by hand: ./scripts/session-start.sh
cd "$(dirname "$0")/.."
export OPENSPEC_TELEMETRY=0
command -v openspec >/dev/null 2>&1 || npm i -g @fission-ai/openspec@latest >/dev/null 2>&1 || echo "! openspec install failed"
T=/home/claude/test3d
[ -f "$T/node_modules/three/build/three.min.js" ] || { mkdir -p "$T" && cd "$T" && npm init -y >/dev/null && npm i -s three@0.128.0 >/dev/null 2>&1; cd - >/dev/null; } || echo "! three.js install failed"
if [ -z "$(git status --porcelain)" ]; then
  git pull -q --ff-only || echo "! git pull failed"
  ./scripts/from-beta.sh >/dev/null && echo "Root files hold beta's latest work."
else echo "! uncommitted changes: skipped pull and from-beta"; fi
echo "Pending changes:"; openspec list 2>/dev/null | sed 's/^/  /'
# Latest GitHub checks: red means fix that first.
c=$(gh run list -R emuen/delayedgametracker -w Checks -L 1 --json conclusion,status,headSha -q '.[0] | "\(.status) \(.conclusion) \(.headSha[0:7])"' 2>/dev/null)
case "$c" in
  "completed success"*) echo "GitHub checks: green (${c##* })";;
  completed*) echo "! GitHub checks: RED on ${c##* }: fix before anything else";;
  "") echo "GitHub checks: unknown (gh not available)";;
  *) echo "GitHub checks: still running on ${c##* }";;
esac
# Another session may be active if someone pushed in the last 30 minutes.
age=$(( ( $(date +%s) - $(git log -1 --format=%ct origin/main 2>/dev/null || echo 0) ) / 60 ))
[ "$age" -lt 30 ] && echo "! Last push to main was $age min ago: another session may be active. Pull before publishing."
# What's waiting on beta (the running note).
n=openspec/changes/next-release/proposal.md
if [ -f "$n" ]; then echo "On beta, not live yet:"; sed -n '/^## What Changes/,/^## /p' "$n" | grep '^- ' | head -15 | sed 's/^/  /'; else echo "On beta, not live yet: nothing"; fi
