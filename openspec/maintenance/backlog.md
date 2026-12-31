# Maintenance backlog

Craft findings from code reviews: the code works, but is harder to maintain than it should be. One item never blocks a go-live; more than ten waiting do, unless the owner says not now. Work through them as beta changes (see harness/guide/maintenance.md); behaviour must not change.

Newest items are added at the end of "Open". Items marked "(on beta)" are done on beta and move to "Done" when they go live. When an item is done, move it to "Done" with the date and the release it went live in.

## Open

### M-035 Generic constant names in the shared global scope (on beta)
- Where: alerts.js (`POLL_MS`, `TICK_MS`, `HOLD_BEFORE_MS`, `HOLD_AFTER_MS`, `FLASH_MS`, `KEEP_SNAPS_MS`, ...), core.js (`POLL_MS`, `CATCHUP_GAP_MS`), live.js (`LIVE_*`), games.js (`LIST_*`, `SPAN_*`, `LONG_AGO`)
- What: The maintenance pass gave magic numbers names, which helps, but most of them are top-level globals in files that share one scope. Unprefixed names like `POLL_MS` and `TICK_MS` will clash again (finding 1 is the first clash), and nothing warns when they do: the later file silently wins.
- Suggestion: Give each file's constants its own prefix (alerts.js already almost has one: `DOCK_`/`DG_`), or group them in one object per file (`var DOCK_MS={poll:15000,tick:1000,...}`, as core.js's table does). Also add a duplicate-global guard to the checks: a few lines in tests/rules.js that list every file's top-level `var`/`function` names and fail on any name declared twice.
- Size: small
- From: go-live maintenance-1 (review)

### M-036 Dark mode checked three different ways
- Where: drivecore.js `dark()` (DARKQ), feed.js `surfaceRgb()`, render.js `isDark()`
- What: Each file asks the browser about dark mode in its own way, and feed.js still hard-codes the surface colours ([42,48,57] / white), while the charts now read the guide's tokens. A colour or mode change has to be found in three places, and the score-badge cache key (render.js `isDark`) could drift from what the colour picker (feed.js) actually used.
- Suggestion: Use `DriveCore.dark()` in feed.js and render.js (drivecore.js loads first) and remove `isDark()`. Optionally take the surface colour from the same token reader drivecore.js uses for `pal()`.
- Size: small
- From: go-live maintenance-1 (review)

### M-037 A name suffix is also read as a second name (on beta)
- Where: playtext.js `namesIn`
- What: "Kenneth Walker III up the middle" gives two names: "Kenneth Walker III" and a stray "Walker III" (key `wiii`). Harmless today, because no roster entry has that key, but a future lookup by surname could pick it up. Shown as a TODO in the unit check.
- Suggestion: Skip a match that starts inside a name already found. Remove `todo` from the test in tests/unit.js once fixed.
- Size: small
- From: unit check, 30 Nov 2026

### M-038 The feed health rule is untested and tied to core.js globals
- Where: core.js, `feedHealth`, `feedFails`, `lastNewPlayAt`
- What: the fail count, the stall timer and the excluded game states sit in module globals and are reset from inside `poll`'s long reset line. None of it is unit tested, which is how finding 1 got through. Every future change to the thresholds or states has to be checked by hand.
- Suggestion: split out a pure `feedVerdict(mem, ok, err, fresh, status, now)` that returns the problem to report (or null) and updates `mem`. Put it where tests/unit.js already loads (feed.js), and keep the `Monitor.problem` call in core.js. Test: three failures, offline resets, pre-game then first "in" poll, halftime, stall at exactly 20 minutes.
- Size: small
- From: go-live safety-net (review)

### M-039 Reporting side effect inside a feed-reading function
- Where: feed.js, `driveState`
- What: `driveState` reads the feed and is called on every render and from the ticker's scoring stories (alerts.js through `latestDrive`). Since this release it also sends reports. From the ticker, a problem in another game is tagged with the main game's id, and the unit tests have to work around the global. Readers don't expect a label helper to talk to Sentry.
- Suggestion: have `driveState` return a flag (e.g. `unknown:true`), and let render.js, which handles the main game only, call `Monitor.problem`.
- Size: small
- From: go-live safety-net (review)

### M-040 The safe-text allowlist is one long, growing regex (on beta)
- Where: monitor.js, `MON_SAFE_TEXT` / `clean`
- What: about 20 browser-message families sit on one line, so it is hard to see what is allowed or to add a family safely. The page's own messages ("3D context lost" from chart3d.js) match none of them, so the "chart-3d-failed" reports say "text withheld" and lose their most useful detail.
- Suggestion: make it an array of short patterns, one per line with a word on each family, joined once. Allow the page's own fixed messages through a small list (or a prefix the page uses when it throws).
- Size: small
- From: go-live safety-net (review)

### M-041 Rebuilding Sentry's bundle doesn't reach phones that already cached it
- Where: scripts/sentry-bundle.sh; monitor.js `start` (`vendor-sentry.js?v=1`)
- What: the bundle's cache-buster sits in monitor.js, and the script that rebuilds the bundle doesn't mention it. After an update, phones keep the old cached copy unless someone remembers to bump `?v=1` in monitor.js and then monitor.js's own `?v=` in index.html.
- Suggestion: have sentry-bundle.sh print that reminder, or write the version into monitor.js itself (`vendor-sentry.js?v=<sentry version>`).
- Note (28 Dec 2026): low value. GitHub Pages files are reused without asking for about 10 minutes only, so phones correct themselves. Do it the next time Sentry is updated.
- Size: small
- From: go-live safety-net (review)

### M-042 Failures caught and only written to the console (on beta)
- Where: drivecore.js `still`, chartspec.js, drivecard.js (replay, step render, lane hits), live.js, players.js (`flush`, `changed`), alerts.js (scoring drive), main.js
- What: ten `catch` blocks write the error with `console.log` and carry on. Nobody sees the console on a phone, so these failures never reach the owner; only some of them also call `Monitor.problem`. Found by the lint check (8 Dec 2026), which lists them as known problems.
- Suggestion: for each, decide: a quiet problem the owner should hear about gets `Monitor.problem(key, codes)`; the rest use `console.warn`. Then `node tests/lint.js --accept` to shrink the known list.
- Size: small
- From: lint check, 8 Dec 2026

### M-043 Unused leftovers found by the lint check (on beta)
- Where: chart2d.js (`CONE`, `u`), feed.js (`m` in the punt reader), chartspec.js (`los`), chat.js (`other`), chatui.js (`welcomeShown`, written but never read)
- What: names that are set and never used mislead the next reader.
- Suggestion: remove them (play, visual, UI checks show no change), then `node tests/lint.js --accept`.
- Size: small
- From: lint check, 8 Dec 2026

### M-044 State objects gain fields the code never declares
- Where: `LS` (games.js), chart specs and a few result objects (`S` and `DG` are done, on beta)
- What: about 230 of the type check's 256 known problems are one pattern: an object is created with some fields and others are added later. Typos are still caught as new problems, but correct use of such a field is reported in exactly the same way, so a session can waste time on it or accept a real mistake as known.
- Suggestion: only when a file is being changed anyway: list its fields where the object is created, then `node tests/types.js --accept`. New fields on `S` and `DG` are always declared there.
- Size: medium
- From: type check, 8 Dec 2026

### M-045 Tests that let planted bugs through (sabotage drill) (on beta)
- Where: tests/unit.js, for delay.js (`checkFinal`'s `ok`, `delayedState`, `fetchEarly`, `endedDue`, `earlyOf`) and playtext.js (`scrub`, `outcomeOf`, `driveStory`, `tally`, `scoreDetail`)
- What: the first drill (8 Dec 2026) caught 45% of the bugs planted in delay.js and 18% in playtext.js with the unit check alone. Some of these are covered by the browser checks, but a spoiler-rule gap found only in the browser is slower to pin down. Details: openspec/maintenance/drill.md.
- Suggestion: add unit tests function by function, delay.js first (Final and a game's early state guard spoilers), rerun the drill and note the new score. Aim for 80% on delay.js.
- Size: medium
- From: sabotage drill, 8 Dec 2026

### M-046 Colour roles are read from the page's CSS on every call, including every animation frame (on beta)
- Where: drivecore.js `role` (called in `drawFx`, `drawBanner`, the info box, line labels, the doink burst), chart2d.js/chart3d.js `K.role(...)`, feed.js `inkOn`, chartspec.js
- What: each `role()` call runs `getComputedStyle(document.documentElement).getPropertyValue(...)`. During the live animation that happens several times per frame, and `inkOn` does it for every team badge on each list redraw (every 5 s with scores on). That is extra work on a phone during the busiest moment. It also adds a hidden link from feed.js, which the new architecture rules count as pure logic, to the page's styles through DriveCore.
- Suggestion: resolve every role once per light/dark mode inside `makePal` (as the palette already does) and read the cached values (`pal().role[name]`); give `inkOn` its two inks as constants read once.
- Size: small
- From: go-live pregame-and-harness (review)

### M-047 pregame.js and teamcard.js re-implement helpers that already exist (on beta)
- Where: pregame.js (`esc`, `finalOk`, the event-state reading in `recordShows`, `sty`, the week key built again in `need` next to `weekKey`); teamcard.js (`esc`, `comp`, `stateOf`); stats.js and render.js (two more copies of the team-colour style attribute)
- What: the same ideas appear in different forms. Each module has its own `esc` that shadows core.js's (and doesn't escape `'`). `finalOk` copies `lsFinalOk`, which is a spoiler rule, so the copies could drift apart. Reading an event's state duplicates games.js `evComp`/`evState`. The `--tc/--tci/team-edge` style string is built four ways. A change to any of these rules has to be found and made in each place.
- Suggestion: use core.js `esc`, games.js `lsFinalOk`/`evComp`/`evState`, and call `weekKey(j)` in `need`; add one `teamCss(c)` helper next to `badgeColors` and use it in all four places.
- Size: small
- From: go-live pregame-and-harness (review)

### M-048 Team identity tables are spread across three files (on beta)
- Where: teamcard.js `IDS`/`ABS` (ESPN id ↔ code), games.js `NAMES` (code → name), pregame.js `ABS` (name → code, built lazily from `NAMES`)
- What: three lookups describe the same 32 teams in different files, and pregame.js reaches into TeamCard to turn standings ids into codes. A relocation or code change means editing several places, and a missed one silently breaks the spoiler match in finding 4.
- Suggestion: put the id column next to `NAMES` in games.js (one `TEAMS` table: code, id, name) and derive `idOf`/`abOf`/name lookups from it; drop pregame's name-based `abOf` fallback.
- Size: small
- From: go-live pregame-and-harness (review)

### M-049 The player-rank hold-back choice is buried in the drawing code (on beta)
- Where: pregame.js `keysHtml`
- What: Whether to show live ranks, ranks from before this week, or the "show once the games match your delay" note is decided inline while the HTML is built, so the unit check can't reach it. The spec's "Checked by: unit check" for "Player ranks never spoil" covers only `prePlayers`. The source choice is checked only by the UI check's single "game under way" screen. The live case, the missing-snapshot note and the fallback when the live list is unreadable have no test.
- Suggestion: Pull the choice into a pure `rankSource(oddsOk, ldData, preData, j)` that returns `{cols, old, wait}`, and add unit tests for oddsOk true and false, a missing live list and a missing snapshot.
- Size: small
- From: go-live pinned-chart-and-injuries (review)

### M-050 Building the injury button quietly updates the sheet's state
- Where: pregame.js `injButton`
- What: A function named for returning button HTML also stores the module-level `inj` snapshot and redraws the open sheet. The next reader won't expect `html()` to have side effects on another part of the page, and it makes the button harder to test. It also runs `injuriesOf` for both teams on every render, and again in `drawInj`.
- Suggestion: In `html()`, set the snapshot and redraw the open sheet in one explicit line or helper (`injSync(j,T,TC,kick)`). Leave `injButton` to return markup only.
- Size: small
- From: go-live pinned-chart-and-injuries (review)

### M-051 Unexplained numbers in the rank match and injury styling
- Where: pregame.js `playerRank` (`>=0.051`), `drawInj` (`INJ_ORDER.indexOf(p.status)<2` for the bold status), `leaderCols` (`k>=20`; also in scripts/ranks.js `players` and scripts/espn-shape.js)
- What: The reader has to guess that 0.051 means "ESPN rounds to one decimal". They also have to guess that `<2` means "Out and Doubtful are shown bold", which breaks silently if the order list is changed. The 20-name minimum is repeated in three files.
- Suggestion: Name them, each with a one-line reason (for example `RANK_MATCH_TOL`, `INJ_BOLD=["Out","Doubtful"]`, `LEADERS_MIN`), and say in ranks.js that its minimum must match pregame.js's.
- Size: small
- From: go-live pinned-chart-and-injuries (review)

### M-052 The pinned chart's logic is split across two files, with a misplaced comment (on beta)
- Where: render.js `chartPin` / `holdChartHeight`; main.js `pinCheck` and its scroll listener
- What: The "stuck" shadow is set in main.js on scroll, and render.js copies it over by reading the old DOM before replacing it. To understand the pin you need both files. `pinCheck` runs a query and two `getComputedStyle` calls on every scroll event. The comment for `holdChartHeight` ("A new chart picture takes a moment to decode…") sits above `chartPin` instead.
- Suggestion: Keep the pin's behaviour in one file (render.js, next to `chartPin`). Detect "stuck" with an IntersectionObserver on a 1 px sentinel above the pin, or cache the computed `top` once. Move the comment above `holdChartHeight`.
- Size: small
- From: go-live pinned-chart-and-injuries (review)

### M-053 Who scored is worked out separately for the chip and for the story
- Where: playtext.js, `SCORE_LINES`/`scoreDetail`, `driveStory` and `tally`
- What: Returns, laterals and safeties now share one function (`scorerOf`). Interceptions and fumble recoveries still have their own patterns in the chip and in the story, so they can drift apart.
- Suggestion: Move those two into `scorerOf` as well.
- Size: small
- From: go-live lighter-page-and-upkeep (review)

### M-054 Guards for a missing monitor.js are left over beside the new stand-in
- Where: core.js, feed.js, players.js, pregame.js, chatui.js (`typeof Monitor!=="undefined"`)
- What: core.js now always provides a `Monitor`, and the new calls rely on it, but seven older calls still check for it first. A reader can't tell which way is right.
- Suggestion: Remove the checks in the files loaded after core.js, and keep the one in drivecore.js, which loads before it. feed.js also runs alone in the unit check, so give the test page the same stand-in.
- Size: small
- From: go-live lighter-page-and-upkeep (review)

### M-055 A stand-in for the old reminder script
- Where: scripts/upkeep.js
- What: Production's reminder job still runs this file from beta until the switch to foundation's harness has gone live. After that nothing uses it.
- Suggestion: Delete it once the go-live with the new harness is merged.
- Size: small
- From: switch to foundation, 31 Dec 2026

## Done

### M-001 The delay rule is written in several places, mixed in with feed parsing (live 29 Nov 2026, release maintenance-1)
- Where: feed.js `playTime`, `visibleIds`, `delayedState`, `checkFinal`, `lagEst` use; live.js `liveTick` (`playTime(P)+S.delay*1000`); core.js `pruneSnaps`; stats.js `renderStats` (snapshot cut)
- What: The page's most important rule is "due = when it happened or arrived, plus lag, plus delay". It is worked out separately in at least five places. `wallclock + lagEst()` appears three times with small differences (`playTime` falls back to 0 with no timestamp, `delayedState` and `checkFinal` skip such plays), and that difference is where finding 2 comes from. These functions sit in a 460-line file that is mostly play-text parsing and chart rows. `visibleIds` also quietly writes `S.shownAt` as a side effect, which is easy to miss. A future fix to one copy will miss the others.
- Suggestion: Move the delay functions (`playTime`, `visibleIds`, `delayedState`, `earlyOf`/`fetchEarly`, `checkFinal`/`finalSafe`, `lagEst`, `pruneSnaps`) into a small `delay.js` loaded before render.js. Give them one helper, e.g. `dueAt(p)` / `happenedBy(wallclock)`, that live.js and stats.js also use. Update the code map. `tests/delay.js` then covers one place.
- Size: medium
- From: full review 29 Nov (data-and-delay)

### M-002 "Is this a timeout / kick / scoring play" is decided by several different regex lists (live 29 Nov 2026, release maintenance-1)
- Where: feed.js `isNonPlay`, `isOfficialTO`, `ballAfter`, `isKick`, `endOf`, `latestDrive` (`plainPlay`, `offTD`), `scoreLabel`
- What: Each function has its own list of type and text words for the same questions (non-play, kick, touchdown, penalty, two-point try), and the lists already differ, e.g. `ballAfter` knows "halftime" and `isNonPlay` doesn't. Structured fields that are already in the feed (`p.penalty.status.slug`, `p.isPenalty`, `p.isTurnover`, `p.scoringPlay`) are used only here and there. Every new ESPN wording means finding and changing several lists, and missing one gives labels that disagree.
- Suggestion: One small classifier, `playKind(p)` in feed.js, returning flags (nonPlay, kick, punt, fg, td, penalty, nullified, try) built once from the structured fields first and the text second. The other functions read the flags. Do it behind the play check (0 differences).
- Size: medium
- From: full review 29 Nov (data-and-delay)

### M-003 Very dense lines and unexplained numbers in the hardest logic (live 29 Nov 2026, release maintenance-1)
- Where: feed.js `latestDrive` (the added-on penalty condition, which also assigns `am[3]` inside the `if`), `fumbleRows`, `teamColors` (`edge` used inside `pick` before its `var` line); core.js `poll` (30000, 180, 25, 2500/6000/120000/60000/15000); live.js `liveTick` (400, 6000, 1800, +50, −30)
- What: The most fragile parsing is written as single lines of 200+ characters with assignments hidden in conditions, and the timing numbers that decide when things show carry no word of explanation. The next agent has to reverse-engineer them before changing anything, which is how spoiler regressions get in.
- Suggestion: Pull the added-on penalty into a named helper (`addOnPenalty(ptx,s,e,A)`) with its conditions on separate lines. Declare `edge` before `pick`. Name the timing numbers as constants with a short comment each (`CATCHUP_GAP_MS`, `LIVE_PREP_MS` and so on).
- Size: small
- From: full review 29 Nov (data-and-delay)

### M-004 Work repeated every second, and box scores kept on every poll (live 29 Nov 2026, release maintenance-1)
- Where: main.js `setInterval(render,1000)` → render.js `render` → feed.js `visibleIds`, `latestDrive`, `teamColors` (twice); core.js `poll` / `pruneSnaps`
- What: Every second, even when nothing changed, the page re-sorts all plays, runs `driveState` (and its text regexes) over every drive, rebuilds the chart rows of the current drive and recomputes team colours with colour-space maths. Separately, a full box score is kept from every 6-second poll for the whole delay. At the 15-minute maximum that is about 160 copies. On an older phone over a long game this costs battery and memory for no visible gain.
- Suggestion: Cache `latestDrive` and `teamColors` on `S.sumVer + V.last + S.chartDrive` (and on the colour scheme), recomputing only when that key changes. In `poll`, store a snapshot only when the box score differs from the previous one (compare `JSON.stringify` or a cheap key).
- Size: small
- From: full review 29 Nov (data-and-delay)

### M-005 `T.mine` / `T.opp` always mean away / home (live 29 Nov 2026, release maintenance-1)
- Where: feed.js `teamsOf`; stats.js `renderStats` (`segMine`/`segOpp`, `T[S.statTab]`)
- What: The names suggest "the user's team" and "the opponent", but `mine` is always the away team and `opp` the home team, whatever the user follows. Someone adding favourite-team behaviour will very likely trust the names and get it backwards.
- Suggestion: Rename the stats tabs' keys to `away`/`home` (`S.statTab` values, button ids) and drop `T.mine`/`T.opp`, or add a one-line comment at `teamsOf` until then.
- Size: small
- From: full review 29 Nov (data-and-delay)

### M-006 The drives-to-plays flattening is written out again in the simulation (live 29 Nov 2026, release maintenance-1)
- Where: core.js `simView` (twice), versus feed.js `drivesOf` / `allPlays`
- What: `simView` builds the drive list (`previous` plus `current`) inline twice instead of using `drivesOf`, so it skips the duplicate-drive removal the live path has. A third copy of the same idea means a future change to how drives are read (for example, a new ESPN field) has to be made in three places, or the simulation stops matching live.
- Suggestion: Use `drivesOf(full)` / `drivesOf(src)` in `simView`.
- Size: small
- From: full review 29 Nov (data-and-delay)

### M-007 Play-text clean-up is a long chain of dense patterns (live 29 Nov 2026, release maintenance-1)
- Where: chartspec.js `tidy`, `condense0`, `calloutOf` (the `pre` cut), `blockLine`, and the row loop in `fieldChart3D`
- What: Most of the info-box wording comes from about 40 chained text patterns, written on single lines hundreds of characters long, many matching fragile details of ESPN's wording ("pushed ob at", "impetus ends at"). Each new play type adds another special case, and it's hard to tell which pattern produced a given line or whether a new one breaks an old one. Only the play check's golden output protects it.
- Suggestion: Turn `tidy` into a named list of `[pattern, replacement, why]` entries applied in a loop, one per line with a short comment. Break `condense0` into one small function per play family (interception, blocked punt, field goal, kick, penalty) that returns its text or null. Add rules-check cases for the families that have none.
- Size: medium
- From: full review 29 Nov (drive-card-and-info-box)

### M-008 Info-box layout is tangled with drawing, so it can't be tested (live 29 Nov 2026, release maintenance-1)
- Where: drivecore.js `drawOverlay`
- What: One 110-line function picks the colours, matches names to plates, wraps the words, chooses which photo cards to show (the "only names on screen" spoiler rule), sizes the cards and draws everything. The card filter is a spoiler rule, but it can only be checked by eye, and the overflow in finding 1 went unnoticed for the same reason.
- Suggestion: Split it into a pure `boxLayout(callout, measure)` that returns head, rows, plates and cards, and a thin draw step. Then add a rules-check case that a player named only in the result gets no card during the snap text, and that nothing is wider than the box.
- Size: medium
- From: full review 29 Nov (drive-card-and-info-box)

### M-009 Player names are matched by plain text search in four places (live 29 Nov 2026, release maintenance-1)
- Where: chartspec.js `badgesFor`; drivecore.js `drawOverlay` (`pieces`, the card filter `PL`, the wrap guard with `\u0001`)
- What: `badgesFor` finds names with patterns, and then the drawing finds them again three separate ways with `indexOf` / `split`. A name contained in another ("J.Smith" inside "J.Smith-Njigba") gets its plate in the wrong place. Changing how names are found means changing four places in two files.
- Suggestion: Have one helper (in chartspec.js, next to `badgesFor`) split a line into text and plate pieces, matching whole words only. Use it for drawing, wrapping and the card filter.
- Size: small
- From: full review 29 Nov (drive-card-and-info-box)

### M-010 Info-box colours are hard-coded copies, partly from the old palette (live 29 Nov 2026, release maintenance-1)
- Where: drivecore.js `drawOverlay` (`DKM` branches, `TEXT`, head and note colours, card frame), drivecard.js `html` (inline `border-radius:6px`)
- What: The box uses literal colours (`#3c463f`, `#8b958e`, `#17201b`, `#8d96a1`, `#d7dce2`) that don't match the guide's tokens (ink `#161616`, muted `#615f59`, dark muted `#a4acb6`). The note uses `#a4acb6` in dark but `#8b958e` in light. The image corner is fixed at 6 px although dark mode uses 8 px. Any palette change has to be made by hand in several places, and `matchMedia` is asked again on every frame.
- Suggestion: Keep one small palette object in drivecore.js, read once from the CSS custom properties (`getComputedStyle`) and refreshed on the colour-scheme `change` event. Use `var(--rs)` for the image corner.
- Size: small
- From: full review 29 Nov (drive-card-and-info-box)

### M-011 Interception and spot patterns written several times (live 29 Nov 2026, release maintenance-1)
- Where: chartspec.js `fieldChart3D` (`SPX` and `SP` are the same pattern; the "INTERCEPTED by … at … for N yards" pattern appears in the row loop twice, in `prePlay`, and in `condense0`)
- What: The same ESPN wording is parsed four times, slightly differently each time, so the return yards on the chip and in the box can disagree when ESPN's wording changes.
- Suggestion: One `intOf(text)` helper that returns `{by, at, ret, td, touchback}`, used by the chip, the pre-play and the box text. Drop `SPX` in favour of `SP`.
- Size: small
- From: full review 29 Nov (drive-card-and-info-box)

### M-012 Building the chart description reaches into the page (live 29 Nov 2026, release maintenance-1)
- Where: chartspec.js `fieldChart3D` (reads `#drives` width and `window.innerWidth`, sets `S.engine`, `S.no3d`, `S.spec3d`, calls `rosterLoad`, which re-renders)
- What: The function that turns a drive into a description also measures the page, starts network fetches and changes global state, even when called with `specOnly` from the ticker sheet or the live animation. This hidden coupling makes it hard to call safely or test on its own.
- Suggestion: Pass the width in (or measure it in the callers), move the render and `S.*` updates into a small `renderChart(L)` in render.js, and start the roster fetches when a game opens rather than during spec building.
- Size: small
- From: full review 29 Nov (drive-card-and-info-box)

### M-013 Word wrap re-measures the whole line for every word, every frame (live 29 Nov 2026, release maintenance-1)
- Where: drivecore.js `drawOverlay` (wrap loop calling `widthOf` on the growing line; `pieces` rescanning every highlight and plate)
- What: During a replay or the live animation the box is laid out from scratch on every frame. The work grows with the square of the text length, and the result only changes when the callout changes. It's small now, but it's wasted work on the phone during the busiest moment.
- Suggestion: Cache the layout on the callout object (keyed by width and colour scheme) and reuse it until the callout changes. This fits naturally with finding 10.
- Size: small
- From: full review 29 Nov (drive-card-and-info-box)

### M-014 The drawing decisions for each play are written twice (live 29 Nov 2026, release maintenance-1)
- Where: chart2d.js `makeRow` and chart3d.js `build` (the `spec.rows.forEach` body): field goals, interceptions, laterals, stubs, passes, incompletes, kicks, penalty ghosts, rings, missed-kick X
- What: The roughly 140-line decision tree that picks which pieces a play gets (arc, line, arrowhead, X, dots, ghost) is copied in both renderers. The copies have already drifted: different arc heights (1.6/17/0.36 vs 0.9/16/0.33), `split` set explicitly in one and guessed in the other. Every new play type or label rule has to be done twice, and the 2D copy is easy to forget because nobody looks at it. Because the logic is tangled with canvas paths and three.js meshes, the tests can't check it.
- Suggestion: Move the decision tree into drivecore.js as one function that returns a plain list of pieces in field yards (kind, from, to, height, colour, replay-only flag). Each renderer then only turns pieces into paths or meshes. That shared list can then be checked in `tests/rules.js`.
- Size: large
- From: full review 29 Nov (chart-renderers)

### M-015 Small shared helpers repeated in both files (live 29 Nov 2026, release maintenance-1)
- Where: chart2d.js and chart3d.js: font preload block, the dark-mode test (written inline 6 times), the turf, sky and line colours, the lane-placement loop (4 copies), and the `frame` / `seek` / `step` / `stop` replay loop
- What: The same few lines appear in both renderers and several times within each. The colours are hard-coded hex values that don't match the tokens: line to gain `#ffd23f` instead of the signal yellow `#f2c230` / `#e9bc34`, and red `#d32f2f`. So a palette change or a dark-mode fix (finding 2) has to be found and changed in many places.
- Suggestion: Add `K.dark()`, a small `K.PAL` with the chart colours for each mode, `K.placeAll(spec, B, cur, e)` and one font-preload helper to drivecore.js, and use them in both renderers.
- Size: small
- From: full review 29 Nov (chart-renderers)

### M-016 3D rebuilds the whole scene for every still picture and every lane tap (live 29 Nov 2026, release maintenance-1)
- Where: chart3d.js `render`, `hits`, `build` (`fieldTexture`, `skyTexture`, 2048 px shadow map); chart2d.js `place` during slides
- What: Each still picture that misses the cache builds a 2640 × 1173 px field texture with text, a sky texture, all post meshes and a 2048 px shadow map, then throws them away. This happens for every drive in the list when the cache is cleared. `hits()` builds the same full scene, textures included, just to find where the lanes are on screen when the user taps. On a phone this costs noticeable time and battery over a long game. In the flat chart, `place` rebuilds every visible play's geometry on every frame of each 300 ms lane slide.
- Suggestion: Cache the field and sky textures by teams and mode and reuse them across renders. Let `hits()` build only the play lanes (no textures, posts or lights), or project the lane end points directly. In 2D, shift a built row down by the lane gap instead of rebuilding it.
- Size: medium
- From: full review 29 Nov (chart-renderers)

### M-017 Very dense lines and unexplained numbers (live 29 Nov 2026, release maintenance-1)
- Where: chart2d.js `makeRow`, `renderAt` and `background`; chart3d.js `build` and `renderAt`
- What: Many lines hold 3–6 statements and long ternary chains. Scale factors like `yd * 0.62`, `* 0.85`, `CONE * 0.9`, `CONE * 1.1` and `1.2 * yd` repeat dozens of times with no name. `k` means the chart scale, a loop counter and a play index within the same function. Changing one behaviour, such as how high a pass arcs, means decoding several lines and hoping every copy of the number was found.
- Suggestion: Name the repeated factors (height scale, arrowhead gap, minimum line length) as constants at the top of each file, give the scale a distinct name, and split the longest lines when the code is next touched. No rewrite.
- Size: medium
- From: full review 29 Nov (chart-renderers)

### M-018 Every extra point re-downloads the full game summary for a minute (live 29 Nov 2026, release maintenance-1)
- Where: alerts.js, `dongPollLive`; players.js, `face`
- What: After a touchdown elsewhere, the extra point (or two-point try) raises that game's total again. The code then looks for a scoring play in the new range, but it ignores tries on purpose, so it finds none. It downloads the whole game summary again on every 15-second check until the 60-second limit, which is about four or five large downloads per touchdown, per game, on a busy Sunday. That is extra mobile data and battery. Separately, `face()` starts a stored-copy fetch and a plain `<img>` load of the same photo at the same time, so a photo not yet in memory is downloaded twice.
- Suggestion: In `dongPollLive`, count any `scoringPlay` in the range as "found" but only queue alerts for `isScore` ones. In `face()`, wait for the stored copy, or let the `<img>` use the same request.
- Size: small
- From: full review 29 Nov (alerts-render-photos)

### M-019 Magic numbers and very dense lines in the timing code (live 29 Nov 2026, release maintenance-1)
- Where: alerts.js `mainHot`, `dongPollLive`, `dispGames`, `dongTick`; render.js `render` (header badge colours, line 27); feed.js `earlyOf` (used here)
- What: The hold-alert window (8000, 2800, 500, 1000 ms), the "2" that `mainHot` returns (only ever compared with 0), the snapshot pruning (900000+120000), the 60-second retry and the 180-second limit on early scores all appear as bare numbers. The header-badge colour logic, including its fallback, is crammed into one 400-character line. These are exactly the parts that decide when something may show, so a slip is costly, and they are hard to check or change safely.
- Suggestion: Name the constants at the top of alerts.js (`HOLD_BEFORE_MS`, `KEEP_SNAPS_MS`, ...), have `mainHot` return true/false, and move the badge colour into a small `badgeColour(side)` helper.
- Size: small
- From: full review 29 Nov (alerts-render-photos)

### M-020 alerts.js mixes four jobs, and its text parsing has no tests (live 29 Nov 2026, release maintenance-1)
- Where: alerts.js (`scoreDetail`, `scoreStory`, `itemInfo` next to polling, simulation, dock HTML and sound synthesis)
- What: Turning play text into short lines and per-player drive stats (`scoreDetail`, `scoreStory`) is pure text logic. It belongs with the other play-text rules in chartspec.js/feed.js, and it brings its own name and yards patterns that have already drifted from the shared ones (finding 2). None of it is covered by the play or rules checks, although it is easy to test. The ~60 lines of sound synthesis sit in the same file as the delay timing.
- Suggestion: Add rules-check cases for `scoreDetail`/`scoreStory` first. Then move them next to the shared name helper, and the sounds into their own small file (one more `?v=` script line).
- Size: medium
- From: full review 29 Nov (alerts-render-photos)

### M-021 The game list's delay logic can't be tested, and isn't (live 29 Nov 2026, release maintenance-1)
- Where: games.js `lsView`, `recordOf`, `gameRow`
- What: The list's spoiler decisions (which snapshot counts, when "Final" may show, when a score shows, when the record is adjusted) read globals (`LS`, `S`, `Date.now`, `earlyOf`) and are mixed with HTML building. The delay check has no game-list cases, and the spec says "by eye". That is how finding 1 got through.
- Suggestion: Pull the decision into one pure function, e.g. `listState(snapshots, liveEvent, early, finalOk, now, delay)`, which returns status, scores, clock and whether to show them. Add delay.js cases: just opened with a game that just ended, delay raised, back after a long gap.
- Size: medium
- From: full review 29 Nov (page-and-game-list)

### M-022 The same logic written more than once (live 29 Nov 2026, release maintenance-1)
- Where: games.js `teamStyle` (a copy of feed.js's team-colour picker), `favsDraw`/`teamsDraw` (same division grid), the scrim click and Escape handlers (same "close the top sheet" chain), `lsKeep`/`lsView` (same score extraction), the week index lookup in `wkPrev`/`wkNext`/`renderList`; team lists in three files (`NAMES` here, `DIVS` in alerts.js, `COLORS` in feed.js) plus a hard-coded 32 in `teamSum`
- What: Copies drift: finding 8's stale dark surface comes from exactly this. A change to sheet stacking or team data needs edits in several places.
- Suggestion: Use feed.js's colour picker in the game list, add one `closeTopSheet()`, one `teamGrid(render)`, one `snapOf(e)` and `weekIndex(w)`, and derive the team count from `NAMES`.
- Size: small
- From: full review 29 Nov (page-and-game-list)

### M-023 Settings code reaches into the alerts module's internals (live 29 Nov 2026, release maintenance-1)
- Where: games.js `dongMode` onchange (clears `DG.queue`, `DG.pending`, `DG.flash`), `teamsSet` and `teamReset` (set `DG.dockHtml`); the game view's `retry` button handler also lives here
- What: A change to how alerts store their queue can silently break the settings sheet, and nothing in alerts.js shows these outside writers.
- Suggestion: Add one alerts.js function (e.g. `dongSettingsChanged()`) that games.js calls; move the retry handler next to `poll` or `render`.
- Size: small
- From: full review 29 Nov (page-and-game-list)

### M-024 Hard-to-read dense lines and unexplained numbers (live 29 Nov 2026, release maintenance-1)
- Where: games.js settings IIFEs (lines 76–79), `gameRow`'s inner `tr()`, the `favList`/`teamList` click handlers, `chips`; numbers such as 1.8 (contrast), 120000 / 864e5 / 15000 / 30000 (timings) without a name or comment
- What: Whole features sit on one line, so a wrong condition is easy to miss and diffs are hard to read.
- Suggestion: Split these into a few lines each and name the timings (e.g. `KEEP_EXTRA = 2*60*1000`) next to the existing comments. Behaviour must not change.
- Size: small
- From: full review 29 Nov (page-and-game-list)

### M-025 The week picker fires about 20 requests at once (live 29 Nov 2026, release maintenance-1)
- Where: games.js `spansLoad`
- What: The first time the picker opens, it fetches every week's scoreboard at the same moment, on phone data. Reopening the picker before those answers arrive sends them all again, because requests in flight aren't remembered.
- Suggestion: Mark weeks in flight and fetch a few at a time (or one after another), the chosen week's neighbours first.
- Size: small
- From: full review 29 Nov (page-and-game-list)

### M-026 Shared files are found by two different methods (live 29 Nov 2026, release maintenance-1)
- Where: scripts/beta.sh, scripts/from-beta.sh; players.js `SRC`
- What: crews.json and the two sounds reach the beta and lab copies through `sed` rewrites. Those must match the exact spelling `fetch("…")` and be mirrored in two scripts. players.json is found at run time from the address instead. A new shared file, or a fetch written with single quotes, would quietly 404 on beta and lab. from-beta.sh also leaves behind a root JS file that was deleted on beta.
- Suggestion: Add one helper in core.js, for example `rootUrl(name)`, using players.js's check, and use it for every shared file. Then drop the `sed` rewrites so beta.sh and from-beta.sh only copy files and change the title.
- Size: small
- From: full review 29 Nov (tests-and-scripts)

### M-027 The four checks each repeat the same browser setup (live 29 Nov 2026, release maintenance-1)
- Where: tests/run.js, delay.js, rules.js, ui.js
- What: Each check has its own copy of the playwright lookup, the ESPN/cdnjs/font stand-ins, the page wait and the pass/fail printing, and the copies have drifted. run.js and ui.js serve real three.js, delay and rules stub it out, and ui.js lets fonts reach the network. Fixes like finding 6 have to be made four times. ui.js also waits fixed times (2.5 s, 5 s) instead of waiting for the page, which can be flaky on a slow CI machine.
- Suggestion: Move the setup into `tests/lib.js` (launch, stand-ins, page errors, printing results) and have each check call it. In ui.js, wait for a selector instead of fixed times.
- Size: small
- From: full review 29 Nov (tests-and-scripts)

### M-028 Three different "3D failed, use the flat chart" fallbacks (live 29 Nov 2026, release maintenance-1)
- Where: chartspec.js `fieldChart3D` (end); drivecard.js `still`; alerts.js `dongOpen`
- What: The same idea is written three ways, and they behave differently. chartspec and `still` switch the page to the flat chart (`S.no3d`, `S.engine`), but `dongOpen` only falls back for that one picture. So the next scoring chip tries 3D again (and fails again), and the drive card in that sheet still replays with 3D. `still` also changes page-wide state from inside a component. `dongOpen` picks its renderer with its own expression instead of `chartEngine()`. A later fix to one copy will miss the others.
- Suggestion: Add one helper next to `chartEngine()` in render.js, e.g. `stillUrl(spec)`: try 3D unless `S.no3d`, and on failure set `S.no3d`/`S.engine` and draw flat. Use it in all three places.
- Size: small
- From: go-live review-fixes (round 1)

### M-029 Text holding is hidden inside `visibleIds` and can pile up versions (live 29 Nov 2026, release maintenance-1)
- Where: feed.js `holdTexts`, `visibleIds`
- What: `visibleIds` sounds like a read, but it now also rewrites `p.text` on ESPN's own play objects, and it already writes `S.shownAt` (backlog M-001). Code that reads the summary before `render()` calls `visibleIds` sees ESPN's newer text, and nothing warns about that. Also, if ESPN's servers answer the 6-second polls with an older and a newer copy in turn (stale caches), each change back adds another version to the list, so the list keeps growing and the shown wording flips one delay later.
- Suggestion: Call `holdTexts(allPlays(j), now)` on its own line in `render()` with a comment, so the side effect is visible. In `holdTexts`, reuse a version that is already stored instead of pushing a duplicate.
- Size: small
- From: go-live review-fixes (round 1)

### M-030 The game list's "is it final yet" is worked out several times, with side effects (live 29 Nov 2026, release maintenance-1)
- Where: games.js `lsView`, `lsFinalOk`, `gameRow` (`lst`, `safe`), `renderList` (`LS.pendFinal`)
- What: `lsView` now also sets the global `LS.pendFinal` and can start summary downloads (through `checkFinal`) while the list is being drawn. `gameRow` then repeats the `evOff`/final decision itself to get `lst` and `safe`, so `lsFinalOk` runs two or three times per game on every redraw. Anyone changing the rule has to keep three spots in step, and the logic is still hard to test (M-021).
- Suggestion: Have `lsView` return `safe` (and `off`) with its result, use those in `gameRow` and `renderList`, and set `LS.pendFinal` in `renderList` from the results instead of inside `lsView`.
- Size: small
- From: go-live review-fixes (round 1)

### M-031 Full-name shortening borrows the info box's badge finder with a fake player map (live 29 Nov 2026, release maintenance-1)
- Where: alerts.js `boxNames`, `shortNames`; chartspec.js `badgesFor`
- What: To turn "Caleb Williams" into "C.Williams", `shortNames` calls `badgesFor` with a made-up map (`{key: [{id: key}]}`). That only works because of how `badgesFor` happens to read its map (`c.length === 1`, `c[0].id`, a missing `team`/`jersey`). A change to `badgesFor` for plates could quietly break other games' scoring chips. This is a fifth copy of the name-matching problem in backlog M-009. The rules check covers today's behaviour.
- Suggestion: Split out of `badgesFor` a small `namesIn(line)` that returns each name as written with its key, and use it in both `badgesFor` and `shortNames` (fold this into M-009).
- Size: small
- From: go-live review-fixes (round 1)

### M-032 The info box is laid out again on every frame, up to three times (live 29 Nov 2026, release maintenance-1)
- Where: drivecore.js `drawOverlay` (`wrap`, the `for (slots = 2; slots >= 0; slots--)` loop, `widthOf`/`pieces`)
- What: `drawOverlay` runs on every frame of a replay and the live animation. It now wraps the whole play up to three times (2 cards, 1, none). Each wrap measures the growing line again for every word, and each measure re-scans names and highlights. For a long play (laterals, penalties) that is a few hundred text measurements per frame during the live animation, on a phone. The layout result only depends on the callout and the width. It is also layout logic buried in a drawing function, so the checks can't test it (same family as M-008 and M-013).
- Suggestion: Move the layout into a small function, `boxLayout(c, W, u)`, that returns `{rows, slots, bh}`. Store its result on the callout keyed by width (e.g. `c._lay`) so each frame reuses it. The banner fix in finding 1 can then read `bh` from the same place.
- Size: small
- From: go-live review-fixes (review)

### M-033 A second, now-broken box layout path that the page never uses (live 29 Nov 2026, release maintenance-1)
- Where: drivecore.js `drawOverlay`: the `!CARDS` branch (two fixed lines, note squeezed onto the head line) and the `isNote`/squeeze handling in `drawLine`
- What: `CARDS` is `!!window.Players`, and players.js is always loaded, so the no-cards branch never runs on the page or in the checks. Lines are no longer shortened (`fitLine` without `max` returns the full text), so if this branch ever ran, a long play would be squeezed sideways into one unreadable line. The next person has to keep two layouts in step, and one of them is untested and wrong.
- Suggestion: Remove the `!CARDS` branch and always use the wrapped layout (with zero card slots when there are no photos).
- Size: small
- From: go-live review-fixes (review)

### M-034 "Fumbled and kept" re-reads the play text with a copy of the return patterns (live 29 Nov 2026, release maintenance-1)
- Where: chartspec.js `keptFumble`, `blockLine` (the identical `re2` "yards after a recovery" loop), the kick and interception branches of `condense0`
- What: `keptFumble` cleans the raw text again and has its own recovery pattern. Its "yards after" pattern is a word-for-word copy of the loop in `blockLine`. The kick, interception and blocked-kick branches each add the extra yards and the ", fumbled and kept" suffix in their own way. Finding 2 shows how fragile the wording-based approach is. A change to how a return is read has to be made in four places.
- Suggestion: One helper, `yardsAfter(text)`, used by `blockLine` and `keptFumble`. One `retSuffix(kf)` for the ", fumbled and kept" wording. Decide "kept" from the possession field if it holds (see finding 2).
- Size: small
- From: go-live review-fixes (review)

