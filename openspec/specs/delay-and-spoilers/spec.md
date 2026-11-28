# delay-and-spoilers Specification

## Purpose

Keep everything on the page behind the user's delayed TV stream, so nothing about any game is spoiled before the stream shows it. This is the page's reason to exist and its most important rule.

## Requirements

### Requirement: Plays are held back by the user's delay
Each play SHALL appear only once the user's delay has passed since the page first received it. The delay is set on the phone in steps of 5 and 30 seconds (0 to 15 minutes, default 45 s) and is kept between visits. Checked by: delay check.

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
A game SHALL only be shown as final once it ended at least one delay ago, in the game list and in the game view. Checked by: by eye.

#### Scenario: A game just ended
- **WHEN** a game ended 20 seconds ago and the delay is 45 seconds
- **THEN** it is not shown as final yet

### Requirement: Other games follow the same delay
Scores, alerts, the ticker and sounds for other games SHALL also wait for the user's delay. Checked by: delay check.

#### Scenario: A touchdown in another game
- **WHEN** another game scores a touchdown
- **THEN** its alert comes out no earlier than one delay after the page saw it

### Requirement: Game list hides scores by default
The game list SHALL hide scores unless the user switches them on, and live scores it does show SHALL be the scores from one delay ago. Checked by: by eye.

#### Scenario: Opening the game list
- **WHEN** the user opens the game list with scores switched off
- **THEN** no scores are shown

### Requirement: Per-team spoiler settings
Each team SHALL have a setting, cycled by tapping it: Follow (default), Not interested (shown only in the ticker), No spoilers (its results hidden everywhere). The game being watched SHALL never be affected by these settings. Settings are kept on the phone. Checked by: by eye.

#### Scenario: A No spoilers team plays
- **WHEN** a team set to No spoilers is in another game
- **THEN** that game's score never appears in the game list, the ticker or alerts

#### Scenario: Watching a No spoilers team
- **WHEN** the user opens a game involving a No spoilers team
- **THEN** the game view works as normal

### Requirement: Syncing to the stream
The user SHALL be able to line the page up with the stream by tapping a play when it happens on TV; the delay grows by the time since that play appeared. Checked by: by eye.

#### Scenario: Page is ahead of the stream
- **WHEN** the user taps sync on a play 8 seconds after it appeared, as it happens on TV
- **THEN** the delay grows by 8 seconds
