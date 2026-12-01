# environments-and-release Specification

## Purpose

Where changes are tried and how they reach the live page, so experiments stay fast and production stays reliable for the owner and three friends on game day.

## Requirements

### Requirement: Four environments
The page SHALL exist as production (the `main` branch, the live page), beta (the `beta` branch, where the owner tries changes on his phone), lab (a `lab` branch, only while a bigger experiment runs) and simulation (a finished game replayed as if live, on any of them). Each branch has one copy of the code, and every push publishes the whole site within minutes. Beta and lab are marked "BETA" and "LAB" in the tab title. Checked by: by eye.

#### Scenario: Opening beta
- **WHEN** the owner opens the beta link
- **THEN** the tab title starts with BETA and the page shows the beta branch's latest work

#### Scenario: Ending an experiment
- **WHEN** an experiment is kept or dropped
- **THEN** the lab branch is merged into beta (if kept) and deleted

### Requirement: Lab and beta need no spec
Changes in lab and beta SHALL NOT need a spec or the full test run, so trying things stays a fast loop. Each beta change gets one line in the open "pending" change, so the go-live write-up doesn't depend on memory. Checked by: by eye.

#### Scenario: A one-line request
- **WHEN** the owner asks for a small change
- **THEN** it reaches beta without a spec, and gets one line in the pending change

### Requirement: Production only on the owner's word, through the gate
Production SHALL change only when the owner says so, and only through a go-live pull request from beta into main, after the go-live gate passes: the spec change is written and approved by the owner, the checks pass with no flags, every difference from "known good" is explained in plain words and confirmed by the owner, and new rules get a test where possible (or are marked "checked by eye"). The pull request's description is the release in plain words, never code. Checked by: by eye.

#### Scenario: A difference nobody asked for
- **WHEN** the go-live check shows a changed label the owner didn't ask for
- **THEN** it is fixed on beta before going live, and "known good" is not updated

#### Scenario: Going live
- **WHEN** the gate has passed
- **THEN** a pull request from beta into main is opened and merges once the checks are green on it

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
If production breaks during a game, a fix SHALL be allowed through a small pull request into main that merges once the checks pass; the fix is then merged into beta and the spec catches up at the next go-live. Checked by: by eye.

#### Scenario: Broken page on Sunday
- **WHEN** production breaks during a game
- **THEN** the fix goes live after the checks pass on its pull request, and a line is added to the pending change

### Requirement: Experiments stay short
A lab experiment SHALL either become the next beta (with beta's fixes copied in) or be deleted; it is not kept running alongside for long. Checked by: by eye.

#### Scenario: Experiment kept
- **WHEN** the owner decides to keep a lab experiment
- **THEN** it becomes the next beta

### Requirement: The code review also judges craft
Every code review SHALL also judge how the code is built: readable, simple, well structured, fast on a phone and testable, for the code it reviews. Checked by: by eye.

#### Scenario: Hard-to-maintain code
- **WHEN** the review finds code that works but is hard to maintain
- **THEN** it is recorded as a craft finding with a suggested fix

### Requirement: Craft findings go to a maintenance backlog
Craft findings SHALL never block a go-live; they go to the maintenance backlog and are worked through as beta changes that don't change behaviour. The owner wants the code maintainable, old and new (29 Nov 2026). Checked by: finish script.

#### Scenario: Craft finding at go-live
- **WHEN** a go-live review records a craft finding
- **THEN** the go-live finishes and the finding is added to the backlog

### Requirement: Roster updates are checked
The daily roster update SHALL keep the old roster if the new one looks incomplete, and the automatic checks SHALL also run after the bots' commits, so the latest commit always has a result. Checked by: GitHub checks.

#### Scenario: A broken roster download
- **WHEN** the roster source returns far fewer players than before
- **THEN** the old roster is kept and the update fails visibly
