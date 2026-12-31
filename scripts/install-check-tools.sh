#!/bin/sh
# Installs what the checks need, in a session and on GitHub (harness.json, "install"). Versions are pinned, so a check
# never turns red because a tool updated itself; update them here, as a beta change.
TS=6.0.2 ESLINT=10.1.0 THREE=0.128.0 PLAYWRIGHT=1.63.0
if [ -n "$GITHUB_ACTIONS" ]; then
  set -e
  mkdir -p "$RUNNER_TEMP/tools" && cd "$RUNNER_TEMP/tools"
  npm init -y >/dev/null
  npm i -s playwright@$PLAYWRIGHT three@$THREE typescript@$TS eslint@$ESLINT
  npx playwright install --with-deps chromium
  echo "NODE_PATH=$RUNNER_TEMP/tools/node_modules" >> "$GITHUB_ENV"
  echo "THREE_JS=$RUNNER_TEMP/tools/node_modules/three/build/three.min.js" >> "$GITHUB_ENV"
  exit 0
fi
# A session has Playwright already.
fail=0
tsc -v 2>/dev/null | grep -qF "Version $TS" || npm i -g typescript@$TS >/dev/null 2>&1 || { echo "TypeScript install failed"; fail=1; }
eslint -v 2>/dev/null | grep -qF "v$ESLINT" || npm i -g eslint@$ESLINT >/dev/null 2>&1 || { echo "ESLint install failed"; fail=1; }
T=/home/claude/test3d
[ -f "$T/node_modules/three/build/three.min.js" ] || { mkdir -p "$T" && cd "$T" && npm init -y >/dev/null && npm i -s three@$THREE >/dev/null 2>&1; } || { echo "three.js install failed"; fail=1; }
exit $fail
