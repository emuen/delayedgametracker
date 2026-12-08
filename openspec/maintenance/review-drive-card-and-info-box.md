# Review

Reviewed: 2026-11-29 · 3 files · Works and passes all checks; one visible layout bug in the info box, one spoiler risk from ESPN editing play text after it is shown, and the info-box code is dense and hard to test.

## Findings

### 1. Head-line notes run out of the info box
- Severity: bug
- Where: drivecore.js `drawOverlay` (the `if (c.note)` block)
- What: The head line ("2nd & 7 · LAC 43  (Q1 3:53)") is never shortened or squeezed, and any note is written straight after it. Notes like "challenge by LAC: reversed", "after review: upheld" or "after LAR timeout #2" run past the box's right edge into the space kept for photo cards, so the cards cover them or they run off the chart. Seen in the play check picture for `rev_chal_rev#0`: the note sits outside the box, over the sky. This breaks the fixed-size box rule (info-box spec) and the "no cut-off text without an ellipsis" rule (visual-style spec). It happens on every reviewed play, every fake punt or fake field goal, and on the pre-snap beat after every timeout.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 2. Review rulings and try results can show before the stream gets there
- Severity: risk
- Where: chartspec.js `noteOf` / `calloutOf` (review note), the try note in `fieldChart3D` (`tryNote`, TD banner `sub`, label "TD · 2-pt failed"); the text comes from feed.js `ftext` / `reviewNote`
- What: The delay is timed from when a play first arrives, but the chart always uses ESPN's latest text for that play. When ESPN later edits an already-shown play (a challenge or booth review is decided, or the extra point / two-point result is added to the touchdown play), the change appears on the page straight away, up to one delay ahead of the stream. Example: an incompletion is shown, the challenge is decided a few minutes later, and "challenge by LAC: reversed" with the new 31-yard result appears about 45 s before the referee announces it on DAZN. The same goes for "PAT missed" / "2-pt failed" on the TD chip, label and banner, in the game view and the ticker sheet. I couldn't check against live ESPN data from the sandbox how often ESPN edits play text like this, so check that first. A possible fix is to keep each play's text as it was one delay ago (like the stats snapshots in `S.snaps`).
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 3. A finished replay's leftover timer can stop the next replay
- Severity: tidy
- Where: drivecard.js `bind` → `replay` (the `onDone` timeout)
- What: When a replay ends, a timer waits for the replay pause and then returns the card to rest if it is still replaying. It doesn't check that it is still the same replay. If the user taps Stop and then Replay during that pause, the old timer goes off and stops the new replay right at its start. Fix: keep the timer id and clear it in `stopCtrl`, or give each replay a number and compare it.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 4. A failed roster fetch is never tried again
- Severity: tidy
- Where: chartspec.js `rosterLoad`
- What: `ROSTER[id]` is set to an empty list before the fetch, and stays empty if the fetch fails (for example a weak phone signal when the game opens). For the rest of the session, players who aren't in the box score yet (early in a game, most defenders and backups) get no number plate and no photo card. Fix: on failure, delete `ROSTER[id]` (perhaps with a short back-off) so the next render tries again.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 5. Red and rust-red used outside changes of possession
- Severity: tidy
- Where: drivecore.js `chipFor` (sack and loss chips `#b4441d`, blocked kick and missed field goal chips `#c62828`), `overlayState` fallback banner; chartspec.js safety banner (`RED`) and the sack chip
- What: The drive-chart spec says red is used only for changes of possession, and the visual-style spec says no browns. Sacks and lost yards get a rust-red chip, and a safety gets a red banner, but neither changes possession on that play. A missed field goal does hand over the ball, so it arguably fits the rule. This is the owner's call: either make sack and loss chips neutral (like "No gain") and the safety banner the scoring team's colour, or write the exceptions into the spec.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 6. Chart text uses a font the page never loads
- Severity: tidy
- Where: drivecore.js `DISPLAY` (also used by chart2d.js and chart3d.js)
- What: Chips, banners, lane labels, number plates and photo-card numbers on the chart ask for "Barlow Condensed". The page only loads Big Shoulders Display and Work Sans, so on the phone this text falls back to Arial Narrow or the system sans-serif, not the page's display type. Fix: point `DISPLAY` at "Big Shoulders Display" (it is already loaded) and check the chip widths in the picture sheet.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 7. The injury scene and its shout are not in any spec
- Severity: tidy
- Where: drivecore.js `plan` / `overlayState` / `doinkWatch` (`HURT`, "PLAYER DOWN" banner, `onHurt`); chartspec.js `row.hurt`
- What: The live animation shows a "PLAYER DOWN" banner with the injured player's name, and plays a shout through `onHurt`. The other-games spec lists the only sounds allowed (chime, doink, Colts sack shout), and no spec mentions the injury scene. Either add it to the specs at the next go-live or remove it.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 8. Leftovers: dead code, flags and stale comments
- Severity: tidy
- Where: drivecore.js, chartspec.js, drivecard.js, core.js
- What: Things the next reader has to work out are dead:
  - `summaryState()` always returns null but is still called from four places in the renderers.
  - `HLC = {}` is always empty, so the highlight kinds that `calloutOf` works out (`yd`/`to`/`fum`/`sc`, including the fumble-recovery-team check) change nothing.
  - `LANEMODE` is a fixed `"off"`, so `laneDepth`/`laneAlpha` and the non-`laneMode` branches never run.
  - `DriveCard.plays` is exported but not used anywhere.
  - Two photo-card comments still say "(lab)" although the feature is live.
  - "3 players: bigger cards that overlap" is wrong: they are smaller (46 vs 52).
  - The goal-posts comment has come apart from `GOAL` (the `HURT` line sits between them), and two comment lines in a row describe the hold before `emph`.

  Remove or correct each.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 9. Play-text clean-up is a long chain of dense patterns
- Severity: craft
- Where: chartspec.js `tidy`, `condense0`, `calloutOf` (the `pre` cut), `blockLine`, and the row loop in `fieldChart3D`
- What: Most of the info-box wording comes from about 40 chained text patterns, written on single lines hundreds of characters long, many matching fragile details of ESPN's wording ("pushed ob at", "impetus ends at"). Each new play type adds another special case, and it's hard to tell which pattern produced a given line or whether a new one breaks an old one. Only the play check's golden output protects it.
- Suggestion: Turn `tidy` into a named list of `[pattern, replacement, why]` entries applied in a loop, one per line with a short comment. Break `condense0` into one small function per play family (interception, blocked punt, field goal, kick, penalty) that returns its text or null. Add rules-check cases for the families that have none.
- Size: medium
- Outcome: backlog M-007

### 10. Info-box layout is tangled with drawing, so it can't be tested
- Severity: craft
- Where: drivecore.js `drawOverlay`
- What: One 110-line function picks the colours, matches names to plates, wraps the words, chooses which photo cards to show (the "only names on screen" spoiler rule), sizes the cards and draws everything. The card filter is a spoiler rule, but it can only be checked by eye, and the overflow in finding 1 went unnoticed for the same reason.
- Suggestion: Split it into a pure `boxLayout(callout, measure)` that returns head, rows, plates and cards, and a thin draw step. Then add a rules-check case that a player named only in the result gets no card during the snap text, and that nothing is wider than the box.
- Size: medium
- Outcome: backlog M-008

### 11. Player names are matched by plain text search in four places
- Severity: craft
- Where: chartspec.js `badgesFor`; drivecore.js `drawOverlay` (`pieces`, the card filter `PL`, the wrap guard with `\u0001`)
- What: `badgesFor` finds names with patterns, and then the drawing finds them again three separate ways with `indexOf` / `split`. A name contained in another ("J.Smith" inside "J.Smith-Njigba") gets its plate in the wrong place. Changing how names are found means changing four places in two files.
- Suggestion: Have one helper (in chartspec.js, next to `badgesFor`) split a line into text and plate pieces, matching whole words only. Use it for drawing, wrapping and the card filter.
- Size: small
- Outcome: backlog M-009

### 12. Info-box colours are hard-coded copies, partly from the old palette
- Severity: craft
- Where: drivecore.js `drawOverlay` (`DKM` branches, `TEXT`, head and note colours, card frame), drivecard.js `html` (inline `border-radius:6px`)
- What: The box uses literal colours (`#3c463f`, `#8b958e`, `#17201b`, `#8d96a1`, `#d7dce2`) that don't match the guide's tokens (ink `#161616`, muted `#615f59`, dark muted `#a4acb6`). The note uses `#a4acb6` in dark but `#8b958e` in light. The image corner is fixed at 6 px although dark mode uses 8 px. Any palette change has to be made by hand in several places, and `matchMedia` is asked again on every frame.
- Suggestion: Keep one small palette object in drivecore.js, read once from the CSS custom properties (`getComputedStyle`) and refreshed on the colour-scheme `change` event. Use `var(--rs)` for the image corner.
- Size: small
- Outcome: backlog M-010

### 13. Interception and spot patterns written several times
- Severity: craft
- Where: chartspec.js `fieldChart3D` (`SPX` and `SP` are the same pattern; the "INTERCEPTED by … at … for N yards" pattern appears in the row loop twice, in `prePlay`, and in `condense0`)
- What: The same ESPN wording is parsed four times, slightly differently each time, so the return yards on the chip and in the box can disagree when ESPN's wording changes.
- Suggestion: One `intOf(text)` helper that returns `{by, at, ret, td, touchback}`, used by the chip, the pre-play and the box text. Drop `SPX` in favour of `SP`.
- Size: small
- Outcome: backlog M-011

### 14. Building the chart description reaches into the page
- Severity: craft
- Where: chartspec.js `fieldChart3D` (reads `#drives` width and `window.innerWidth`, sets `S.engine`, `S.no3d`, `S.spec3d`, calls `rosterLoad`, which re-renders)
- What: The function that turns a drive into a description also measures the page, starts network fetches and changes global state, even when called with `specOnly` from the ticker sheet or the live animation. This hidden coupling makes it hard to call safely or test on its own.
- Suggestion: Pass the width in (or measure it in the callers), move the render and `S.*` updates into a small `renderChart(L)` in render.js, and start the roster fetches when a game opens rather than during spec building.
- Size: small
- Outcome: backlog M-012

### 15. Word wrap re-measures the whole line for every word, every frame
- Severity: craft
- Where: drivecore.js `drawOverlay` (wrap loop calling `widthOf` on the growing line; `pieces` rescanning every highlight and plate)
- What: During a replay or the live animation the box is laid out from scratch on every frame. The work grows with the square of the text length, and the result only changes when the callout changes. It's small now, but it's wasted work on the phone during the busiest moment.
- Suggestion: Cache the layout on the callout object (keyed by width and colour scheme) and reuse it until the callout changes. This fits naturally with finding 10.
- Size: small
- Outcome: backlog M-013
