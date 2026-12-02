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
