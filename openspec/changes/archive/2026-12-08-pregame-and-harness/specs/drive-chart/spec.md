## MODIFIED Requirements

### Requirement: Defensive scores in the scoring team's colour
A defensive or special teams score SHALL show its banner (TOUCHDOWN, SAFETY ...) in the scoring team's colour. Chips are plain (see "Plain chips"); a safety's banner is in the defence's colour. Checked by: visual check.

#### Scenario: Pick six
- **WHEN** an interception is returned for a touchdown
- **THEN** the banner is in the defence's team colour and the chip is plain

#### Scenario: Safety
- **WHEN** the offence is tackled in its own end zone
- **THEN** the SAFETY banner is in the defending team's colour

## ADDED Requirements

### Requirement: Plain chips
Chips on the drive chart SHALL never use a team colour or a white ring; team colours belong to the banners. A big play (20+ yards) and a touchdown get a chip 1.4 times bigger from the start, with no grow-in (owner's choice, 6 Dec 2026). Checked by: visual check, unit check.

#### Scenario: A 35-yard catch
- **WHEN** a pass gains 35 yards
- **THEN** its chip is plain and 1.4 times the normal size
