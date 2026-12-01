## MODIFIED Requirements

### Requirement: Four environments
The page SHALL exist as production (the `main` branch, the live page), beta (the `beta` branch, where the owner tries changes on his phone), lab (a `lab` branch, only while a bigger experiment runs) and simulation (a finished game replayed as if live, on any of them). Each branch has one copy of the code, and every push publishes the whole site within minutes. Beta and lab are marked "BETA" and "LAB" in the tab title. Checked by: by eye.

#### Scenario: Opening beta
- **WHEN** the owner opens the beta link
- **THEN** the tab title starts with BETA and the page shows the beta branch's latest work

#### Scenario: Ending an experiment
- **WHEN** an experiment is kept or dropped
- **THEN** the lab branch is merged into beta (if kept) and deleted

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

### Requirement: Game-day hotfix
If production breaks during a game, a fix SHALL be allowed through a small pull request into main that merges once the checks pass; the fix is then merged into beta and the spec catches up at the next go-live. Checked by: by eye.

#### Scenario: Broken page on Sunday
- **WHEN** production breaks during a game
- **THEN** the fix goes live after the checks pass on its pull request, and a line is added to the pending change

### Requirement: The owner does not review code
The owner SHALL NOT be asked to read or approve code or diffs. He approves behaviour only: the rules in the spec change, the differences from "known good", and what he sees on beta. Pull requests exist only for go-live and hotfixes, and describe the release in plain words. Code quality is the job of the checks and the independent review. Checked by: by eye.

#### Scenario: Going live
- **WHEN** a batch is ready to go live
- **THEN** the owner is shown rules and differences in plain words, never code

### Requirement: Every script must load
Every JavaScript file on the branch being checked SHALL pass a syntax check in the automatic checks, so a broken file can never go live. Checked by: GitHub checks.

#### Scenario: A typo in a script
- **WHEN** a pushed script has a syntax error
- **THEN** the automatic checks turn red
