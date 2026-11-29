# Proposal

## Why

A full code review of the existing page (29 Nov 2026) found four spoilers on production, several smaller bugs and blind spots in the checks. This release fixes them, applies the owner's decisions (ticker freezes after a longer delay; sacks neutral and safeties in the defence's colour; keep the injury scene and sounds) and adds craft review with a maintenance backlog.

## What Changes

- Beta (29 Nov): the info box never cuts the play's text any more. Notes (review rulings, fake punts) get their own line; a play that wouldn't fit gives up photo room, then grows taller. Owner: reading the whole play matters more than the photos; the box should still keep one size from play to play.
- Beta (29 Nov): a return the returning team fumbles and keeps shows the total yards and "fumbled and kept" (blocked field goal: "DEN recovers · 9 yd return, fumbled and kept" instead of 5). Owner: the fumble is how they got there, the yards before it don't matter.
- Beta (29 Nov), spoiler fixes from the full code review: a play without an ESPN timestamp now waits for the delay; raising the delay re-times a lined-up live animation; the game list and game view only say "Final" (or show a final score or win-loss record) once the game ended at least one delay ago; ESPN's later edits to a shown play's text (review rulings, try results) wait a full delay; switching games ends the old game's animation.
- Beta (29 Nov): raising the delay freezes the ticker until the stream catches up; scores never go backwards (owner's choice).
- Beta (29 Nov): scoring chips and drive stories for other games read full names; story photos fill in when the roster arrives late; the roster download is retried after a failure (photos and number plates).
- Beta (29 Nov): charts use the page's own fonts and follow the phone's light/dark switch; a lost 3D picture falls back to the flat chart (also in the ticker); long notes stay inside the info box; a finished replay can't stop the next one.
- Beta (29 Nov): sacks and lost yards get a neutral chip; a safety is shown in the defending team's colour (it's a defensive score); red stays for changes of possession and missed/blocked kicks (owner's choice, option 2).
- Beta (29 Nov): page fixes: every tap target 44 px (Done buttons, Sounds and Keep screen on rows, etc.), dark week picker shows the chosen week, cancelled games no longer say Final, correct error when changing weeks, current dark colours, fresher list after leaving a game.
- Owner decided (29 Nov) to keep the "player down" injury scene, its shout and the ice cream sound: add them to the specs.
- Checks: the delay check now tests what the user sees (31 checks), the UI check looks inside sheets and scrolled areas, page errors fail every check, the roster update refuses an incomplete roster, the checks run after bot commits too, rules check covers other-game scoring chips.
- Process (29 Nov): the code review also judges how code is built ("craft": readable, simple, well structured, fast on a phone, testable). Craft findings never block a go-live; they go to a maintenance backlog (`openspec/maintenance/backlog.md`) that is worked through as beta changes with no change in behaviour. A one-off full review of the existing code seeds the backlog. The owner wants the code maintainable, old and new, without slowing releases.

## Capabilities

### New Capabilities

### Modified Capabilities
- `environments-and-release`: craft review, maintenance backlog, craft findings don't block
- `delay-and-spoilers`: no-time plays, raised delay, later edits, Final, ticker freeze
- `other-games`: full names in scoring chips; injury scene
- `drive-chart`: safety colour; 3D fallback
- `info-box`: text never cut; notes on their own line
- `play-labels`: returns fumbled and kept
- `visual-style`: red and neutral chips; light/dark redraw; fonts
- `player-photos`: roster retry

## Impact

Page fixes from the full review, colour decision, checks and release process.
