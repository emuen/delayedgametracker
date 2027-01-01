# Delay Booth: project guide

A personal phone web page that follows NFL games drive by drive, **held back by a user-set delay** so nothing spoils a delayed TV stream. Vanilla JS, no build step, GitHub Pages. Used by the owner and three friends. The owner is a product manager, not a coder: explain in plain words, keep replies short.

This file is read in every session, so it holds only what every session needs. **Read the part for the job before you start it:**

| Before you... | Read |
|---|---|
| change anything | `harness/guide/everyday.md`, the way of working shared by all the owner's projects |
| add a feature, add or change a rule, or touch anything that could spoil | `harness/guide/new-behaviour.md`: think it through with the owner and get the spec approved **before** building |
| change what the page does | the spec for that area, `openspec/specs/<area>/spec.md` (`delay-and-spoilers` always) |
| change a script | its rows in `guide/code-map.md` |
| change how something looks | `guide/style-values.md` and the visual-style spec |
| work on the design system | `harness/guide/design.md` and `guide/design.md` |
| go live, undo a go-live, make a hotfix | `harness/guide/going-live.md` and the end of `guide/checks.md` |
| do maintenance, are asked what's outstanding, change or update the harness | `harness/guide/maintenance.md` |
| review code | `guide/review.md` |
| add or change a check, or one fails and you don't know why | `guide/checks.md` |
| start a lab experiment, fetch ESPN data, touch publishing, bots, Sentry or the watcher | `guide/services.md` |

Specs say what the page must do and why; past decisions are in `openspec/changes/archive/`.

## Where things are
- **Production** https://emuen.github.io/delayedgametracker/ = `main`. Changes only through a go-live or hotfix pull request, which only the owner can merge.
- **Beta** https://emuen.github.io/delayedgametracker/beta/ = `beta`. All everyday work, and the starting point for every review (owner's rule).
- **Lab** `/lab/` = a `lab` branch, only while an experiment runs.
- `data` holds the live rosters, crews and ranks, written only by bots. Never edit it by hand.
- **Simulation:** add `?sim=1&speed=1|2|4|16&from=1..4#g-<eventId>` to a link (401873057 is a good default, from Q3).

`node harness/run.js start` runs by itself in Claude Code, gets you onto an up-to-date `beta` and prints what's pending; in a chat, run it by hand. Deal with `!` lines first.

## Everyday work: what's special here
The fast loop is in `harness/guide/everyday.md`. On top of it:
- Bump the `?v=` number in index.html for every JS file you change (chart3d.js's is in main.js; then bump main.js's too).
- Checks that fit the change, `node harness/run.js check <names>`:
  - every JS change: `types lint unit` (about 5 s together)
  - play text, labels: `play`; delay or anything that could spoil: `delay`
  - layout, CSS, markup: `ui design`; drawing or styling: `"picture differences"`, and look at one or two diff images
  - monitor.js or a report: `reporting`; polling, animation or scrolling: `load`; the watcher: `watcher`
- The beta link updates within two minutes of a push.
- If the look changed: start the `designer` agent to update `design/system/` in the same push. Not for lab.

## Rules for this page
The general rules are in `harness/guide/everyday.md`.
- **Never spoil.** Nothing shows, sounds or is announced before the user's delay. The rule lives in delay.js; use it, don't rebuild it.
- **Never heavy** (owner's rule): not in data, not in work on the phone, not in what the reader has to take in. Before adding something: does it download more, run on every redraw or animation frame, or add one more thing to read? Keep what can be kept, leave out what doesn't help during a break in play. Raising a limit in the load check needs the owner's yes.
- **Everything new has to earn its place,** here also a colour and a link between files. No colour codes outside the palette.
- **Reports:** don't mention the 2D fallback; it is maintained silently.
- **Helper agents** only for big batches. Suggest Opus for the session only for a hard bug the checks can't pin down.
