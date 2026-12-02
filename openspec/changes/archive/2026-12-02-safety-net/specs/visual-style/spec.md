## MODIFIED Requirements

### Requirement: Neutral frame, teams bring the colour
The page SHALL use a neutral frame (off-white, black number plates, no browns) with signal yellow only for the ball tab and the line to gain, and red only for changes of possession and missed or blocked kicks (the ball changes hands). Sacks and lost yards get a neutral chip; the minus sign says it (owner's choice, 29 Nov 2026). Team colours are used only for team identity. Checked by: visual check.

#### Scenario: A team with yellow colours
- **WHEN** a team's own colours are shown
- **THEN** they appear only on that team's badges, frames and plays

#### Scenario: A sack
- **WHEN** a sack loses 7 yards
- **THEN** the chip reads "Sack, −7 yds" in a neutral colour, not red

### Requirement: Charts use the page's fonts
The charts and the info box SHALL use the page's own fonts (Big Shoulders Display for numbers and labels, Work Sans for text), and pictures drawn before the fonts arrive are redrawn. Checked by: UI check (fonts), by eye (redraw when fonts arrive late).

#### Scenario: Slow font download
- **WHEN** the fonts arrive after the first picture was drawn
- **THEN** the picture is redrawn in the page's fonts
