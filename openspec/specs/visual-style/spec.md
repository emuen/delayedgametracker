# visual-style Specification

## Purpose

The "Ballpark × Station" look (chosen Nov 2026): a professional, calm frame that lets team colours stand out, in light and dark, and holds up on a phone. Colour values and type live in the project guide; this spec holds the rules.

## Requirements

### Requirement: Neutral frame, teams bring the colour
The page SHALL use a neutral frame (off-white, black number plates, no browns) with signal yellow only for the ball tab and the line to gain, and red only for changes of possession and missed or blocked kicks (the ball changes hands). Sacks and lost yards get a neutral chip; the minus sign says it (owner's choice, 29 Nov 2026). Team colours are used only for team identity. Checked by: visual check.

#### Scenario: A team with yellow colours
- **WHEN** a team's own colours are shown
- **THEN** they appear only on that team's badges, frames and plays

#### Scenario: A sack
- **WHEN** a sack loses 7 yards
- **THEN** the chip reads "Sack, −7 yds" in a neutral colour, not red

### Requirement: Light and dark modes
The page SHALL follow the phone's light or dark setting, with the dark "Blue-hour slate" look; both modes are checked for every UI change. Drive pictures redraw when the phone switches. Checked by: UI check (both modes).

#### Scenario: Phone in dark mode
- **WHEN** the phone is set to dark mode
- **THEN** the page, charts and info box use the dark look

#### Scenario: Sunset switch
- **WHEN** the phone switches to dark mode while a game is open
- **THEN** the drive pictures redraw in the dark look

### Requirement: Edge-to-edge phone layout
Nothing SHALL be wider than the screen. Controls SHALL keep at least 8 px from the screen edge; charts, dock and overlays run edge to edge on purpose. Checked by: UI check.

#### Scenario: Narrow phone
- **WHEN** the page is shown on a 390 px wide screen
- **THEN** nothing scrolls sideways

### Requirement: Big enough to tap
Every tap target SHALL be at least 44 px (a label around a switch counts). Checked by: UI check.

#### Scenario: Settings switches
- **WHEN** the user taps a switch's label
- **THEN** it toggles, and the target is at least 44 px tall

### Requirement: No browser defaults, no cut-off text
Controls SHALL get their look from the page's own styles, never the browser's native look. Text SHALL never be cut off without an ellipsis; long team names use the nickname. Checked by: UI check.

#### Scenario: A long team name
- **WHEN** a team name doesn't fit
- **THEN** the nickname is used, or the text ends in an ellipsis

### Requirement: Sheets lock the page behind
When a sheet opens over the page, the page behind SHALL NOT scroll. Checked by: by eye.

#### Scenario: Scrolling in the settings sheet
- **WHEN** the user scrolls inside an open sheet
- **THEN** the page behind stays still

### Requirement: Calm, readable screen
The page SHALL avoid things moving without reason, inconsistent labels, clutter, and too little time to read. Checked by: by eye.

#### Scenario: Between plays
- **WHEN** no play is animating
- **THEN** nothing on screen moves without the user asking

### Requirement: Charts use the page's fonts
The charts and the info box SHALL use the page's own fonts (Big Shoulders Display for numbers and labels, Work Sans for text), and pictures drawn before the fonts arrive are redrawn. Checked by: UI check (fonts), by eye (redraw when fonts arrive late).

#### Scenario: Slow font download
- **WHEN** the fonts arrive after the first picture was drawn
- **THEN** the picture is redrawn in the page's fonts
