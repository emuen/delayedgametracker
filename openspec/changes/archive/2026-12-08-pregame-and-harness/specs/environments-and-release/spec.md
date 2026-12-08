## ADDED Requirements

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
Each session start SHALL remind when a full code review is more than 90 days old, when the sabotage drill (planted bugs that the unit check should catch) is more than 30 days old, and show the maintenance backlog's size. Checked by: by eye.

#### Scenario: Drill overdue
- **WHEN** the last drill was 31 days ago
- **THEN** the session start says it is due
