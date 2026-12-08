# Review

Reviewed: 2026-11-29 · 16 files · The checks have real blind spots: two spoilers and too-small tap targets get past them today; close the gaps before trusting a green gate

## Findings

### 1. A play with no time stamp is shown straight away when a game is opened
- Severity: bug
- Where: feed.js `playTime` (not covered by tests/delay.js)
- What: When a game is opened while it's already under way, each play is timed from its ESPN time stamp (`wallclock`). If that stamp is missing, `playTime` returns 0, which means "very old", so the play counts as due. Because `visibleIds` shows everything up to the last due play, the page also shows every play before it, including ones newer than the delay. Tried in a copy: with the newest play 5 s old and no stamp, and a 45 s delay, the page showed it and the play before it. This happens in real data: 4 of the 1,865 fixture plays have no stamp, and they are big plays (a strip-sack fumble, a defensive two-point return, a fumble recovery). Those are exactly the plays a spoiler would give away. The delay check has no case for a missing stamp.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 2. The game list says "Final" before the stream reaches the end
- Severity: bug
- Where: games.js `lsView` / `gameRow`; tests/delay.js check 6
- What: When the game list opens with no saved history (first open, or more than delay + 2 min since the last visit), `lsView` uses the first scoreboard it gets. A game that ended 10 s ago then shows "Final" at once, and its final score too if scores are on. "Final" shows even with scores off. The spec says Final shows only once the game ended at least one delay ago, in the game list as well. The list never calls `checkFinal`/`finalSafe`; only the ticker does. Delay check 6 says it covers "the game list's saved scoreboards", but it only tests `checkFinal` on its own. It passes while the list spoils.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 3. Sheet "Done" buttons and the Sounds switch are under 44 px
- Severity: bug
- Where: index.html CSS (`#weekDone`, `#sheetDone`, `#favDone`, `#teamDone`, `#sounds`)
- What: All four "Done" buttons are 40 px tall and the Sounds switch is 32 px, in light and dark. That breaks "Every tap target SHALL be at least 44 px". The UI check doesn't flag them because of finding 4. I found them by running the check with that blind spot removed.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 4. The UI check doesn't look inside sheets, the ticker or below the first screen
- Severity: risk
- Where: tests/ui.js `FLAGS` (`scroller`, `shown`)
- What: Every check skips any element inside a parent whose `overflow-x` is `auto`. `.sheet` sets `overflow-y:auto`, and browsers then also compute `overflow-x` as `auto`. So every control in Settings, the week picker, Your teams and Teams is skipped, along with the ticker row (`.tkrow`) and the drive list (`.dlist`). Skipped means no tap-size, edge-distance, native-look or too-wide checks. Tried in a copy: setting every sheet button and select to 20 px tall with the browser's native look, and ticker chips to 20 px, still gave "20 screens · 0 flags". The screenshot shows the double arrows plainly. On top of that, `shown` only counts what's inside the first 844 px, so anything further down a screen or sheet is never checked. Four visual-style requirements say "Checked by: UI check" and partly aren't checked. Only the width check needs the horizontal-scroller exemption, and only for real horizontal scrollers (`.tkrow`, `.scroll`). The control checks shouldn't skip anything, and the sheets should be scrolled so their lower parts get checked too.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 5. The delay check tests building blocks, not what the user sees
- Severity: risk
- Where: tests/delay.js `checks`
- What: These checks pass while the page could be spoiling:
  - Check 3 ("45 s delay + 20 s feed lag"): its play happened 30 s ago, so the 45 s delay hides it with or without the lag. With the lag set to 0 in a copy, it still passed. A play 55 s old (hidden only because of the lag) and one 70 s old (shown) would actually test the lag.
  - Check 4 only covers "no stats old enough yet". It never checks that the page picks the older stats snapshot over the newest one.
  - Check 5 calls `isDue` directly. If the dock, alerts or sounds stopped calling it, the check would still pass.
  - Nothing covers the score header or the game list's live scores right after opening (`delayedState`/`earlyOf`, `lsView`, `dispGames`).

  The spec's scenario says a not-yet-due play's "drive result and its score change are not shown anywhere", but the check only looks at `visibleIds`. Findings 1 and 2 got past it for this reason.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 6. A page error never fails a check
- Severity: risk
- Where: tests/run.js, delay.js, rules.js, ui.js (`pageerror` handlers); scripts/golive.sh
- What: Every check prints "PAGE ERROR …" and still passes. In a copy I made main.js throw at the end: delay, rules and play checks all passed (exit code 0). golive.sh only shows the pass/fail summary lines, so the error never reaches whoever runs the gate. The UI check only fails if the error removes a button it clicks. An error that stops a later part of the page, such as the poll loop, a listener or the ticker, would go live on a green gate.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 7. A bad roster download goes live without any check
- Severity: risk
- Where: scripts/players.py `main`; .github/workflows/checks.yml `paths-ignore`
- What: `players.py` replaces players.json with whatever the download holds. If the file is short or empty (for example the new season's file in March, before it fills up), every photo and number plate disappears. `crews.py` has a "no games parsed, keep the old file" guard; `players.py` has none. The checks also skip roster and crew commits, so nothing ever tests the page with the new roster. The bot's daily commit also has no check status at all, which makes the gate's "green on the latest commit" step impossible to read when that commit is the latest. A minimum player count (keep the old file below it) would cover the first part.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 8. Play-check bookkeeping can lose or skip examples
- Severity: tidy
- Where: tests/run.js main block; tests/build_fixtures.py `synth`
- What:
  - `--accept` with a type filter (for example `node tests/run.js fg_ --accept`) replaces golden.json with only those types.
  - If golden.json is missing, the run saves a new one and passes, even with `--strict`, so CI stays green.
  - Golden entries for examples that no longer exist are never reported.
  - The key `fg_blocked_ret#0` is used twice: once by a real example (this season has one now) and once by the synthetic one. The synthetic result overwrites the real one, so the real blocked-and-returned field goal is never compared (320 fixtures, 319 golden entries).

  Fixes: accept only on a full run, fail `--strict` when golden is missing, report stale keys, and skip a synthetic case when its type already has real examples.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 9. Go-live scripts misreport in edge cases
- Severity: tidy
- Where: scripts/golive.sh summary; scripts/backlog.py; scripts/finish.sh
- What:
  - golive.sh reads the play-check counts from the last line of output. When there are errors, that line is an "ERROR …" line, so the counts are missing exactly when they matter.
  - backlog.py marks craft findings as "backlog M-NNN" even when it couldn't add them, because backlog.md has no "## Done" heading and the replace quietly does nothing. The findings are then lost. It also drops any line of a finding that doesn't start with "- ".
  - finish.sh finds the titles of open findings with `grep -B4`, which misses the title when "What" runs over more than one line.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 10. The lab gets only a syntax check
- Severity: tidy
- Where: .github/workflows/checks.yml
- What: The lab is a public page the owner can use on game day, but CI runs no delay check on it, so a spoiler in the lab wouldn't be caught. Adding `if [ -d lab ]; then node tests/delay.js lab; fi` costs about 5 s. (A plain `[ -d lab ] && …` would fail the step when there is no lab.)
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 11. Leftovers in the scripts
- Severity: tidy
- Where: tests/build_fixtures.py; scripts/crews.py `parse`; scripts/players.py `main`
- What:
  - build_fixtures.py: `exs` and `seen_dir` are worked out but never used. The loop goes through `t['examples']`, so the intended spread across both teams never happens. `i` is unused too.
  - crews.py: `network.replace("FOX", "FOX")` does nothing.
  - players.py writes `players.json` to whatever folder it is run from, while crews.py writes next to the script. Run from anywhere but the repo root, it leaves the real file unchanged.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 12. Shared files are found by two different methods
- Severity: craft
- Where: scripts/beta.sh, scripts/from-beta.sh; players.js `SRC`
- What: crews.json and the two sounds reach the beta and lab copies through `sed` rewrites. Those must match the exact spelling `fetch("…")` and be mirrored in two scripts. players.json is found at run time from the address instead. A new shared file, or a fetch written with single quotes, would quietly 404 on beta and lab. from-beta.sh also leaves behind a root JS file that was deleted on beta.
- Suggestion: Add one helper in core.js, for example `rootUrl(name)`, using players.js's check, and use it for every shared file. Then drop the `sed` rewrites so beta.sh and from-beta.sh only copy files and change the title.
- Size: small
- Outcome: backlog M-026

### 13. The four checks each repeat the same browser setup
- Severity: craft
- Where: tests/run.js, delay.js, rules.js, ui.js
- What: Each check has its own copy of the playwright lookup, the ESPN/cdnjs/font stand-ins, the page wait and the pass/fail printing, and the copies have drifted. run.js and ui.js serve real three.js, delay and rules stub it out, and ui.js lets fonts reach the network. Fixes like finding 6 have to be made four times. ui.js also waits fixed times (2.5 s, 5 s) instead of waiting for the page, which can be flaky on a slow CI machine.
- Suggestion: Move the setup into `tests/lib.js` (launch, stand-ins, page errors, printing results) and have each check call it. In ui.js, wait for a selector instead of fixed times.
- Size: small
- Outcome: backlog M-027
