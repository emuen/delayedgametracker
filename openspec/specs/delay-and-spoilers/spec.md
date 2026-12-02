# delay-and-spoilers Specification

## Purpose

Keep everything on the page behind the user's delayed TV stream, so nothing about any game is spoiled before the stream shows it. This is the page's reason to exist and its most important rule.

## Requirements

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

### Requirement: Opening a game mid-way never spoils
When a game is opened while already under way, plays the page did not see arrive SHALL be timed from when they happened plus ESPN's usual lag, so only plays at least one delay old are shown. Checked by: delay check.

#### Scenario: Opening a live game
- **WHEN** the user opens a game that is in the third quarter
- **THEN** only plays that happened at least one delay (plus the usual feed lag) ago are shown

### Requirement: Stats follow the delay
The stats tabs SHALL show the game's numbers as they stood one delay ago, and say how long until they catch up when no such numbers exist yet. Checked by: delay check.

#### Scenario: Stats right after opening
- **WHEN** the page has no stats that are a full delay old
- **THEN** the stats tab says the stats catch up with the stream in about N seconds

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

### Requirement: Game list hides scores by default
The game list SHALL hide scores unless the user switches them on, and live scores it does show SHALL be the scores from one delay ago. Checked by: delay check.

#### Scenario: Opening the game list
- **WHEN** the user opens the game list with scores switched off
- **THEN** no scores are shown

### Requirement: Per-team spoiler settings
Each team SHALL have a setting, cycled by tapping it: Follow (default), Not interested (shown only in the ticker), No spoilers (its results hidden everywhere). The game being watched SHALL never be affected by these settings. Settings are kept on the phone. Checked by: delay check (No spoilers results hidden in the game list, ticker and alerts), by eye (tapping to cycle).

#### Scenario: A No spoilers team plays
- **WHEN** a team set to No spoilers is in another game
- **THEN** that game's score never appears in the game list, the ticker or alerts

#### Scenario: Watching a No spoilers team
- **WHEN** the user opens a game involving a No spoilers team
- **THEN** the game view works as normal

### Requirement: Syncing to the stream
The user SHALL be able to line the page up with the stream by tapping a play when it happens on TV; the delay grows by the time since that play appeared. Checked by: UI check.

#### Scenario: Page is ahead of the stream
- **WHEN** the user taps sync on a play 8 seconds after it appeared, as it happens on TV
- **THEN** the delay grows by 8 seconds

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
