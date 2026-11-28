# environments-and-release Specification

## Purpose

Where changes are tried and how they reach the live page, so experiments stay fast and production stays reliable for the owner and three friends on game day.

## Requirements

### Requirement: Four environments
The page SHALL exist as production (the live page), beta (the owner tries changes on his phone), lab (a throwaway copy of beta for bigger experiments) and simulation (a finished game replayed as if live, on either). Beta and lab are marked "BETA" and "LAB" in the tab title. Checked by: by eye.

#### Scenario: Opening beta
- **WHEN** the owner opens the beta link
- **THEN** the tab title starts with BETA

### Requirement: Lab and beta need no spec
Changes in lab and beta SHALL NOT need a spec or the full test run, so trying things stays a fast loop. Each beta change gets one line in the open "pending" change, so the go-live write-up doesn't depend on memory. Checked by: by eye.

#### Scenario: A one-line request
- **WHEN** the owner asks for a small change
- **THEN** it reaches beta without a spec, and gets one line in the pending change

### Requirement: Production only on the owner's word, through the gate
Production SHALL change only when the owner says so, and only after the go-live gate passes: the spec change is written and approved by the owner, the play, delay and UI checks pass with no flags, every difference from "known good" is explained in plain words and confirmed by the owner, and new rules get a test where possible (or are marked "checked by eye"). Checked by: by eye.

#### Scenario: A difference nobody asked for
- **WHEN** the go-live check shows a changed label the owner didn't ask for
- **THEN** it is fixed on beta before going live, and "known good" is not updated

### Requirement: Red automatic checks block going live
The checks SHALL run automatically after every push, and a red result SHALL block going live. Checked by: GitHub checks.

#### Scenario: Checks fail on beta
- **WHEN** the automatic checks are red on the latest commit
- **THEN** nothing goes live until they are green

### Requirement: Game-day hotfix
If production breaks during a game, a fix SHALL be allowed straight to production once the play, delay and UI checks pass; the spec catches up at the next go-live. Checked by: by eye.

#### Scenario: Broken page on Sunday
- **WHEN** production breaks during a game
- **THEN** the fix goes live after the checks pass, and a line is added to the pending change

### Requirement: Experiments stay short
A lab experiment SHALL either become the next beta (with beta's fixes copied in) or be deleted; it is not kept running alongside for long. Checked by: by eye.

#### Scenario: Experiment kept
- **WHEN** the owner decides to keep a lab experiment
- **THEN** it becomes the next beta
