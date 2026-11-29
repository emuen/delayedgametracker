# Spec Delta

## MODIFIED Requirements

### Requirement: Plays are held back by the user's delay
Each play SHALL appear only once the user's delay has passed since the page first received it. The delay is set on the phone in steps of 5 and 30 seconds (0 to 15 minutes, default 45 s) and is kept between visits. A play ESPN sends without a time is timed from when the page received it. Checked by: delay check.

#### Scenario: A play is not yet due
- **GIVEN** a delay of 45 seconds
- **WHEN** the page received a play 40 seconds ago
- **THEN** the play, its drive result and its score change are not shown anywhere

#### Scenario: A play becomes due
- **GIVEN** a delay of 45 seconds
- **WHEN** the page received a play 46 seconds ago
- **THEN** the play is shown

#### Scenario: The delay is made longer
- **WHEN** the user raises the delay
- **THEN** plays that are now newer than the delay disappear again until they are due

#### Scenario: A play without an ESPN time
- **WHEN** the user opens a game and ESPN sent a play with no time
- **THEN** that play, and the plays before it, wait for the delay from when the page received them

### Requirement: Final is only shown once the stream has reached the end
A game SHALL only be shown as final once it ended at least one delay ago, in the game list and in the game view. Until then the game shows no final score and no win-loss record that includes the result. Cancelled or postponed games are never shown as final, in the list or the ticker. Checked by: delay check.

#### Scenario: A game just ended
- **WHEN** a game ended 20 seconds ago and the delay is 45 seconds
- **THEN** it is not shown as final yet

#### Scenario: Opening the list right after a game ended
- **WHEN** the user opens the game list seconds after a game ended
- **THEN** the game is shown as still going, without Final or its final score

#### Scenario: A cancelled game
- **WHEN** ESPN marks a cancelled game as finished
- **THEN** it says Canceled, not Final

### Requirement: Other games follow the same delay
Scores, alerts, the ticker and sounds for other games SHALL also wait for the user's delay. When the user raises the delay, the ticker freezes on what it shows until the stream has caught up; scores never go backwards (owner's choice, 29 Nov 2026). Checked by: delay check.

#### Scenario: A touchdown in another game
- **WHEN** another game scores a touchdown
- **THEN** its alert comes out no earlier than one delay after the page saw it

#### Scenario: Delay raised by 30 seconds
- **WHEN** the user adds 30 seconds to the delay
- **THEN** the ticker shows no new scores, alerts or sounds for 30 seconds, then carries on

## ADDED Requirements

### Requirement: Raising the delay re-times a waiting play
When the user raises the delay, a play that is already lined up to animate SHALL be re-timed to the new delay; nothing lands before it. Checked by: delay check.

#### Scenario: Raising the delay just before a play lands
- **WHEN** a play is due in 5 seconds and the user adds 30 seconds
- **THEN** the play lands 35 seconds from now, not in 5

### Requirement: Later edits to a shown play wait for the delay
When ESPN changes the wording of a play that is already shown (for example adding a review ruling or the extra-point result), the new wording SHALL only show once the change itself is a full delay old. Only the wording is held back for now. Checked by: delay check.

#### Scenario: Review ruling added later
- **WHEN** ESPN adds "the ruling on the field was upheld" to a shown play
- **THEN** the page keeps the old wording until that change is one delay old
