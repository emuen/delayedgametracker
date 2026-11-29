# Review

Reviewed: 2026-11-29 · 17 files · Not ready: the game view asks ESPN for the game nonstop (hundreds of times a second); the rest of the restructuring matches production

## Findings

### 1. Game view polls ESPN hundreds of times a second
- Severity: bug
- Where: core.js `POLL_MS` / `pollWait()`, alerts.js `POLL_MS` (top of file)
- What: Both files now declare a global `var POLL_MS`. All page scripts share one global scope, and alerts.js loads after core.js, so the ticker's `POLL_MS=15000` (a number) replaces core.js's table `{live:6000, ...}`. `pollWait()` then returns `undefined` for every state, so `setTimeout(poll, undefined)` fires again straight away. Measured in the browser against the local server: 1004 summary downloads in 3 seconds with a game open; `S.nextPollAt` turns into `NaN`, so when offline the status reads "Offline · retrying in NaNs", and the retry loop spins just as fast. For the user this means battery and data drain, a hot phone, and a real chance that ESPN throttles or blocks the phone during a game, which would stop the feed. Nothing is spoiled (plays are still timed from when they first arrive). It is already live on beta and in lab/, and none of the checks count polls, so they all pass. Fix: rename one of them (for example the ticker's to `DOCK_POLL_MS`) in the root files, beta and lab, and add a check that the game view makes no more than about one summary request per few seconds (tests/delay.js or ui.js can count the ESPN `summary` requests the stand-in serves).
- Outcome: fixed on beta and lab. alerts.js's setting is now `DOCK_POLL_MS`. New load check (tests/load.js, in golive.sh and GitHub) fails on duplicate global names and counts ESPN requests with a live game open and offline; it catches this bug (489 summary requests and 2036 offline tries in 4 s before the fix, 1 and 0 after).

### 2. The two-initial name fix has no test
- Severity: tidy
- Where: tests/rules.js (PlayText.nameKeys, chartspec.js playersOf / rosterLoad)
- What: The proposal says a rules check for "J.McCarthy" / "C.J. Stroud" / "K.Walker III" getting their plate and photo was "ready but held back until go-live". It isn't in tests/rules.js or anywhere else in the repo, so this owner-reported bug could come back without any check failing. Add it now, since production gets the fix with this go-live.
- Outcome: fixed. Rules checks for J.J. McCarthy (roster keys, "J.McCarthy" and "J.J. McCarthy" in play text) and K.Walker III; the full "J.J. McCarthy" form in play text wasn't recognised and now is.

### 3. lab/ is out of step with beta
- Severity: tidy
- Where: lab/playtext.js, lab/chartspec.js (and lab/core.js + lab/alerts.js for finding 1)
- What: The lab has the restructuring but not the two-initial / suffix name fix (`nameKeys`), so plates and photos for J.McCarthy and the others are still missing there. It also has the polling bug from finding 1. Copy both fixes into lab/ (or reset it with `./scripts/lab.sh` if the experiment is finished).
- Outcome: fixed. lab/ reset to beta (identical except its title).

### 4. Generic constant names in the shared global scope
- Severity: craft
- Where: alerts.js (`POLL_MS`, `TICK_MS`, `HOLD_BEFORE_MS`, `HOLD_AFTER_MS`, `FLASH_MS`, `KEEP_SNAPS_MS`, ...), core.js (`POLL_MS`, `CATCHUP_GAP_MS`), live.js (`LIVE_*`), games.js (`LIST_*`, `SPAN_*`, `LONG_AGO`)
- What: The maintenance pass gave magic numbers names, which helps, but most of them are top-level globals in files that share one scope. Unprefixed names like `POLL_MS` and `TICK_MS` will clash again (finding 1 is the first clash), and nothing warns when they do: the later file silently wins.
- Suggestion: Give each file's constants its own prefix (alerts.js already almost has one: `DOCK_`/`DG_`), or group them in one object per file (`var DOCK_MS={poll:15000,tick:1000,...}`, as core.js's table does). Also add a duplicate-global guard to the checks: a few lines in tests/rules.js that list every file's top-level `var`/`function` names and fail on any name declared twice.
- Size: small
- Outcome: backlog M-035

### 5. Dark mode checked three different ways
- Severity: craft
- Where: drivecore.js `dark()` (DARKQ), feed.js `surfaceRgb()`, render.js `isDark()`
- What: Each file asks the browser about dark mode in its own way, and feed.js still hard-codes the surface colours ([42,48,57] / white), while the charts now read the guide's tokens. A colour or mode change has to be found in three places, and the score-badge cache key (render.js `isDark`) could drift from what the colour picker (feed.js) actually used.
- Suggestion: Use `DriveCore.dark()` in feed.js and render.js (drivecore.js loads first) and remove `isDark()`. Optionally take the surface colour from the same token reader drivecore.js uses for `pal()`.
- Size: small
- Outcome: backlog M-036
