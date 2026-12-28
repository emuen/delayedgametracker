## MODIFIED Requirements

### Requirement: Neutral frame, teams bring the colour
The page SHALL use a neutral frame (off-white, black number plates, no browns) with signal yellow only for the ball tab and the line to gain, and red only for changes of possession and missed or blocked kicks (the ball changes hands). Sacks and lost yards get a neutral chip; the minus sign says it (owner's choice, 29 Nov 2026). Controls such as the delay dial and "Just happened on TV" are neutral. Team colours are used only for team identity. Checked by: visual check.

#### Scenario: A team with yellow colours
- **WHEN** a team's own colours are shown
- **THEN** they appear only on that team's badges, frames and plays

#### Scenario: A sack
- **WHEN** a sack loses 7 yards
- **THEN** the chip reads "Sack, −7 yds" in a neutral colour, not red

## ADDED Requirements

### Requirement: Readable type
Text on the page SHALL be at least 12 px, and the display font is used only at its real weights (700 to 900). Checked by: by eye.

#### Scenario: A small label
- **WHEN** a new label is added
- **THEN** it is 12 px or larger
