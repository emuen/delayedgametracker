# Spec Delta

## ADDED Requirements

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
