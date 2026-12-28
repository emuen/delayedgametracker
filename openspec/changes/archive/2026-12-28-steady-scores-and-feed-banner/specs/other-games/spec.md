## ADDED Requirements

### Requirement: A steady ticker
The ticker SHALL never dim as a whole; only finished games' chips step back. Chips are ordered live, upcoming, finished, and a score never moves a chip: it scrolls into view instead. The team with the ball is marked with the ball dot. Checked by: by eye.

#### Scenario: A score in the last chip
- **WHEN** a game at the end of the ticker scores
- **THEN** the ticker scrolls to that chip and the order stays the same
