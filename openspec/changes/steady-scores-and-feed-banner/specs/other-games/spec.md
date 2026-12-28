## ADDED Requirements

### Requirement: A steady ticker
The ticker SHALL never dim and its chips SHALL keep their order; a new score scrolls its chip into view instead of moving it. The team with the ball is marked with the ball dot. Checked by: by eye.

#### Scenario: A score in the last chip
- **WHEN** a game at the end of the ticker scores
- **THEN** the ticker scrolls to that chip and the order stays the same
