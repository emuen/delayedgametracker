# Review

Reviewed: 2026-12-02 · 16 files · Not ready: the page itself shows nothing new and nothing spoils on screen, but the "feed stalled" report will fire falsely on a normal game day, and the reporting path has two gaps to close first

## Findings

### 1. "Feed stalled" fires at kickoff when the game was opened early
- Severity: bug
- Where: core.js, `feedHealth`
- What: `lastNewPlayAt` is set on the first good poll and then only moves when new plays arrive. It does not move while the game is still "pre". The owner opens the Rams game, say, 30 minutes before kickoff. At kickoff ESPN switches the state to "in" a few polls before the first play shows up in the feed. On that first "in" poll with no new play, `now - lastNewPlayAt` is about 30 minutes, more than `FEED_STALL_REPORT_MS`, so Sentry gets "feed-stalled" and the owner gets an email although nothing is wrong. The same can happen after halftime: the clock keeps running through HALFTIME, so the second-half kickoff can show a gap of 15 to 20 minutes or more. A weather delay that ESPN reports as "in" (STATUS_DELAYED) would also count as a stall. False alarms like these teach the owner to ignore the emails.
- Suggestion: only count time while play is actually going on. Reset the clock whenever the game is not in play: `if(newPlays||!lastNewPlayAt||st.state!=="in"||/HALFTIME|DELAYED/.test(st.name||""))lastNewPlayAt=now;`, then test the stall only after that. Add a test for "opened pre-game, first in-progress poll has no plays" (see finding 6).
- Outcome: fixed on beta. The stall clock restarts on every poll while the game is not in play (before kickoff, halftime, any DELAY status). Tests in tests/monitor.js: early-opened kickoff, halftime and weather delay send nothing; over 20 minutes in play is reported (they fail on the old code).

### 2. A thrown non-Error goes to Sentry with its text unscrubbed
- Severity: risk
- Where: monitor.js, `error` and `scrub`
- What: the window error listener passes `{ message: e.message }` when the event has no error object. Sentry serialises a plain object into `event.extra.__serialized__` (confirmed in vendor-sentry.js: "Object captured as … with keys", `extra:{__serialized__:…}`). `scrub` cleans only `exception.values[].value` and `message`, so that raw message leaves the phone untouched. Today this path is rare, since the page throws Error objects and cross-origin "Script error." is dropped. But `scrub` is described as "the last check before anything leaves the phone", and this path skips it. A message built from play text would reach Sentry, and the owner's email, word for word.
- Suggestion: in `scrub`, add `delete ev.extra;`. In `error`, turn a non-Error into `new Error(String(err.message || err))` before capturing, so `clean` always applies. Add a unit test in which `scrub` drops `extra`.
- Outcome: fixed on beta. error() turns any non-Error into an Error so its text goes through clean(), and scrub() deletes ev.extra. Test: a bare error event with play text sends no raw text and no __serialized__ (fails on the old code, which leaked play text).

### 3. If Monitor is missing, the page stops polling after three feed failures
- Severity: risk
- Where: core.js `feedHealth` (called from the `.catch` in `poll`); players.js `refresh`; main.js `ld`
- What: core.js, players.js and main.js call `Monitor.problem` without checking that Monitor exists. feed.js uses `typeof Monitor` and drivecore.js uses `window.Monitor`. monitor.js may fail to load: a dropped request, or a content blocker matching the file name. On the third failed poll `feedHealth` then throws inside the `.catch`, which skips the following `.then` that schedules the next poll. The game view stops updating for good, at exactly the moment the feed was already struggling. A stall report during a game would throw inside the success step too and show "Monitor is not defined" as the feed error. An optional reporting script should never be able to stop the page.
- Suggestion: guard every call the same way, e.g. `window.Monitor&&Monitor.problem(...)`. Alternatively, have core.js define a no-op `Monitor` if it is missing, and drop the guards in feed.js and drivecore.js.
- Outcome: fixed on beta. Every Monitor call is guarded with typeof Monitor (core.js feedHealth, players.js, main.js), as feed.js does.

### 4. "feed-failing" turns free error text into a "short code"
- Severity: tidy
- Where: core.js, `feedHealth` (`error:err.replace(/\s+/g,"_")`)
- What: `S.err` is whatever message the poll chain threw. That includes page bugs in the processing step, not only network failures. Swapping spaces for underscores lets a short message pass `safeInfo`'s code rule, which exists so that "a name with a space can never get in". For example, "K.Cousins is not defined" becomes "K.Cousins_is_not_defined". Longer or punctuated messages are silently dropped. A real page bug in `poll` then shows up only as "feed-failing" with no cause and no stack.
- Suggestion: send a fixed code (`/^HTTP \d{3}$/.test(err) ? err.replace(" ","_") : "other"`), and pass the caught error object to `Monitor.problem` as its third argument, so `clean` and the stack trace do their job.
- Outcome: fixed on beta. The detail is a fixed code (HTTP_503 or other); for "other" (a page bug) the error object is passed, so its file and line arrive through clean(). Test: three failed polls send exactly {fails:3, error:HTTP_503}.

### 5. The game-day watcher reports to Sentry as production
- Severity: tidy
- Where: scripts/watch-page.js
- What: the watcher opens the real production address, so `envOf` turns reporting on. Any page error in GitHub's browser is sent to Sentry tagged "production", along with a session. The new requirement "Production problems reach the owner" says the checks never report. At 20 s the watcher is just short of the third failed poll (ESPN answers 403 there), so making `WATCH_MS` longer would also send a false "feed-failing" from GitHub's machine.
- Suggestion: in watch-page.js, block Sentry before `goto`: `await pg.route(/sentry\.io|vendor-sentry\.js/, r => r.abort());`.
- Outcome: fixed on beta. scripts/watch-page.js turns away vendor-sentry.js and Sentry intake requests; its own run counts the errors.

### 6. The feed health rule is untested and tied to core.js globals
- Severity: craft
- Where: core.js, `feedHealth`, `feedFails`, `lastNewPlayAt`
- What: the fail count, the stall timer and the excluded game states sit in module globals and are reset from inside `poll`'s long reset line. None of it is unit tested, which is how finding 1 got through. Every future change to the thresholds or states has to be checked by hand.
- Suggestion: split out a pure `feedVerdict(mem, ok, err, fresh, status, now)` that returns the problem to report (or null) and updates `mem`. Put it where tests/unit.js already loads (feed.js), and keep the `Monitor.problem` call in core.js. Test: three failures, offline resets, pre-game then first "in" poll, halftime, stall at exactly 20 minutes.
- Size: small
- Outcome: backlog M-038

### 7. Reporting side effect inside a feed-reading function
- Severity: craft
- Where: feed.js, `driveState`
- What: `driveState` reads the feed and is called on every render and from the ticker's scoring stories (alerts.js through `latestDrive`). Since this release it also sends reports. From the ticker, a problem in another game is tagged with the main game's id, and the unit tests have to work around the global. Readers don't expect a label helper to talk to Sentry.
- Suggestion: have `driveState` return a flag (e.g. `unknown:true`), and let render.js, which handles the main game only, call `Monitor.problem`.
- Size: small
- Outcome: backlog M-039

### 8. The safe-text allowlist is one long, growing regex
- Severity: craft
- Where: monitor.js, `MON_SAFE_TEXT` / `clean`
- What: about 20 browser-message families sit on one line, so it is hard to see what is allowed or to add a family safely. The page's own messages ("3D context lost" from chart3d.js) match none of them, so the "chart-3d-failed" reports say "text withheld" and lose their most useful detail.
- Suggestion: make it an array of short patterns, one per line with a word on each family, joined once. Allow the page's own fixed messages through a small list (or a prefix the page uses when it throws).
- Size: small
- Outcome: backlog M-040

### 9. Rebuilding Sentry's bundle doesn't reach phones that already cached it
- Severity: craft
- Where: scripts/sentry-bundle.sh; monitor.js `start` (`vendor-sentry.js?v=1`)
- What: the bundle's cache-buster sits in monitor.js, and the script that rebuilds the bundle doesn't mention it. After an update, phones keep the old cached copy unless someone remembers to bump `?v=1` in monitor.js and then monitor.js's own `?v=` in index.html.
- Suggestion: have sentry-bundle.sh print that reminder, or write the version into monitor.js itself (`vendor-sentry.js?v=<sentry version>`).
- Size: small
- Outcome: backlog M-041
