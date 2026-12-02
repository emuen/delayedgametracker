## MODIFIED Requirements

### Requirement: Four environments
The page SHALL exist as production (the `main` branch, the live page), beta (the `beta` branch, where the owner tries changes on his phone), lab (a `lab` branch, only while a bigger experiment runs) and simulation (a finished game replayed as if live, on any of them). Each branch has one copy of the code, and every push publishes the whole site within minutes. Beta and lab are marked "BETA" and "LAB" in the tab title. Checked by: publish check.

#### Scenario: Opening beta
- **WHEN** the owner opens the beta link
- **THEN** the tab title starts with BETA and the page shows the beta branch's latest work

#### Scenario: Ending an experiment
- **WHEN** an experiment is kept or dropped
- **THEN** the lab branch is merged into beta (if kept) and deleted

### Requirement: Production only on the owner's word, through the gate
Production SHALL change only when the owner says so, and only through a go-live pull request from beta into main, after the go-live gate passes: the owner approves the spec change, the checks pass with no flags, the owner confirms every difference from "known good" (text and pictures), and new rules get a test where possible. The pull request describes the release in plain words. Checked by: GitHub rule, by eye.

#### Scenario: A difference nobody asked for
- **WHEN** the go-live check shows a changed label the owner didn't ask for
- **THEN** it is fixed on beta before going live, and "known good" is not updated

#### Scenario: Going live
- **WHEN** the gate has passed
- **THEN** a pull request from beta into main is opened, and it merges only when the owner taps Merge after the checks are green on it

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

## ADDED Requirements

### Requirement: Only the owner merges into main
Only the owner SHALL be able to merge into main (a GitHub rule he set, 2 Dec 2026). Go-live and hotfix pull requests never merge by themselves; his tap on Merge, once the checks are green, is the approval. Checked by: GitHub rule.

#### Scenario: Checks green on the go-live pull request
- **WHEN** the checks turn green on a go-live pull request
- **THEN** it waits for the owner to tap Merge

### Requirement: Production problems reach the owner
Production and beta SHALL report page errors and quiet problems (the feed failing or stalling in a live game, ESPN's drive result missing, 3D trouble, a broken roster file) to Sentry, which emails the owner. A page visit sends at most 10 reports. The lab, simulations, copies on other addresses and the checks never report (owner's request, 2 Dec 2026). Checked by: reporting check.

#### Scenario: A page error on production
- **WHEN** a script error happens on the production page
- **THEN** Sentry receives a report marked production

#### Scenario: A simulation or the lab
- **WHEN** an error happens in a simulation or on the lab link
- **THEN** nothing is sent

### Requirement: Reports never spoil
Error reports SHALL never carry game details: no screen recordings, no record of taps or console lines, error texts that could hold play text are withheld, and details are numbers and short codes only. Checked by: reporting check.

#### Scenario: An error message made from play text
- **WHEN** an error's message could contain play text
- **THEN** the report shows "text withheld" and keeps only the file and line

### Requirement: Game-day watcher
Once a day, and every hour through the NFL game windows (owner's choice, 2 Dec 2026), a GitHub job SHALL check that ESPN's live feed still has every field the page reads and, while a game is live, that production starts on it without errors. Each run checks in with Sentry. Checked by: by eye (first runs after go-live).

#### Scenario: ESPN changes its feed
- **WHEN** a field the page reads is missing from ESPN's feed
- **THEN** the run fails, and Sentry and GitHub tell the owner

#### Scenario: The watcher stops running
- **WHEN** no check-in reaches Sentry on schedule
- **THEN** Sentry tells the owner
