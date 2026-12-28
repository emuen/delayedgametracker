## MODIFIED Requirements

### Requirement: Final is only shown once the stream has reached the end
A game SHALL only be shown as final once it ended at least one delay ago, in the game list and in the game view. Until then the game shows no final score and no win-loss record that includes the result. Cancelled or postponed games are never shown as final, in the list or the ticker. Checked by: delay check, unit check (the exact limit, missing times, failed downloads).

#### Scenario: A game just ended
- **WHEN** a game ended 20 seconds ago and the delay is 45 seconds
- **THEN** it is not shown as final yet

#### Scenario: Opening the list right after a game ended
- **WHEN** the user opens the game list seconds after a game ended
- **THEN** the game is shown as still going, without Final or its final score

#### Scenario: A cancelled game
- **WHEN** ESPN marks a cancelled game as finished
- **THEN** it says Canceled, not Final
