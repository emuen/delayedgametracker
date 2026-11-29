# Review

Reviewed: 2026-11-29 · 15 files · The spoiler fixes are right and I found no new spoiler, but three small gaps should be closed first (an untested spoiler rule, "Final" for cancelled games in the ticker, dead code kept alive).

## Findings

### 1. The "later edits wait for the delay" rule has no check
- Severity: tidy
- Where: feed.js `holdTexts` (called from `visibleIds`); spec delta delay-and-spoilers "Later edits to a shown play wait for the delay" (Checked by: by eye)
- What: This is a spoiler rule: a review ruling or try result added later must not show early. It is checked only by eye, but `tests/delay.js` already calls `visibleIds` directly with made-up plays and a moved clock, so a test would take a few lines. Right now a later change to `holdTexts`, or to the order in `visibleIds`, or anything that reads `p.text` before `visibleIds` runs, could bring back the spoiler and no check would notice. The project rule is "new rules get a test where possible".
- Outcome: fixed. The delay check now has a check for it (an edit is hidden for a full delay, then shown); the spec says "Checked by: delay check".

### 2. The ticker still says "Final" for a cancelled game
- Severity: tidy
- Where: alerts.js `sbGame` / `chipHTML` (and the just-opened path in `dispLive`); games.js `evOff`
- What: The changed spec says "Cancelled or postponed games are never shown as final". The game list now follows it (`evOff`), but the ticker builds its games separately and still shows a cancelled game that ESPN marks as finished as "Final" (0–0). When the ticker has just opened it shows "Syncing…" for that game, because `checkFinal` never confirms a game with no plays. This is rare, but the spec says "never". Either move `evOff` to feed.js and use it in `sbGame` (show the game's own wording, e.g. "Canceled"), or limit the spec sentence to the game list and game view.
- Outcome: fixed. A shared `calledOff` check in feed.js is used by the game list and the ticker (`sbGame`), so cancelled, postponed and suspended games never say Final in either. Spec now says list and ticker.

### 3. Dead code kept alive instead of removed
- Severity: tidy
- Where: render.js `render` (builds `S.bug` and fills `#sit` every second); alerts.js `bugUpdate`; index.html `#dvBug`, `#sit` and the `.sit{display:none}` rule
- What: The full review flagged these as leftovers. This change removed the other leftovers but kept these, added comments saying they are no longer shown, and even updated `S.bug.clk` to use `over`. Nothing reads `S.bug`, `bugUpdate` only hides an element that is always hidden, and `#sit` is filled for a line nobody sees. The next person has to work out that all of it is dead. Remove `S.bug`, `bugUpdate`, `#dvBug`, the `#sit` element and its CSS, and keep only the `posId` part that `scoreRow.known` needs.
- Outcome: fixed. Removed `S.bug`, `bugUpdate`, `#dvBug` and its CSS, and the hidden `#sit` with its CSS and code.

### 4. Three different "3D failed, use the flat chart" fallbacks
- Severity: craft
- Where: chartspec.js `fieldChart3D` (end); drivecard.js `still`; alerts.js `dongOpen`
- What: The same idea is written three ways, and they behave differently. chartspec and `still` switch the page to the flat chart (`S.no3d`, `S.engine`), but `dongOpen` only falls back for that one picture. So the next scoring chip tries 3D again (and fails again), and the drive card in that sheet still replays with 3D. `still` also changes page-wide state from inside a component. `dongOpen` picks its renderer with its own expression instead of `chartEngine()`. A later fix to one copy will miss the others.
- Suggestion: Add one helper next to `chartEngine()` in render.js, e.g. `stillUrl(spec)`: try 3D unless `S.no3d`, and on failure set `S.no3d`/`S.engine` and draw flat. Use it in all three places.
- Size: small
- Outcome: backlog M-028

### 5. Text holding is hidden inside `visibleIds` and can pile up versions
- Severity: craft
- Where: feed.js `holdTexts`, `visibleIds`
- What: `visibleIds` sounds like a read, but it now also rewrites `p.text` on ESPN's own play objects, and it already writes `S.shownAt` (backlog M-001). Code that reads the summary before `render()` calls `visibleIds` sees ESPN's newer text, and nothing warns about that. Also, if ESPN's servers answer the 6-second polls with an older and a newer copy in turn (stale caches), each change back adds another version to the list, so the list keeps growing and the shown wording flips one delay later.
- Suggestion: Call `holdTexts(allPlays(j), now)` on its own line in `render()` with a comment, so the side effect is visible. In `holdTexts`, reuse a version that is already stored instead of pushing a duplicate.
- Size: small
- Outcome: backlog M-029

### 6. Note shortening measures text up to once per letter, every frame
- Severity: craft
- Where: drivecore.js `drawOverlay` (head line: the `for (var cut = c.note.length; …)` loop)
- What: `drawOverlay` runs on every frame of a replay or live animation. For a long note that doesn't fit, the loop removes one letter at a time and measures the text again each time, so a 60-letter note costs up to about 60 measurements per frame, during the live animation. This is the same pattern as backlog M-013 (word wrap), and it adds more layout logic to a drawing function that can't be tested (M-008).
- Suggestion: Work out the fitted note once per callout and width, and keep it on the callout (e.g. `c._note` keyed by `hAvail`), or use a binary search instead of going one letter at a time.
- Size: small
- Outcome: no longer applies: the note-shortening loop was removed (notes now get their own line).

### 7. The game list's "is it final yet" is worked out several times, with side effects
- Severity: craft
- Where: games.js `lsView`, `lsFinalOk`, `gameRow` (`lst`, `safe`), `renderList` (`LS.pendFinal`)
- What: `lsView` now also sets the global `LS.pendFinal` and can start summary downloads (through `checkFinal`) while the list is being drawn. `gameRow` then repeats the `evOff`/final decision itself to get `lst` and `safe`, so `lsFinalOk` runs two or three times per game on every redraw. Anyone changing the rule has to keep three spots in step, and the logic is still hard to test (M-021).
- Suggestion: Have `lsView` return `safe` (and `off`) with its result, use those in `gameRow` and `renderList`, and set `LS.pendFinal` in `renderList` from the results instead of inside `lsView`.
- Size: small
- Outcome: backlog M-030

### 8. Full-name shortening borrows the info box's badge finder with a fake player map
- Severity: craft
- Where: alerts.js `boxNames`, `shortNames`; chartspec.js `badgesFor`
- What: To turn "Caleb Williams" into "C.Williams", `shortNames` calls `badgesFor` with a made-up map (`{key: [{id: key}]}`). That only works because of how `badgesFor` happens to read its map (`c.length === 1`, `c[0].id`, a missing `team`/`jersey`). A change to `badgesFor` for plates could quietly break other games' scoring chips. This is a fifth copy of the name-matching problem in backlog M-009. The rules check covers today's behaviour.
- Suggestion: Split out of `badgesFor` a small `namesIn(line)` that returns each name as written with its key, and use it in both `badgesFor` and `shortNames` (fold this into M-009).
- Size: small
- Outcome: backlog M-031
