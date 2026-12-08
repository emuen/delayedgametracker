# Review

Reviewed: 2026-11-29 · 2 files · Mostly sound, but the game list can show "Final" before the delay, and two UI rules are broken; fix the 3 bugs first.

## Findings

### 1. The game list can show "Final" (and the final score) before your delay
- Severity: bug
- Where: games.js `lsView`, `gameRow`, `renderList`
- What: When none of the scoreboards the list has collected is a full delay old yet (just opened the page, just raised the delay, or a game the oldest snapshot doesn't include), `lsView` trusts the oldest snapshot. If that snapshot already says "post", the game shows "Final", moves to the "Finished" section, and with "Show scores" on also shows the final score straight away. Example: delay 45 s, the user opens the list 15 s after a game (maybe their own game in overtime) ends. They see "Final" and the result 30 s before their stream does. This breaks the delay-and-spoilers rule "Final only once the game ended at least one delay ago, in the game list". The ticker already guards against this with `finalSafe`/`checkFinal` (feed.js), but the game list doesn't use them. The delay check only tests `checkFinal`, so it can't catch this.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 2. Dark mode: the chosen week has no plate and no outline in the week picker
- Severity: bug
- Where: index.html CSS `.wtile.on`
- What: `.wtile.on` sets background and border colour to `var(--plate)`, which is `transparent` in dark mode. So in dark mode the chosen week is a tile with no fill and no border, which looks weaker than the other tiles. It also overrides the `.now` outline, so in the default case (chosen week = this week) the outline disappears as well. Measured in Chromium: background and border both `rgba(0,0,0,0)`. The spec asks for this week outlined and the chosen week as a dark plate; in dark mode plates should use `--plate-border`.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 3. Several tap targets are under 44 px, and the UI check can't see the ones in sheets
- Severity: bug
- Where: index.html CSS `.sheethead button` (Done in every sheet, 40 px, measured), `.more>summary` ("Show all team stats", 40 px), `.tvsync` ("Just happened on TV", 36 px), `.simbar a` (about 22 px; simulation only)
- What: These break the visual-style rule that every tap target is at least 44 px. The UI check reported 0 flags because sheets have `overflow-y:auto`. The browser then treats them as scrolling areas sideways too, so `tests/ui.js` skips every control inside a sheet (its `scroller()` test checks `overflowX`).
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 4. Hiding a finished game's result from the win-loss record depends on ESPN's update timing
- Severity: risk
- Where: games.js `recordOf`
- What: With scores hidden, a finished game's record is shown "minus this result". That assumes ESPN updates the record at the same moment the status becomes "post". If ESPN updates the record a little later, the page takes one off a record that hasn't changed yet. A user who knows the team was 5-3 then sees 4-3 and can tell which side won, which is a spoiler. I can't confirm ESPN's timing from the sandbox. A scrape around a game's end would settle it. A safer rule would compare the record with the previous week's, instead of always subtracting.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 5. Back from a game, the list shows the scoreboard from when you left it, for a full delay
- Severity: risk
- Where: games.js `lsKeep`, `lsView`
- What: The list stops collecting scoreboards while a game is open but keeps the old ones in memory. When the user returns after, say, two hours, the newest scoreboard that is "at least one delay old" is the one from two hours ago. For one delay length (up to 15 minutes), the list shows old clocks and scores and calls finished games live. A reload already drops collected scoreboards older than the delay plus 2 minutes. Applying the same rule here (or when the next scoreboard arrives) would fix it, once finding 1 is fixed so the "nothing is old enough yet" path is safe.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 6. Changing weeks can show an old or wrong error
- Severity: tidy
- Where: games.js `loadWeek` (`catch`), `route`
- What: `route` clears `LS.data` on a week change but not `LS.err`, so the new week opens on the previous error instead of "Loading games…". A slow failed request for the week the user just left also sets `LS.err` (unlike a success, it is not checked against the week asked for). The new week then shows "Couldn't load games" until its own answer arrives.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 7. Cancelled games show "Final", and "TBD" is decided two different ways
- Severity: tidy
- Where: games.js `gameRow`, `renderList`
- What: ESPN marks a cancelled game as state "post". The list shows it as "Final" under "Finished", with 0–0 plates when scores are on. Only pre-game statuses get the special label. Separately, the card shows "TBD" when ESPN's status text says TBD, but the day heading only checks `timeValid`. So such a game can sit under a real date heading with "TBD" as its time.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 8. Dark mode uses colours from before the slate look
- Severity: tidy
- Where: index.html `.switch[aria-checked="true"]::after`; games.js `teamStyle`
- What: A switch that is on has a white knob (`#fff`) on a `--fg` track, and `--fg` is #eef1f4 in dark mode, so the knob almost disappears ("Show scores", "Sounds", "Keep screen on"). `teamStyle` checks team colours for contrast against an old dark surface (`[24,32,28]`, a near-black green) instead of the current slate (#2a3039, which feed.js already uses). So the game list and teams sheets can pick a team colour that is too dark on the real background.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 9. Leftovers
- Severity: tidy
- Where: games.js `evNets` (unused; the spec says no TV network) and the extra indentation in `route`; index.html CSS `.field` rules (no such element), the `.sit` block (always hidden, but render.js still fills `#sit` on every render), `.day .dd`, `.chip.on`, and the layout comment at the top of the CSS (still describes down and distance in the score bar and game info near the top)
- What: Dead code and an outdated comment mislead the next person who reads them.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 10. The game list's delay logic can't be tested, and isn't
- Severity: craft
- Where: games.js `lsView`, `recordOf`, `gameRow`
- What: The list's spoiler decisions (which snapshot counts, when "Final" may show, when a score shows, when the record is adjusted) read globals (`LS`, `S`, `Date.now`, `earlyOf`) and are mixed with HTML building. The delay check has no game-list cases, and the spec says "by eye". That is how finding 1 got through.
- Suggestion: Pull the decision into one pure function, e.g. `listState(snapshots, liveEvent, early, finalOk, now, delay)`, which returns status, scores, clock and whether to show them. Add delay.js cases: just opened with a game that just ended, delay raised, back after a long gap.
- Size: medium
- Outcome: backlog M-021

### 11. The same logic written more than once
- Severity: craft
- Where: games.js `teamStyle` (a copy of feed.js's team-colour picker), `favsDraw`/`teamsDraw` (same division grid), the scrim click and Escape handlers (same "close the top sheet" chain), `lsKeep`/`lsView` (same score extraction), the week index lookup in `wkPrev`/`wkNext`/`renderList`; team lists in three files (`NAMES` here, `DIVS` in alerts.js, `COLORS` in feed.js) plus a hard-coded 32 in `teamSum`
- What: Copies drift: finding 8's stale dark surface comes from exactly this. A change to sheet stacking or team data needs edits in several places.
- Suggestion: Use feed.js's colour picker in the game list, add one `closeTopSheet()`, one `teamGrid(render)`, one `snapOf(e)` and `weekIndex(w)`, and derive the team count from `NAMES`.
- Size: small
- Outcome: backlog M-022

### 12. Settings code reaches into the alerts module's internals
- Severity: craft
- Where: games.js `dongMode` onchange (clears `DG.queue`, `DG.pending`, `DG.flash`), `teamsSet` and `teamReset` (set `DG.dockHtml`); the game view's `retry` button handler also lives here
- What: A change to how alerts store their queue can silently break the settings sheet, and nothing in alerts.js shows these outside writers.
- Suggestion: Add one alerts.js function (e.g. `dongSettingsChanged()`) that games.js calls; move the retry handler next to `poll` or `render`.
- Size: small
- Outcome: backlog M-023

### 13. Hard-to-read dense lines and unexplained numbers
- Severity: craft
- Where: games.js settings IIFEs (lines 76–79), `gameRow`'s inner `tr()`, the `favList`/`teamList` click handlers, `chips`; numbers such as 1.8 (contrast), 120000 / 864e5 / 15000 / 30000 (timings) without a name or comment
- What: Whole features sit on one line, so a wrong condition is easy to miss and diffs are hard to read.
- Suggestion: Split these into a few lines each and name the timings (e.g. `KEEP_EXTRA = 2*60*1000`) next to the existing comments. Behaviour must not change.
- Size: small
- Outcome: backlog M-024

### 14. The week picker fires about 20 requests at once
- Severity: craft
- Where: games.js `spansLoad`
- What: The first time the picker opens, it fetches every week's scoreboard at the same moment, on phone data. Reopening the picker before those answers arrive sends them all again, because requests in flight aren't remembered.
- Suggestion: Mark weeks in flight and fetch a few at a time (or one after another), the chosen week's neighbours first.
- Size: small
- Outcome: backlog M-025
