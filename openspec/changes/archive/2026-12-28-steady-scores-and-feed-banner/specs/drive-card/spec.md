## ADDED Requirements

### Requirement: Red drive results mean the ball changed hands
In the drive list a result SHALL be red only when the ball changed hands: interception, fumble, downs, missed or blocked field goal, blocked punt. A turnover returned for a touchdown ("Pick-six", "Fumble return TD") is a score for the defence and stays neutral. Checked by: rules check.

#### Scenario: A punt and an interception
- **WHEN** one drive ends in a punt and the next in an interception
- **THEN** only "Interception" is red
