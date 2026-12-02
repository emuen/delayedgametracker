## MODIFIED Requirements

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
