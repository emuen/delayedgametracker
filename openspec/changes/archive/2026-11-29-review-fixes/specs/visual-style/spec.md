# Spec Delta

## MODIFIED Requirements

### Requirement: Neutral frame, teams bring the colour
The page SHALL use a neutral frame (off-white, black number plates, no browns) with signal yellow only for the ball tab and the line to gain, and red only for changes of possession and missed or blocked kicks (the ball changes hands). Sacks and lost yards get a neutral chip; the minus sign says it (owner's choice, 29 Nov 2026). Team colours are used only for team identity. Checked by: by eye.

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

## ADDED Requirements

### Requirement: Charts use the page's fonts
The charts and the info box SHALL use the page's own fonts (Big Shoulders Display for numbers and labels, Work Sans for text), and pictures drawn before the fonts arrive are redrawn. Checked by: by eye.

#### Scenario: Slow font download
- **WHEN** the fonts arrive after the first picture was drawn
- **THEN** the picture is redrawn in the page's fonts
