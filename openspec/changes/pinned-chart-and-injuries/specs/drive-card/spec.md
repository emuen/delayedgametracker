## ADDED Requirements

### Requirement: The chart stays pinned over the drive list
Once the user has scrolled to it, the drive card (with its Back to live bar and "Just happened on TV") SHALL stick to the top of the screen while the drive list scrolls beneath it; tapping a drive does not jump the page, the tapped row stays under the finger, and redraws keep the chart's height. Not pinned on short screens (landscape phones). Checked by: UI check.

#### Scenario: Switching drives while scrolled down
- **WHEN** the user has scrolled down the drive list and taps another drive
- **THEN** the card stays pinned at the top and the tapped row stays where it was

### Requirement: No Back to live after the game
Once the game is over on screen (Final, a delay after the end) there SHALL be no live drive and no "Back to live drive" bar; the outlined row shows which drive is in the chart. Checked by: UI check.

#### Scenario: After the game
- **WHEN** the game is over on screen and the user taps an earlier drive
- **THEN** the chart shows it with its row outlined and no Back to live bar
