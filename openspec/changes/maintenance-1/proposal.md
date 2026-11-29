# Proposal

## Why

Work through the whole maintenance backlog from the 29 Nov full code review, so the code is easier and safer to change. The owner wants maintainable code, old and new.

## What Changes

- Maintenance (29 Nov), all 34 backlog items, no visible change (play check 0 differences, chart pictures pixel-identical, all checks pass):
  - M-001, M-029: the delay rule lives in one file (delay.js); held text and "first shown" are explicit steps. Small intended change: a stale older wording from ESPN no longer flips the shown text back.
  - M-002, M-003, M-005, M-006: one set of play-kind tests in feed.js; readable timing code; away/home named as such; the simulation uses the same drive list as live (drops duplicate drives).
  - M-007, M-009, M-011, M-012, M-020, M-031, M-034: one shared play-text reader (playtext.js) for the info box, chips and the ticker's scoring lines; chart description built without touching the page.
  - M-008, M-010, M-013, M-014, M-015, M-016, M-017, M-028, M-032, M-033: one drawing plan shared by the flat and 3D charts; info-box layout separated from drawing and computed once per play; colours from the guide's tokens; 3D stills about 30% faster, lane taps instant; one 3D-to-flat fallback (the ticker now keeps the page on the flat chart after a 3D failure).
  - M-004, M-018, M-019, M-025: no heavy work every second when nothing changed; no repeated summary downloads after extra points; photos downloaded once; week picker loads at most 3 weeks at a time.
  - M-021, M-022, M-023, M-024, M-030: game-list spoiler decisions in small tested functions; shared team-colour picker; settings no longer reach into alerts.
  - M-026, M-027: shared files (crews, rosters, sounds) found one way (rootUrl) with guards in the scripts; checks share one browser setup; the UI check waits for animations instead of fixed pauses.
  - Checks grew: delay 51, rules 52, and a new load check (no duplicate global names; ESPN not hammered with a game open or offline). It was added after the go-live review found a name clash that made beta ask ESPN hundreds of times a second (fixed).
- Fix (29 Nov): players with a two-initial first name ("J.J. McCarthy", "C.J. Stroud", "A.J. Brown") and players with a suffix ("K.Walker III") now get their number plate and photo; the box score and roster write them differently from the play text ("J.McCarthy"). Owner reported J.McCarthy missing. Rules check test for it is ready but held back until go-live (it would fail on production until then).

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

Code structure only; no rule changes expected. Behaviour identical except the small intended changes noted above.
