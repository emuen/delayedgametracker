#!/bin/sh
# Runs automatically at the start of every Claude session (SessionStart hook in .claude/settings.json).
# Installs the tools, pulls, brings beta's work into the root files, and prints what's pending.
# Safe to run again by hand: ./scripts/session-start.sh
cd "$(dirname "$0")/.."
export OPENSPEC_TELEMETRY=0
command -v openspec >/dev/null 2>&1 || npm i -g @fission-ai/openspec@latest >/dev/null 2>&1 || echo "! openspec install failed"
T=/home/claude/test3d
[ -f "$T/node_modules/three/build/three.min.js" ] || { mkdir -p "$T" && cd "$T" && npm init -y >/dev/null && npm i -s three@0.128.0 >/dev/null 2>&1; cd - >/dev/null; } || echo "! three.js install failed"
if [ -z "$(git status --porcelain)" ]; then git pull -q --ff-only || echo "! git pull failed"; else echo "! uncommitted changes: skipped pull and from-beta"; exit 0; fi
./scripts/from-beta.sh >/dev/null && echo "Root files hold beta's latest work."
echo "Pending changes:"; openspec list 2>/dev/null | sed 's/^/  /'
