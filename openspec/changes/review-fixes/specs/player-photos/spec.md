# Spec Delta

## ADDED Requirements

### Requirement: Roster download is retried
If the roster download fails, the page SHALL try again with growing pauses (at most every 5 minutes) instead of going without photos and number plates for the session. Checked by: by eye.

#### Scenario: Patchy connection at kickoff
- **WHEN** the first roster download fails
- **THEN** photos appear once a later try succeeds
