# Spec Delta

## ADDED Requirements

### Requirement: Returns fumbled and kept
When the returning team fumbles during a return (kickoff, punt, blocked kick or interception) and gets the ball back itself, the info box SHALL give the total return and say "fumbled and kept"; the yards before the fumble aren't shown separately. A fumble the other team recovers stays a change of possession. Checked by: play check.

#### Scenario: Blocked field goal, fumbled and kept
- **WHEN** Denver returns a blocked field goal 5 yards, fumbles, and a Denver player recovers and runs 4 more
- **THEN** the info box reads "DEN recovers · 9 yd return, fumbled and kept"
