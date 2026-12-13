# Review

Reviewed: 2026-12-13 · 11 files · Spoiler-safe and well tested, but three risks need a fix or the owner's decision before go-live (pinned chart on small and landscape screens, false alarms from the new league-leaders check)

## Findings

### 1. The pinned chart leaves almost no room for the list on smaller phones
- Severity: risk
- Where: index.html, `.chartpin` and its `@media (max-height:520px)` rule
- What: The card is only left unpinned on screens under 520 px tall. In the UI check (390×844) the pinned card is about 320 px tall, plus about 50 px for the Back to live bar, which shows whenever you are browsing earlier drives. Add the ticker dock (about 60 px) at the bottom. On a smaller phone (iPhone SE/mini class, about 550–650 px visible in the browser) that leaves room for about one drive row, so the list is hard to use exactly when the pin is meant to help. Only the 844 px screen is checked.
- Outcome: fixed on beta: pinned only from 600 px tall (iPhone SE and landscape scroll as before; the mini keeps room for a few rows); owner's choice

### 2. Landscape: tapping a drive no longer shows the chart
- Severity: risk
- Where: main.js, the `#drives` click handler (the removed `scrollIntoView`)
- What: The old jump to the chart was removed for every screen size, but the chart is only pinned above 520 px. In landscape, or any short window, the user scrolls down the list and taps a drive. The chart changes off screen, and only the row outline tells them anything happened. Suggested fix: when the `.chartpin` is not sticky (its computed position is `static`) and the card is out of view, keep the old scroll to the card.
- Outcome: fixed on beta: when the chart isn't pinned, tapping a drive scrolls up to it; new UI check at 560 px tall

### 3. The new league-leaders checks will raise false alarms in week 1, the playoffs and the off-season
- Severity: risk
- Where: scripts/espn-shape.js `checkLeaders` / `main`; pregame.js `need` (`reportLeaders("shape")`)
- What: The watcher requires at least 20 names for each of the five stats for the current season type. ESPN's list is legitimately short or empty before week 1's games, in wildcard week (season type 3, no playoff games played yet), in the preseason and in the off-season. The daily watcher would then fail and GitHub would email the owner, starting around the wildcard round in January. The page also sends a "pregame-leaders / shape" report to Sentry in the same periods. In the playoffs the summary's key-player numbers are regular-season numbers and never match the postseason list, so ranks quietly never show. That is not a spoiler, but nobody has decided it. Suggested fix: check and report a short list only when the season type is 2 and the week is 2 or later, or treat "the list exists but is short" as fine and fail only on a missing or unreadable list.
- Outcome: fixed on beta: owner chose regular-season ranks in the playoffs; no leaders fetch or watcher check in the preseason, week 1 or off-season (pregame.js leadersType, espn-shape.js); unit tests added

### 4. The player-rank hold-back choice is buried in the drawing code
- Severity: craft
- Where: pregame.js `keysHtml`
- What: Whether to show live ranks, ranks from before this week, or the "show once the games match your delay" note is decided inline while the HTML is built, so the unit check can't reach it. The spec's "Checked by: unit check" for "Player ranks never spoil" covers only `prePlayers`. The source choice is checked only by the UI check's single "game under way" screen. The live case, the missing-snapshot note and the fallback when the live list is unreadable have no test.
- Suggestion: Pull the choice into a pure `rankSource(oddsOk, ldData, preData, j)` that returns `{cols, old, wait}`, and add unit tests for oddsOk true and false, a missing live list and a missing snapshot.
- Size: small
- Outcome: backlog M-049

### 5. Building the injury button quietly updates the sheet's state
- Severity: craft
- Where: pregame.js `injButton`
- What: A function named for returning button HTML also stores the module-level `inj` snapshot and redraws the open sheet. The next reader won't expect `html()` to have side effects on another part of the page, and it makes the button harder to test. It also runs `injuriesOf` for both teams on every render, and again in `drawInj`.
- Suggestion: In `html()`, set the snapshot and redraw the open sheet in one explicit line or helper (`injSync(j,T,TC,kick)`). Leave `injButton` to return markup only.
- Size: small
- Outcome: backlog M-050

### 6. Unexplained numbers in the rank match and injury styling
- Severity: craft
- Where: pregame.js `playerRank` (`>=0.051`), `drawInj` (`INJ_ORDER.indexOf(p.status)<2` for the bold status), `leaderCols` (`k>=20`; also in scripts/ranks.js `players` and scripts/espn-shape.js)
- What: The reader has to guess that 0.051 means "ESPN rounds to one decimal". They also have to guess that `<2` means "Out and Doubtful are shown bold", which breaks silently if the order list is changed. The 20-name minimum is repeated in three files.
- Suggestion: Name them, each with a one-line reason (for example `RANK_MATCH_TOL`, `INJ_BOLD=["Out","Doubtful"]`, `LEADERS_MIN`), and say in ranks.js that its minimum must match pregame.js's.
- Size: small
- Outcome: backlog M-051

### 7. The pinned chart's logic is split across two files, with a misplaced comment
- Severity: craft
- Where: render.js `chartPin` / `holdChartHeight`; main.js `pinCheck` and its scroll listener
- What: The "stuck" shadow is set in main.js on scroll, and render.js copies it over by reading the old DOM before replacing it. To understand the pin you need both files. `pinCheck` runs a query and two `getComputedStyle` calls on every scroll event. The comment for `holdChartHeight` ("A new chart picture takes a moment to decode…") sits above `chartPin` instead.
- Suggestion: Keep the pin's behaviour in one file (render.js, next to `chartPin`). Detect "stuck" with an IntersectionObserver on a 1 px sentinel above the pin, or cache the computed `top` once. Move the comment above `holdChartHeight`.
- Size: small
- Outcome: backlog M-052
