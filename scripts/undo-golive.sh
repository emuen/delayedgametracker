#!/bin/sh
# Game-day undo: puts production back to how it was before the last go-live (or hotfix), when that release
# broke something and there is no time to find the fix. Opens a pull request into main that takes the last
# release back out; the owner merges it like any go-live (only he can merge into main), and production
# publishes within minutes. Beta keeps its work: the undo is recorded on beta without changing any file,
# so the next go-live brings the release back, fixed.
# Usage: ./scripts/undo-golive.sh          (on a clean checkout; the session is on beta afterwards)
#        ./scripts/undo-golive.sh --dry    (does everything locally, pushes nothing, opens no pull request)
cd "$(dirname "$0")/.."
DRY=""; [ "$1" = "--dry" ] && DRY=1
[ -z "$(git status --porcelain)" ] || { echo "Stopped: uncommitted changes. Commit or stash them first."; exit 1; }
git fetch -q origin main beta || { echo "Couldn't reach GitHub."; exit 1; }

# The last release = the last merge on main's own line (go-live and hotfix pull requests are merges).
last=$(git log origin/main --first-parent --merges -1 --format=%H)
[ -n "$last" ] || { echo "Stopped: no release found on main."; exit 1; }
what="$(git log -1 --format=%s "$last") ($(git log -1 --format=%cd --date=format:'%d %b %H:%M' "$last"))"
echo "Taking back out of production: $what"

# 1. The undo, on a branch from production.
git checkout -q -B undo origin/main && git revert --no-edit -m 1 "$last" >/dev/null || { echo "Stopped: the undo didn't apply cleanly."; git revert --abort 2>/dev/null; git checkout -q beta; exit 1; }
undo=$(git rev-parse HEAD)

# 2. Beta: record the undo as already taken in, without changing any file, so beta keeps the work and a
#    later sync from main (session start merges main into beta) can't remove it.
git checkout -q beta && git merge -q --ff-only origin/beta 2>/dev/null
git merge -q -s ours --no-edit -m "Beta keeps the release that was taken out of production ($what)" undo || { echo "Stopped: couldn't record the undo on beta."; exit 1; }

if [ -n "$DRY" ]; then echo "Dry run: undo branch and beta prepared locally, nothing pushed."; exit 0; fi
git push -q -f origin undo && git push -q origin beta || { echo "Push failed."; exit 1; }
body="Game-day undo: production goes back to how it was before the last release, **$what**. Beta keeps the work; the next go-live brings it back once it is fixed.

Merge once the checks are green (about 3 minutes); production publishes within minutes after that."
n=$(gh api repos/emuen/delayedgametracker/pulls -f title="Undo last release" -f head=undo -f base=main -f body="$body" --jq .number) || { echo "Couldn't open the pull request."; exit 1; }
echo "Pull request #$n open: https://github.com/emuen/delayedgametracker/pull/$n. The owner merges it once its checks are green; then delete the undo branch (git push origin --delete undo)."
