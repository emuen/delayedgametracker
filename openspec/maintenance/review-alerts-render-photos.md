# Review

Reviewed: 2026-11-29 · 3 files · Mostly sound and delay-safe; one spoiler when the delay is raised, two smaller spoiler edges, and scoring alerts that fall apart on full-name play text

## Findings

### 1. Other games' scores stay ahead of the stream after the delay is raised
- Severity: bug
- Where: alerts.js, `dispGames` (`DG.dispSeq` "never goes backwards")
- What: The ticker shows the newest saved scoreboard that is at least one delay old, but it never steps back to an older one. When the user makes the delay longer, the ticker keeps showing the scoreboard picked under the old, shorter delay. Tapping "Just happened on TV" (which adds a few seconds), or raising the delay by minutes after pausing the stream, leaves the other games' scores, quarter and clock ahead of the stream by that amount until real time catches up. A touchdown elsewhere can show in the ticker before the stream reaches it. This breaks "Other games follow the same delay", and the main game's rule that content newer than a raised delay goes away again. The older scoreboards needed are still saved (kept for 17 minutes), so the ticker could step back. If the owner doesn't want scores going down, the ticker could freeze instead until the new delay catches up. The delay check doesn't test a raised delay for the ticker.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 2. Scoring chips and drive stories break when ESPN writes full names
- Severity: bug
- Where: alerts.js, `scoreDetail` and `scoreStory` (the local `NM` name patterns)
- What: The last release found that ESPN uses full names on scoring plays ("Caleb Williams pass to Rome Odunze for 12 yards, TOUCHDOWN", "Amon-Ra St. Brown 23 Yd pass from Jared Goff"). The info box was fixed for this, but the alerts code still only recognises short names like "J.Gibbs". With full names, the chip shows the start of the raw play sentence (cut at 90 characters) instead of "TD · J.Gibbs, 12 yds", which goes against the "short words" rule. The scoring-drive story finds no players, so there are no top contributors and no Card faces under the replay. That breaks "Scoring chips" and "Same faces in the ticker". The short pattern also misses "A.St. Brown". The story is saved on the alert and the saved play-by-play is reused, so the broken version can stay for the rest of the game. Fix: use the same name matching as chartspec.js `badgesFor` (one shared helper), and add rules-check cases for `scoreDetail` and `scoreStory` with full names.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 3. Right after opening, a game that just ended is shown dimmed and moved to the end of the ticker
- Severity: risk
- Where: alerts.js, `chipHTML` and `dockGames` (the "Syncing…" phase in `dispGames`)
- What: For the first delay after opening, a game that ESPN already marks finished, but that ended less than one delay ago, correctly reads "Syncing…". But it still gets the dimmed "done" style and is sorted after the live games, because both use the real, current state. That gives away that the game has just ended before the stream gets there. The same current state also decides whether the ticker shows at all. Use the shown (delayed) state for the style and the order, and treat a not-yet-safe final as live while syncing.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 4. Faces in a scoring-drive story never fill in if the roster loads late
- Severity: risk
- Where: alerts.js, `storyHTML` (the `Players.ready` callback) and `dongOpen`
- What: The story is meant to redraw itself with photos once players.json has loaded, but it only does so when `DG.cur` is the open item. Nothing ever sets `DG.cur` to an item (it is only ever cleared). If a scoring drive is opened before the roster has loaded (just after opening the page, or on a slow connection), the contributors keep blank silhouettes with no numbers until the sheet is closed and opened again. Set `DG.cur=item` in `dongOpen`.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 5. No photos for the whole session if the first roster load fails
- Severity: risk
- Where: players.js, `ready` / `refresh`
- What: On a phone with no saved roster, if the players.json download fails once (a flaky connection when opening on game day), the code sets an empty roster and never tries again. Every card stays a silhouette until the page is reloaded, even after the connection comes back. Leave the roster unset (and allow a retry, for example on the next `warm` or after a minute) instead of fixing it as empty for the session.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 6. The injury "ice cream" sound isn't in the spec
- Severity: tidy
- Where: alerts.js, `iceLoad` / `hurtSound` (called from live.js)
- What: The other-games spec lists the sounds the page may play (chime, doink, Colts sack shout), but this one isn't there. The rule exists only in the code, so a later change could drop or break it without anyone noticing. Add it to the "Sounds only when live" requirement (live only, Sounds switch) at the next go-live.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 7. Leftovers and stale comments
- Severity: tidy
- Where: alerts.js (`tkrow` click handler, `bugUpdate`, `mainHot`, `DG.log`, lines 537–538); render.js (`render`, `renderDrives`, `PK`, comments above `fieldChart`); players.js (header and `face`/preload comments)
- What: Nothing the user sees, but each of these misleads the next reader.
  - Unused: `act` in the ticker tap handler, `DG.log`, `PK`, `yd=""` in `renderDrives`.
  - `S.bug` is built on every render for a strip that `bugUpdate` always hides ("no longer shown").
  - `DG.big` is worked out every second, but nothing reads it. Its comment says the ticker dims, while the file header says it never dims.
  - Stale or doubled comments: the "old SVG drawing below" that no longer exists, two stacked comments on render.js line 23 and alerts.js lines 537–538, and players.js comments that still talk about a 44 px default size and URLs that depend on size, although one size is now used everywhere.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 8. Every extra point re-downloads the full game summary for a minute
- Severity: craft
- Where: alerts.js, `dongPollLive`; players.js, `face`
- What: After a touchdown elsewhere, the extra point (or two-point try) raises that game's total again. The code then looks for a scoring play in the new range, but it ignores tries on purpose, so it finds none. It downloads the whole game summary again on every 15-second check until the 60-second limit, which is about four or five large downloads per touchdown, per game, on a busy Sunday. That is extra mobile data and battery. Separately, `face()` starts a stored-copy fetch and a plain `<img>` load of the same photo at the same time, so a photo not yet in memory is downloaded twice.
- Suggestion: In `dongPollLive`, count any `scoringPlay` in the range as "found" but only queue alerts for `isScore` ones. In `face()`, wait for the stored copy, or let the `<img>` use the same request.
- Size: small
- Outcome: backlog M-018

### 9. Magic numbers and very dense lines in the timing code
- Severity: craft
- Where: alerts.js `mainHot`, `dongPollLive`, `dispGames`, `dongTick`; render.js `render` (header badge colours, line 27); feed.js `earlyOf` (used here)
- What: The hold-alert window (8000, 2800, 500, 1000 ms), the "2" that `mainHot` returns (only ever compared with 0), the snapshot pruning (900000+120000), the 60-second retry and the 180-second limit on early scores all appear as bare numbers. The header-badge colour logic, including its fallback, is crammed into one 400-character line. These are exactly the parts that decide when something may show, so a slip is costly, and they are hard to check or change safely.
- Suggestion: Name the constants at the top of alerts.js (`HOLD_BEFORE_MS`, `KEEP_SNAPS_MS`, ...), have `mainHot` return true/false, and move the badge colour into a small `badgeColour(side)` helper.
- Size: small
- Outcome: backlog M-019

### 10. alerts.js mixes four jobs, and its text parsing has no tests
- Severity: craft
- Where: alerts.js (`scoreDetail`, `scoreStory`, `itemInfo` next to polling, simulation, dock HTML and sound synthesis)
- What: Turning play text into short lines and per-player drive stats (`scoreDetail`, `scoreStory`) is pure text logic. It belongs with the other play-text rules in chartspec.js/feed.js, and it brings its own name and yards patterns that have already drifted from the shared ones (finding 2). None of it is covered by the play or rules checks, although it is easy to test. The ~60 lines of sound synthesis sit in the same file as the delay timing.
- Suggestion: Add rules-check cases for `scoreDetail`/`scoreStory` first. Then move them next to the shared name helper, and the sounds into their own small file (one more `?v=` script line).
- Size: medium
- Outcome: backlog M-020
