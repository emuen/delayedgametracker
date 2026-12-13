## ADDED Requirements

### Requirement: Player ranks never spoil
The key players' NFL ranks SHALL follow the same rule as the team ranks: while any game this week is under way, ended less than one delay ago, or a No spoilers team has played, the ranks from before this week's games show, marked "NFL rank before this week's games", or a note if there are none. Checked by: unit check, UI check.

#### Scenario: Other games under way
- **WHEN** another game this week is under way
- **THEN** the player ranks shown are from before this week's games, and say so
