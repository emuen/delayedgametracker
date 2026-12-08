## ADDED Requirements

### Requirement: The drive list steers the chart
The drive list SHALL be one row per drive, with no play-by-play under it; the chart is where a drive is read. Tapping an earlier drive shows it in the chart (its row outlined in signal yellow), brings the chart into view and shows an "Earlier drive · Back to live drive" bar above it; tapping Back to live or the newest drive returns to live, and opening another game starts on the live drive. "Just happened on TV" sits right under the card. Checked by: UI check.

#### Scenario: Looking back at an earlier drive
- **WHEN** the user taps an earlier drive in the list
- **THEN** the chart shows that drive with the Back to live bar, and new plays still animate once the user goes back to live

### Requirement: The play's full text while stepping
While the user steps through plays, the drive card SHALL show the play's full text under the controls, in the game view and in the ticker sheet, never ahead of the delay. Checked by: UI check, delay check.

#### Scenario: Stepping to a play
- **WHEN** the user steps to the third play of a drive
- **THEN** that play's full text shows under the card's controls
