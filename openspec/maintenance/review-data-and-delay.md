# Review

Reviewed: 2026-11-29 · 5 files · Two spoiler bugs to fix before the next game day; the rest works, with some maintenance debt

Scope: full review of feed.js, core.js, live.js, stats.js, main.js as they are on production (root files). The delay and rules checks pass on these files (8/8, 17/17). The play check gives the same results as "known good".

## Findings

### 1. Changing the delay doesn't stop a live animation that is already lined up
- Severity: bug
- Where: live.js `liveTick` / `liveFrame` (fixed reveal time in `S.live`); games.js `setDelay` (doesn't touch `S.live`); main.js sync tap
- What: The page lines up the live animation of the next play from about 11 s before it is due, and fixes the moment the result lands (`tReveal = playTime + delay`) at that point. If the user raises the delay in that window (+5, +30, or "Just happened on TV"), the animation still lands the result at the old time, up to the added seconds ahead of the stream. When the animation ends, `render()` applies the new delay and the play disappears again. That is a spoiler, and it breaks "The delay is made longer: plays that are now newer than the delay disappear again". Lowering the delay the other way round shows the play straight away in the list and the still chart, then plays it again as "live" a few seconds later. The delay check doesn't cover the live animation, so this goes unnoticed.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 2. A play with no ESPN timestamp skips the delay after opening or a gap, and so do all the plays before it
- Severity: bug
- Where: feed.js `playTime` (estimated branch: `isNaN(w)?0:...`) together with `visibleIds`
- What: When the page opens a game, or comes back after more than 30 s without an update (phone locked, offline, a failed poll or two), the new plays are timed from ESPN's `wallclock`. If a play has no `wallclock`, `playTime` returns 0, so the play counts as due straight away. `visibleIds` shows everything up to the newest due play, so if that play is the newest one, every play is shown at once with no delay. I checked this in the page: five plays that happened 10 s ago were all hidden, and removing the timestamp from the newest one made all five show. ESPN does leave the timestamp out: 4 of the 1,865 plays in `tests/fixtures.json` have none, including a strip-sack fumble, a fumble recovery and a defensive two-point return, exactly the plays that matter most. Fix: when there is no timestamp, use the time the page received the play (`seen`) instead of 0. Add a case to `tests/delay.js`.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 3. "Final" in the game view relies on ESPN sending an "End of Game" entry
- Severity: risk
- Where: render.js `render` (`S.state==="post"&&allShown`), used by stats.js `renderStats` (final box score) and by the score bug; the state comes from core.js `poll`
- What: The game view shows "Final", "Game over. Everything is shown.", the final box score and hides the timeouts as soon as ESPN says the game is over and every play in the feed is showing. Nothing checks *when* the game ended. This only holds the delay because ESPN usually adds an "End of Game" entry, which is held back like a play. If ESPN flips the game to over before that entry arrives, or never sends it, "Final" appears right after the last kneel-down or the last tie-game play is shown. That is up to one delay early, which breaks "Final is only shown once the stream has reached the end" (Checked by: by eye only). Fix: note when the page first saw the game as over and also require that moment to be one delay old. Add a check to `tests/delay.js`.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 4. The 3D chart's version number is in main.js, not index.html
- Severity: tidy
- Where: main.js startup (`ld("chart3d.js?v=38g", ...)`)
- What: CLAUDE.md and the reviewer both say to bump `?v=` in index.html for every changed JS file. chart3d.js is the one file loaded from main.js, so a change to it that follows the rule without bumping here leaves phones running the cached old 3D chart against new drivecore.js. Either load chart3d.js from index.html like the others, or add one line to CLAUDE.md that its number lives in main.js.
- Outcome: kept on purpose; the project guide says chart3d.js's version number lives in main.js and to bump main.js's too (checked 8 Dec 2026)

### 5. Leftover unused pattern and a comment that has drifted from its code
- Severity: tidy
- Where: feed.js `NOYARD` and the comment above `ballAfter`
- What: `NOYARD` is defined and never used. The comment "Timeouts, quarter breaks and warnings: listed, but not plays." sits above `ballAfter` but describes `isNonPlay` further down. Delete `NOYARD` and move the comment next to `isNonPlay`.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 6. The delay rule is written in several places, mixed in with feed parsing
- Severity: craft
- Where: feed.js `playTime`, `visibleIds`, `delayedState`, `checkFinal`, `lagEst` use; live.js `liveTick` (`playTime(P)+S.delay*1000`); core.js `pruneSnaps`; stats.js `renderStats` (snapshot cut)
- What: The page's most important rule is "due = when it happened or arrived, plus lag, plus delay". It is worked out separately in at least five places. `wallclock + lagEst()` appears three times with small differences (`playTime` falls back to 0 with no timestamp, `delayedState` and `checkFinal` skip such plays), and that difference is where finding 2 comes from. These functions sit in a 460-line file that is mostly play-text parsing and chart rows. `visibleIds` also quietly writes `S.shownAt` as a side effect, which is easy to miss. A future fix to one copy will miss the others.
- Suggestion: Move the delay functions (`playTime`, `visibleIds`, `delayedState`, `earlyOf`/`fetchEarly`, `checkFinal`/`finalSafe`, `lagEst`, `pruneSnaps`) into a small `delay.js` loaded before render.js. Give them one helper, e.g. `dueAt(p)` / `happenedBy(wallclock)`, that live.js and stats.js also use. Update the code map. `tests/delay.js` then covers one place.
- Size: medium
- Outcome: backlog M-001

### 7. "Is this a timeout / kick / scoring play" is decided by several different regex lists
- Severity: craft
- Where: feed.js `isNonPlay`, `isOfficialTO`, `ballAfter`, `isKick`, `endOf`, `latestDrive` (`plainPlay`, `offTD`), `scoreLabel`
- What: Each function has its own list of type and text words for the same questions (non-play, kick, touchdown, penalty, two-point try), and the lists already differ, e.g. `ballAfter` knows "halftime" and `isNonPlay` doesn't. Structured fields that are already in the feed (`p.penalty.status.slug`, `p.isPenalty`, `p.isTurnover`, `p.scoringPlay`) are used only here and there. Every new ESPN wording means finding and changing several lists, and missing one gives labels that disagree.
- Suggestion: One small classifier, `playKind(p)` in feed.js, returning flags (nonPlay, kick, punt, fg, td, penalty, nullified, try) built once from the structured fields first and the text second. The other functions read the flags. Do it behind the play check (0 differences).
- Size: medium
- Outcome: backlog M-002

### 8. Very dense lines and unexplained numbers in the hardest logic
- Severity: craft
- Where: feed.js `latestDrive` (the added-on penalty condition, which also assigns `am[3]` inside the `if`), `fumbleRows`, `teamColors` (`edge` used inside `pick` before its `var` line); core.js `poll` (30000, 180, 25, 2500/6000/120000/60000/15000); live.js `liveTick` (400, 6000, 1800, +50, −30)
- What: The most fragile parsing is written as single lines of 200+ characters with assignments hidden in conditions, and the timing numbers that decide when things show carry no word of explanation. The next agent has to reverse-engineer them before changing anything, which is how spoiler regressions get in.
- Suggestion: Pull the added-on penalty into a named helper (`addOnPenalty(ptx,s,e,A)`) with its conditions on separate lines. Declare `edge` before `pick`. Name the timing numbers as constants with a short comment each (`CATCHUP_GAP_MS`, `LIVE_PREP_MS` and so on).
- Size: small
- Outcome: backlog M-003

### 9. Work repeated every second, and box scores kept on every poll
- Severity: craft
- Where: main.js `setInterval(render,1000)` → render.js `render` → feed.js `visibleIds`, `latestDrive`, `teamColors` (twice); core.js `poll` / `pruneSnaps`
- What: Every second, even when nothing changed, the page re-sorts all plays, runs `driveState` (and its text regexes) over every drive, rebuilds the chart rows of the current drive and recomputes team colours with colour-space maths. Separately, a full box score is kept from every 6-second poll for the whole delay. At the 15-minute maximum that is about 160 copies. On an older phone over a long game this costs battery and memory for no visible gain.
- Suggestion: Cache `latestDrive` and `teamColors` on `S.sumVer + V.last + S.chartDrive` (and on the colour scheme), recomputing only when that key changes. In `poll`, store a snapshot only when the box score differs from the previous one (compare `JSON.stringify` or a cheap key).
- Size: small
- Outcome: backlog M-004

### 10. `T.mine` / `T.opp` always mean away / home
- Severity: craft
- Where: feed.js `teamsOf`; stats.js `renderStats` (`segMine`/`segOpp`, `T[S.statTab]`)
- What: The names suggest "the user's team" and "the opponent", but `mine` is always the away team and `opp` the home team, whatever the user follows. Someone adding favourite-team behaviour will very likely trust the names and get it backwards.
- Suggestion: Rename the stats tabs' keys to `away`/`home` (`S.statTab` values, button ids) and drop `T.mine`/`T.opp`, or add a one-line comment at `teamsOf` until then.
- Size: small
- Outcome: backlog M-005

### 11. The drives-to-plays flattening is written out again in the simulation
- Severity: craft
- Where: core.js `simView` (twice), versus feed.js `drivesOf` / `allPlays`
- What: `simView` builds the drive list (`previous` plus `current`) inline twice instead of using `drivesOf`, so it skips the duplicate-drive removal the live path has. A third copy of the same idea means a future change to how drives are read (for example, a new ESPN field) has to be made in three places, or the simulation stops matching live.
- Suggestion: Use `drivesOf(full)` / `drivesOf(src)` in `simView`.
- Size: small
- Outcome: backlog M-006
