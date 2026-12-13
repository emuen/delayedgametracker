## ADDED Requirements

### Requirement: The chart stays pinned over the drive list
Once the user has scrolled to it, the drive card (with its Back to live bar and "Just happened on TV") SHALL stick to the top of the screen while the drive list scrolls beneath it; tapping a drive does not jump the page, the tapped row stays under the finger, and redraws keep the chart's height. Not pinned on short screens (under 600 px tall: small phones, landscape phones); there, tapping a drive scrolls the chart into view. Checked by: UI check.

#### Scenario: Tapping a drive on a short screen
- **WHEN** the screen is under 600 px tall and the user taps a drive below the chart
- **THEN** the page scrolls up so the chart, now showing that drive, is in view

#### Scenario: Switching drives while scrolled down
- **WHEN** the user has scrolled down the drive list and taps another drive
- **THEN** the card stays pinned at the top and the tapped row stays where it was

### Requirement: No Back to live after the game
Once the game is over on screen (Final, a delay after the end) there SHALL be no live drive and no "Back to live drive" bar; the outlined row shows which drive is in the chart. Checked by: UI check.

#### Scenario: After the game
- **WHEN** the game is over on screen and the user taps an earlier drive
- **THEN** the chart shows it with its row outlined and no Back to live bar
