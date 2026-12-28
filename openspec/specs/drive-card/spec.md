# drive-card Specification

## Purpose

The drive card is one shared component (the drive chart, its summary line, info box and controls) so a drive looks and behaves the same wherever it is shown.

## Requirements

### Requirement: The drive card behaves the same everywhere
The drive card SHALL offer the same controls and behaviour in every place it is used (the game view and the ticker sheet). A place MAY change how the card opens and what sits around it, never what the user can do with it. New chart features go into the card, never into one place. Checked by: UI check.

#### Scenario: Comparing the two places
- **WHEN** the same drive is opened in the game view and in the ticker sheet
- **THEN** both cards offer the same controls

### Requirement: The card opens on the still picture
The drive card SHALL open on the still picture of the whole drive in every place; nothing plays automatically. Checked by: UI check.

#### Scenario: Opening a scoring drive from the ticker
- **WHEN** the user taps a scoring chip in the ticker
- **THEN** the card opens on the still picture, not a replay

### Requirement: Replay and stop
The card SHALL offer "Replay drive", which animates the drive play by play, and "Stop" while it runs. Checked by: UI check.

#### Scenario: Replaying
- **WHEN** the user taps Replay drive
- **THEN** the drive animates and the button becomes Stop

### Requirement: Stepping through plays
The user SHALL be able to step through a drive's plays with ◀ ▶ buttons, a sideways swipe on the chart, or a tap on a play's lane. A counter shows "Play 3 of 8", with kickoffs and punts named. "Whole drive" returns to the still picture. Checked by: UI check.

#### Scenario: Swiping
- **WHEN** the user swipes left on the chart
- **THEN** the next play is shown and the counter moves on by one

#### Scenario: Back to the whole drive
- **WHEN** the user taps Whole drive
- **THEN** the still picture of the whole drive is shown again

### Requirement: The game view pauses while the card is busy
While the user is replaying or stepping in the game view, the page SHALL pause its updates and the live animation, and resume when the card is idle. Adding any other place-specific option needs the owner's OK. Checked by: UI check.

#### Scenario: A new play arrives during a replay
- **WHEN** a new play becomes due while the user is replaying a drive in the game view
- **THEN** the replay is not interrupted and the new play is shown once the card is idle

### Requirement: Ticker extras stay outside the card
In the ticker sheet, the title, score line and top contributors SHALL sit outside the card. Checked by: UI check.

#### Scenario: Ticker sheet layout
- **WHEN** the ticker sheet is open
- **THEN** the score line and top contributors are shown below the card, not inside it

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

### Requirement: Red drive results mean the ball changed hands
In the drive list a result SHALL be red only when the ball changed hands: interception, fumble, downs, missed or blocked field goal, blocked punt. A turnover returned for a touchdown ("Pick-six", "Fumble return TD") is a score for the defence and stays neutral. Checked by: rules check.

#### Scenario: A punt and an interception
- **WHEN** one drive ends in a punt and the next in an interception
- **THEN** only "Interception" is red
