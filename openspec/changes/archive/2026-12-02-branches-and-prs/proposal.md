# Branches and pull requests instead of folder copies

## Why
Going live copies files between folders (root, beta/, lab/) with scripts, and the go-live gate relies on agents following CLAUDE.md. The owner wants GitHub to enforce the gate, and one copy of the code (decided 30 Nov 2026: branches + pull requests; feature flags only for a feature to switch on during a real game).

## What Changes
- `main` = production, `beta` and `lab` = branches. One copy of the code; the `beta/` and `lab/` folders go away.
- A GitHub Actions workflow builds the site from main + beta (+ lab if the branch exists) and publishes it at the same three links. Shared root files (crews.json, players.json, sounds) come from main.
- Going live = a pull request beta → main, carrying the spec change, review record and new known good. GitHub blocks the merge until the checks are green (rule on main).
- The owner approves in the GitHub app (Approve on the pull request), never reading code; the description is the rules and the differences in plain words. (Owner's recommendation accepted by default; confirm.)
- Game-day hotfix: a small pull request into main, merged once checks pass; then merged back into beta.
- Scripts, CLAUDE.md and the environments-and-release spec rewritten to match.

## Owner actions on github.com (can't be done by the agent)
1. Settings → Pages → Source: "GitHub Actions" (only at the switch-over step, not before).
2. Settings → Rules: protect main (require pull request, the Checks workflow, 1 approval).
