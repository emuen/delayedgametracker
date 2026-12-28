# Delay Booth: project guide

A personal phone web page that follows NFL games drive by drive, **held back by a user-set delay** so nothing spoils a delayed TV stream. Vanilla JS, no build step, GitHub Pages. Used by the owner and three friends. The owner is a product manager, not a coder: explain in plain words, keep replies short.

This file is read in every session, so it holds only what every session needs. **Read the part for the job before you start it:**

| Before you... | Read |
|---|---|
| change what the page does | the spec for that area, `openspec/specs/<area>/spec.md` (`delay-and-spoilers` always) |
| change a script | its rows in `guide/code-map.md` |
| change how something looks | `guide/style-values.md` and the visual-style spec |
| go live, undo a go-live, make a hotfix | `guide/going-live.md` |
| do maintenance, or are asked what's outstanding | `guide/maintenance.md` |
| add or change a check, or one fails and you don't know why | `guide/checks.md` |
| start a lab experiment, fetch ESPN data, touch publishing, bots, Sentry or the watcher | `guide/services.md` |

Specs say what the page must do and why; past decisions are in `openspec/changes/archive/`.

## Where things are
- **Production** https://emuen.github.io/delayedgametracker/ = `main`. Changes only through a go-live or hotfix pull request, which only the owner can merge.
- **Beta** https://emuen.github.io/delayedgametracker/beta/ = `beta`. All everyday work, and the starting point for every review (owner's rule).
- **Lab** `/lab/` = a `lab` branch, only while an experiment runs.
- `data` holds the live rosters, crews and ranks, written only by bots. Never edit it by hand.
- **Simulation:** add `?sim=1&speed=1|2|4|16&from=1..4#g-<eventId>` to a link (401873057 is a good default, from Q3).

`scripts/session-start.sh` runs by itself, gets you onto an up-to-date `beta` and prints what's pending. If it printed a `!` line, deal with that first; run it by hand if it didn't run.

## Everyday work: the fast loop
No spec and no full test run. Going live is a separate gate, only when the owner says so.
1. Change the files on `beta`. Bump the `?v=` number in index.html for every JS file you change (chart3d.js's is in main.js; then bump main.js's too).
2. Run what fits the change:
   - every JS change: `node tests/types.js`, `node tests/lint.js`, `node tests/unit.js` (about 5 s together)
   - play text, labels: `node tests/run.js`; delay or anything that could spoil: `node tests/delay.js`
   - layout, CSS, markup: `node tests/ui.js`, `node tests/design.js`; drawing or styling: `node tests/visual.js`, and look at one or two diff images
   - monitor.js or a report: `node tests/monitor.js`; polling, animation or scrolling: `node tests/load.js`; the way of working: `node tests/harness.js`
3. Commit and push. The beta link updates within two minutes.
4. If the look changed: start the `designer` agent to update `design/system/` in the same push. Not for lab.
5. Add one line to the running note, `openspec/changes/next-release/proposal.md` under "What Changes": what changed, and why if the owner said (`openspec new change next-release` if it doesn't exist). Lab gets no note until it is merged into beta.

The owner tries it on his phone and replies in batches.

## Rules
- **Never spoil.** Nothing shows, sounds or is announced before the user's delay. The rule lives in delay.js; use it, don't rebuild it.
- **Never heavy** (owner's rule): not in data, not in work on the phone, not in what the reader has to take in. Before adding something: does it download more, run on every redraw or animation frame, or add one more thing to read? Keep what can be kept, leave out what doesn't help during a break in play. Raising a limit in the load check needs the owner's yes.
- **The owner does not review code.** Never show him code or diffs. He judges behaviour; quality is on you, the checks and the go-live review.
- **General fixes over case-by-case patches:** find the rule or cause behind a problem and fix the whole class of cases. Every bug fixed gets a test that would have caught it.
- **Everything new has to earn its place:** a component, a colour, a link between files, a library, a check. Reuse first. No colour codes outside the palette.
- **A new rule from the owner** goes in the running note now and into a spec at go-live, never only into this guide. **Keep this file short:** detail goes in `guide/`; the harness check fails above 1,200 words.
- **Reports are a few lines:** what changed, the beta link, anything to decide. No recaps. Don't mention the 2D fallback; it is maintained silently.
- **Maintenance reminders come from GitHub.** Don't interrupt building with them: at most one line at the end of a piece of work.
- **Tokens are the owner's budget:** sessions and helper agents run on Sonnet; only the go-live reviewer runs on Opus. Make small and medium changes directly, helper agents only for big batches, no reviewer on the beta loop. Suggest Opus for the session only for a hard bug the checks can't pin down.
- **Never push to `main`.** Sessions can't delete branches: ask the owner, and don't write one down as deleted before `git ls-remote --heads origin` agrees.
- **If a push fails with an access error:** attach the repo yourself with the `add_repo` tool (owner `emuen`, repo `delayedgametracker`, access `push`), then push again. `gh pr` doesn't work here; use `gh api` with REST addresses.
