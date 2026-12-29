## MODIFIED Requirements

### Requirement: Game-day watcher
Once a day, and every hour through the NFL game windows (owner's choice, 2 Dec 2026), a GitHub job SHALL check that ESPN's live feed still has every field the page reads and, while a game is live, that production starts on it without errors. One started run stays for the whole game window and hands over to a new run when its time is up; if GitHub's machine is lost on the way, a replacement starts, up to three times in a row. Each round checks in with Sentry, which expects at least one a day and allows for a late start. Checked by: harness check (when it waits, hands over and stops), by eye (first game nights after go-live).

#### Scenario: ESPN changes its feed
- **WHEN** a field the page reads is missing from ESPN's feed
- **THEN** the run fails, and Sentry and GitHub tell the owner

#### Scenario: The watcher stops running
- **WHEN** no check-in reaches Sentry for a day, plus eight hours for a late start
- **THEN** Sentry tells the owner

#### Scenario: GitHub skips most start times
- **WHEN** only one of a game night's scheduled runs starts
- **THEN** that run checks every hour until no game is on or about to start

### Requirement: Upkeep reminders
Each session start SHALL list the outstanding maintenance: a full code review more than 90 days old, a sabotage drill (planted bugs that the unit check should catch) more than 30 days old, a drill score under 80%, and the maintenance items waiting. The owner SHALL also be reminded by a GitHub issue, but only once nobody has pushed to beta for two days, then every 4 days while something is past its limit and otherwise every 14 days. Closing the issue means not now, for 14 days. Checked by: harness check.

#### Scenario: Drill overdue
- **WHEN** the last drill was 31 days ago
- **THEN** the session start says it is due

#### Scenario: Actively building
- **WHEN** maintenance is waiting and beta was pushed to yesterday
- **THEN** no reminder is sent

#### Scenario: The owner closes the reminder
- **WHEN** the owner closes the issue
- **THEN** no new reminder comes for 14 days

### Requirement: Craft findings go to a maintenance backlog
A single craft finding SHALL never block a go-live; it goes to the maintenance backlog and is worked through as a beta change that doesn't change behaviour. The owner wants the code maintainable, old and new (29 Nov 2026). Checked by: finish script.

#### Scenario: Craft finding at go-live
- **WHEN** a go-live review records a craft finding
- **THEN** the go-live finishes and the finding is added to the backlog

### Requirement: Production problems reach the owner
Production and beta SHALL report page errors and quiet problems (the feed failing or stalling in a live game, ESPN's drive result missing, 3D trouble, a broken roster file) to Sentry, which emails the owner. Whatever the page itself writes to the browser's console SHALL reach Sentry too. A page visit sends at most 10 reports. The lab, simulations, copies on other addresses and the checks never report (owner's request, 2 Dec 2026). Checked by: reporting check, lint check (console output).

#### Scenario: A page error on production
- **WHEN** a script error happens on the production page
- **THEN** Sentry receives a report marked production

#### Scenario: A simulation or the lab
- **WHEN** an error happens in a simulation or on the lab link
- **THEN** nothing is sent

#### Scenario: Console output that bypasses reporting
- **WHEN** a change writes to the console without the reporting call
- **THEN** the lint check fails

### Requirement: Reports never spoil
Error reports SHALL never carry game details: no screen recordings, no record of taps or console lines, and details are numbers and short codes only. An error's text is sent only when it is one of the browser's own known messages or the page's own, with quoted values cut out; any text that could hold play text is withheld. Checked by: reporting check.

#### Scenario: An error message made from play text
- **WHEN** an error's message could contain play text
- **THEN** the report shows "text withheld" and keeps only the file and line

## ADDED Requirements

### Requirement: Maintenance past its limit stops a go-live
A go-live SHALL stop while a drill score is under 80% or more than ten maintenance items are waiting, until it is fixed or the owner says "not now", which holds at most 31 days (owner's request, 28 Dec 2026). A hotfix is never held up. Checked by: harness check, finish script.

#### Scenario: Weak tests
- **WHEN** the last drill caught 60% of the planted bugs in a file and the owner hasn't said "not now"
- **THEN** the go-live doesn't finish

#### Scenario: Not now
- **WHEN** the owner has put it off until next week
- **THEN** the go-live finishes, and it stops a go-live again after that date

### Requirement: A short project guide
The guide every session reads SHALL stay under 1,200 words; details live in separate parts that are read when the job needs them. Checked by: harness check.

#### Scenario: The guide grows
- **WHEN** a change takes the guide over 1,200 words
- **THEN** the harness check fails
