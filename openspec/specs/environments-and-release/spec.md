# environments-and-release Specification

## Purpose

Where changes are tried and how they reach the live page, so experiments stay fast and production stays reliable for the owner and three friends on game day.

## Requirements

### Requirement: Four environments
The page SHALL exist as production (the `main` branch, the live page), beta (the `beta` branch, where the owner tries changes on his phone), lab (a `lab` branch, only while a bigger experiment runs) and simulation (a finished game replayed as if live, on any of them). Each branch has one copy of the code, and every push publishes the whole site within minutes. Beta and lab are marked "BETA" and "LAB" in the tab title. Checked by: publish check.

#### Scenario: Opening beta
- **WHEN** the owner opens the beta link
- **THEN** the tab title starts with BETA and the page shows the beta branch's latest work

#### Scenario: Ending an experiment
- **WHEN** an experiment is kept or dropped
- **THEN** the lab branch is merged into beta (if kept), and the owner is asked to delete it on GitHub (sessions can't delete branches)

### Requirement: Lab and beta need no spec
Changes in lab and beta SHALL NOT need a spec or the full test run, so trying things stays a fast loop. Each beta change gets one line in the open "pending" change, so the go-live write-up doesn't depend on memory. Checked by: by eye.

#### Scenario: A one-line request
- **WHEN** the owner asks for a small change
- **THEN** it reaches beta without a spec, and gets one line in the pending change

### Requirement: Production only on the owner's word, through the gate
Production SHALL change only when the owner says so, and only through a go-live pull request from beta into main, after the go-live gate passes: the owner approves the spec change, the checks pass with no flags, the owner confirms every difference from "known good" (text and pictures), and new rules get a test where possible. The pull request describes the release in plain words. Checked by: GitHub rule, by eye.

#### Scenario: A difference nobody asked for
- **WHEN** the go-live check shows a changed label the owner didn't ask for
- **THEN** it is fixed on beta before going live, and "known good" is not updated

#### Scenario: Going live
- **WHEN** the gate has passed
- **THEN** a pull request from beta into main is opened, and it merges only when the owner taps Merge after the checks are green on it

### Requirement: Red automatic checks block going live
The checks SHALL run automatically after every push and on every pull request, and GitHub SHALL refuse to merge a go-live or hotfix pull request into main while they are red (a rule on main, set by the owner). Checked by: GitHub checks.

#### Scenario: Checks fail on beta
- **WHEN** the automatic checks are red on beta's latest commit
- **THEN** nothing goes live until they are green

#### Scenario: Checks fail on the go-live pull request
- **WHEN** the automatic checks are red on the go-live pull request
- **THEN** it does not merge, and production stays as it was

### Requirement: The owner does not review code
The owner SHALL NOT be asked to read or approve code or diffs. He approves behaviour only: the rules in the spec change, the differences from "known good", and what he sees on beta. Pull requests exist only for go-live and hotfixes, and describe the release in plain words. Code quality is the job of the checks and the independent review. Checked by: by eye.

#### Scenario: Going live
- **WHEN** a batch is ready to go live
- **THEN** the owner is shown rules and differences in plain words, never code

### Requirement: Independent code review at go-live
Before going live, a separate reviewer agent that did not write the changes SHALL review all code changed since the last go-live, following fixed instructions kept in the repo: bugs, edge cases, conflicts with the specs, leftover debug code, duplication, beta and lab copies out of step, and missing `?v=` bumps. Its findings SHALL be recorded with the change, each with what was done, and a go-live SHALL NOT complete until every finding is closed. Checked by: finish script.

#### Scenario: The reviewer finds a bug
- **WHEN** the review finds a bug the tests missed
- **THEN** it is fixed on beta, a test is added where possible, and the gate runs again

#### Scenario: The review was skipped
- **WHEN** a go-live is finished without a review record
- **THEN** the finish step stops and nothing is archived

### Requirement: Every script must load
Every JavaScript file on the branch being checked SHALL pass a syntax check in the automatic checks, so a broken file can never go live. Checked by: GitHub checks.

#### Scenario: A typo in a script
- **WHEN** a pushed script has a syntax error
- **THEN** the automatic checks turn red

### Requirement: Game-day hotfix
If production breaks during a game, a fix SHALL be allowed through a small pull request into main that the owner merges once the checks pass; the fix is then merged into beta and the spec catches up at the next go-live. Checked by: GitHub rule (only the owner can merge into main).

#### Scenario: Broken page on Sunday
- **WHEN** production breaks during a game
- **THEN** the fix goes live when the owner merges its pull request after the checks pass, and a line is added to the pending change

### Requirement: Experiments stay short
A lab experiment SHALL either become the next beta (with beta's fixes copied in) or be deleted; it is not kept running alongside for long. Checked by: session start (nudges when a lab experiment has sat for a week).

#### Scenario: Experiment kept
- **WHEN** the owner decides to keep a lab experiment
- **THEN** it becomes the next beta

### Requirement: The code review also judges craft
Every code review SHALL also judge how the code is built: readable, simple, well structured, fast on a phone and testable, for the code it reviews. Checked by: by eye.

#### Scenario: Hard-to-maintain code
- **WHEN** the review finds code that works but is hard to maintain
- **THEN** it is recorded as a craft finding with a suggested fix

### Requirement: Craft findings go to a maintenance backlog
A single craft finding SHALL never block a go-live; it goes to the maintenance backlog and is worked through as a beta change that doesn't change behaviour. The owner wants the code maintainable, old and new (29 Nov 2026). Checked by: finish script.

#### Scenario: Craft finding at go-live
- **WHEN** a go-live review records a craft finding
- **THEN** the go-live finishes and the finding is added to the backlog

### Requirement: Roster updates are checked
The daily roster update SHALL keep the old roster if the new one looks incomplete, and the automatic checks SHALL also run after the bots' commits, so the latest commit always has a result. Checked by: GitHub checks.

#### Scenario: A broken roster download
- **WHEN** the roster source returns far fewer players than before
- **THEN** the old roster is kept and the update fails visibly

### Requirement: Only the owner merges into main
Only the owner SHALL be able to merge into main (a GitHub rule he set, 2 Dec 2026). Go-live and hotfix pull requests never merge by themselves; his tap on Merge, once the checks are green, is the approval. Checked by: GitHub rule.

#### Scenario: Checks green on the go-live pull request
- **WHEN** the checks turn green on a go-live pull request
- **THEN** it waits for the owner to tap Merge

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

### Requirement: Game-day watcher
Once a day, and every hour through the NFL game windows (owner's choice, 2 Dec 2026), a GitHub job SHALL check that ESPN's live feed still has every field the page reads and, while a game is live, that production starts on it without errors. One started run SHALL stay for the whole game window, and a lost machine is replaced. Each round checks in with Sentry. Checked by: harness check, by eye (first game nights after go-live).

#### Scenario: ESPN changes its feed
- **WHEN** a field the page reads is missing from ESPN's feed
- **THEN** the run fails, and Sentry and GitHub tell the owner

#### Scenario: The watcher stops running
- **WHEN** no check-in reaches Sentry for a day, plus eight hours for a late start
- **THEN** Sentry tells the owner

#### Scenario: GitHub's machine is lost
- **WHEN** the machine a run is on disappears
- **THEN** a replacement starts, up to three times in a row

#### Scenario: GitHub skips most start times
- **WHEN** only one of a game night's scheduled runs starts
- **THEN** that run checks every hour until no game is on or about to start

### Requirement: The chat waits on production
The GameDay chat SHALL stay off on the production link until the owner launches it (owner's choice, 8 Dec 2026): no Chat button, no welcome sheet asking for a name, no chat name in Settings and nothing of the chat loaded, also in a simulation there. Beta and lab keep the chat. Checked by: reporting check.

#### Scenario: Opening a game on production
- **WHEN** a friend opens a game on the production link
- **THEN** there is no Chat button and no name is asked for

#### Scenario: Opening the same game on beta
- **WHEN** the owner opens it on the beta link
- **THEN** the Chat button is there

### Requirement: Reviews start from beta
Design, UX, code and feature reviews SHALL start from the beta branch, the current state, not from production (behind) or lab (experiments). The design system describes beta only; lab work goes in once merged into beta, and at go-live the designer only writes down what beta does, asking the owner where beta and a new rule disagree (owner's rules, 5 and 6 Dec 2026). Checked by: by eye.

#### Scenario: A design review
- **WHEN** a design review is started
- **THEN** it looks at beta

### Requirement: Type and lint checks
Every push SHALL run a type check (names and properties that don't exist, wrong kinds of values) and a lint check (house rules and the map of which file uses which). Problems already known are listed and don't fail; a new one fails. delay.js and playtext.js have none. The test tools have fixed versions, so a check never changes because a tool updated itself. Checked by: GitHub checks.

#### Scenario: A typo in a function name
- **WHEN** a change calls a function that doesn't exist
- **THEN** the type check fails

### Requirement: Picture check on GitHub
After every push to beta or lab and on pull requests, GitHub SHALL draw production and the new code on the same machine and list picture changes, keeping the diff images with the run. Checked by: GitHub checks.

#### Scenario: A change moves the info box
- **WHEN** a push changes how the info box is drawn
- **THEN** the GitHub run lists the changed pictures with diff images

### Requirement: Open review findings block going live
The go-live check SHALL list any bug, risk or tidy finding still open in the review records, and finishing a go-live refuses while one is open. Checked by: go-live check (golive.sh, finish.sh).

#### Scenario: A forgotten finding
- **WHEN** a review record still has an open bug finding
- **THEN** the go-live cannot finish until it is closed

### Requirement: One-command undo of a release
A release SHALL be undoable on game day with one command (`scripts/undo-golive.sh`), which opens a pull request putting production back to before the last release while beta keeps the work; the owner merges it like any other. The go-live check warns when a go-live holds more than a week of beta work. Checked by: by eye.

#### Scenario: A release breaks on Sunday
- **WHEN** production misbehaves after a release
- **THEN** one command opens a pull request back to the previous production for the owner to merge

### Requirement: Upkeep reminders
Each session start SHALL list the outstanding maintenance: a full code review over 90 days old, a sabotage drill (planted bugs that the unit check should catch) over 30 days old, a drill score under 80%, and items waiting. A GitHub issue SHALL remind the owner too, once beta has been quiet for two days: every 4 days while something is past its limit, otherwise every 14. Checked by: harness check.

#### Scenario: Drill overdue
- **WHEN** the last drill was 31 days ago
- **THEN** the session start says it is due

#### Scenario: Actively building
- **WHEN** maintenance is waiting and beta was pushed to yesterday
- **THEN** no reminder is sent

#### Scenario: The owner closes the reminder
- **WHEN** the owner closes the issue
- **THEN** no new reminder comes for 14 days

### Requirement: A missing page file is one clear problem
If one of the page's own files doesn't arrive or doesn't run, the page SHALL show "Something didn't load · Tap to reload" and send one report naming the file, without the knock-on errors it causes. Checked by: reporting check.

#### Scenario: A file doesn't arrive
- **WHEN** drivecore.js fails to load
- **THEN** the reload banner shows and one report names drivecore.js

### Requirement: Simulator changes take effect in place
Changing the simulator's speed or start quarter SHALL take effect without reloading, and a speed change keeps the game clock where it is. Checked by: by eye.

#### Scenario: Speeding up
- **WHEN** the user changes the speed from 2x to 16x
- **THEN** the game goes on from the same moment, faster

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
