# Review

Reviewed: 2026-12-08 · 34 files · Not ready: the team card says "Played" before the delay, and the bye week card can fetch in a tight loop while offline

## Findings

### 1. Team card says "Played" before the stream has reached the end
- Severity: bug
- Where: teamcard.js `rowOf` (and the delta "Team card and bye week results follow the game list's rules", scenario "A game that just ended"; tests/ui.js team card check expects "Played")
- What: once ESPN marks a game as over, its schedule row changes from "Live" to "Played" at once, even if it ended less than one delay ago. That tells the user the game is over before the stream shows it: no overtime, no last drive. The most likely case is the game being watched. During the final minutes the user taps their own team's badge in the header, and the card says "Played" while the TV is still showing the fourth quarter. The game list shows the same game as still going (`listState`, waitFinal), and the delay-and-spoilers spec says a game is only shown as over once it ended at least one delay ago. So the new delta contradicts that main rule, even though it claims to follow the game list.
- Outcome: fixed on beta: the team card says "Live" until the game ended at least one delay ago, as the game list does; delta scenario and UI check changed to match (the owner's never-spoil rule decides it; told him in the go-live summary).

### 2. Bye week card refetches the week before's scoreboard over and over when the fetch fails
- Severity: bug
- Where: games.js `byeRecs`
- What: if the fetch fails (offline, ESPN error), `.catch(function(){})` leaves `BYE.recs[k]` empty. The `.then` then clears `busy` and calls `renderList()`. That calls `byeBlock` → `byeRecs` again, which starts a new fetch right away. While the list shows a week with byes and the phone is offline, or ESPN keeps refusing, the page fetches in a tight loop and drains the battery. Every other fetch in the page waits before retrying.
- Outcome: fixed on beta: a failed fetch waits a minute (BYE_RETRY_MS) before the next try, and the list redraws only when the scoreboard arrived.

### 3. FPI playoff and division chances are not held back like records and ranks
- Severity: risk
- Where: pregame.js `html` (rows "Make playoffs" / "Win division")
- What: the page hides a rival's record while its game is under way or ended less than one delay ago. It also falls back to last week's league ranks, because other games move them. The FPI chances are shown whatever is happening, yet they move with the same games: a rival's result changes both teams' playoff and division odds. If ESPN refreshes FPI during a game day, the chances can give away a result the user hasn't seen yet. The proposal and the spec delta say nothing about the chances.
- Outcome: fixed on beta: the chances show only when the league ranks may (ranksShow); otherwise a note says they show once the games under way match the delay. Delta and UI check updated.

### 4. A team the standings can't match to this week's games counts as on a bye, so its record shows
- Severity: risk
- Where: pregame.js `recordShows` / `standingOf`
- What: when a standings row's team code isn't found among this week's games, `recordShows` returns true, treating the team as on a bye. A standings row gets its code from `TeamCard.abOf(id)`. If that lookup returns "" (an id ESPN changed or a new one), or the code differs from the scoreboard's, the rival's record and the table order show even while it is playing. A spoiler check should fail closed. No unit test covers `recordShows` directly; it is only reached through `ranksShow`, which never covers the bye or unknown-code paths.
- Outcome: fixed on beta: an empty code or a team neither in this week's games nor on ESPN's bye list stays held back; unit tests for bye, unknown code, missing bye list and No spoilers.

### 5. Bye records stay missing for the rest of the visit if read too early
- Severity: tidy
- Where: games.js `byeRecs`
- What: the records are worked out once per week and cached for good. If the list first draws while the week before's last game (Monday night) hasn't ended at least one delay ago, or less than 12 hours have passed since kickoff, those teams get no record. They never get one until the page is reloaded, and on a phone the page often stays open.
- Outcome: fixed on beta: the week before's scoreboard is kept and the records are worked out on every draw.

### 6. The season-averages fix has no test, though the spec says the UI check covers it
- Severity: tidy
- Where: core.js `poll` (`j.boxscore&&S.state!=="pre"`); delta "Season averages are not game stats", "Checked by: UI check"
- What: the fix stops the pregame box score being kept as the game's first stats snapshot. No check runs the first minute after kickoff or looks at `S.snaps` after a pregame poll. The spec names a check that doesn't exist, and nothing would catch this bug if it came back.
- Outcome: "Checked by" changed to by eye in the delta, with the reason (no check runs the first minute after kickoff).

### 7. Leftovers from the old play-by-play list
- Severity: tidy
- Where: core.js (`S.openState` reset in three places, nothing reads it now); render.js (the new `teamTap` sits between `badgeColors` and its comment, so "The score badges' team colours" now describes the wrong function)
- What: dead state and a misplaced comment from the drive-list change mislead the next reader.
- Outcome: fixed on beta: openState removed; teamTap moved above the badge-colours comment.

### 8. Colour roles are read from the page's CSS on every call, including every animation frame
- Severity: craft
- Where: drivecore.js `role` (called in `drawFx`, `drawBanner`, the info box, line labels, the doink burst), chart2d.js/chart3d.js `K.role(...)`, feed.js `inkOn`, chartspec.js
- What: each `role()` call runs `getComputedStyle(document.documentElement).getPropertyValue(...)`. During the live animation that happens several times per frame, and `inkOn` does it for every team badge on each list redraw (every 5 s with scores on). That is extra work on a phone during the busiest moment. It also adds a hidden link from feed.js, which the new architecture rules count as pure logic, to the page's styles through DriveCore.
- Suggestion: resolve every role once per light/dark mode inside `makePal` (as the palette already does) and read the cached values (`pal().role[name]`); give `inkOn` its two inks as constants read once.
- Size: small
- Outcome: backlog M-046

### 9. pregame.js and teamcard.js re-implement helpers that already exist
- Severity: craft
- Where: pregame.js (`esc`, `finalOk`, the event-state reading in `recordShows`, `sty`, the week key built again in `need` next to `weekKey`); teamcard.js (`esc`, `comp`, `stateOf`); stats.js and render.js (two more copies of the team-colour style attribute)
- What: the same ideas appear in different forms. Each module has its own `esc` that shadows core.js's (and doesn't escape `'`). `finalOk` copies `lsFinalOk`, which is a spoiler rule, so the copies could drift apart. Reading an event's state duplicates games.js `evComp`/`evState`. The `--tc/--tci/team-edge` style string is built four ways. A change to any of these rules has to be found and made in each place.
- Suggestion: use core.js `esc`, games.js `lsFinalOk`/`evComp`/`evState`, and call `weekKey(j)` in `need`; add one `teamCss(c)` helper next to `badgeColors` and use it in all four places.
- Size: small
- Outcome: backlog M-047

### 10. Team identity tables are spread across three files
- Severity: craft
- Where: teamcard.js `IDS`/`ABS` (ESPN id ↔ code), games.js `NAMES` (code → name), pregame.js `ABS` (name → code, built lazily from `NAMES`)
- What: three lookups describe the same 32 teams in different files, and pregame.js reaches into TeamCard to turn standings ids into codes. A relocation or code change means editing several places, and a missed one silently breaks the spoiler match in finding 4.
- Suggestion: put the id column next to `NAMES` in games.js (one `TEAMS` table: code, id, name) and derive `idOf`/`abOf`/name lookups from it; drop pregame's name-based `abOf` fallback.
- Size: small
- Outcome: backlog M-048
