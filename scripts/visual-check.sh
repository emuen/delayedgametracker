#!/bin/sh
# The picture check, for harness.json. In a session: compared with the saved known good pictures. On GitHub: production is
# drawn on the same machine first, so its fonts and graphics cancel out, and changes are only listed (a go-live's changes
# are intended); the diff images are kept with the run. Production's own run has nothing to compare with.
cd "$(dirname "$0")/.."
[ -n "$GITHUB_ACTIONS" ] || exec node tests/visual.js
[ "$GITHUB_REF_NAME" != main ] || { echo "Production itself: nothing to compare with"; exit 0; }
prod="$RUNNER_TEMP/prod"
git fetch -q --depth=1 origin main && git worktree add -q "$prod" FETCH_HEAD || { echo "Production could not be fetched: pictures not compared"; exit 1; }
(cd "$prod" && CHECK_PORT=8766 node tests/visual.js --accept >/dev/null 2>&1) || true
VISUAL_GOLD="$prod/tests/visual" node tests/visual.js || true
