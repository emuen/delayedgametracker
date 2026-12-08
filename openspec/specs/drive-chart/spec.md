# drive-chart Specification

## Purpose

How a drive is drawn on the chart, so the user can see at a glance where the drive went, what changed hands and what counted.

## Requirements

### Requirement: Clean field markings
The chart SHALL show a drive start stripe without a flag and a yellow line to gain, and SHALL NOT show a line of scrimmage or a resting football. Checked by: visual check.

#### Scenario: Still picture of a drive
- **WHEN** a drive's still picture is shown
- **THEN** it has a start stripe and a yellow line to gain, and no line of scrimmage

### Requirement: Lanes in a fixed order
Each play SHALL have its own lane with fixed spacing, newest play nearest. On long drives older plays slide off the far side. Checked by: visual check.

#### Scenario: A 15-play drive
- **WHEN** a drive has more plays than fit
- **THEN** the newest plays stay in view and the oldest slide off the far side

### Requirement: One look for every change of possession
Every change of possession SHALL get the same look: a red mark, the recovering team's colour, and a red banner naming it. Red is used only for this. Checked by: play check (banner text), visual check (drawing).

#### Scenario: An interception
- **WHEN** a pass is intercepted
- **THEN** a red mark and a red banner name the interception, drawn in the intercepting team's colour

### Requirement: Defensive scores in the scoring team's colour
A defensive or special teams score SHALL show its banner (TOUCHDOWN, SAFETY ...) in the scoring team's colour. Chips are plain (see "Plain chips"); a safety's banner is in the defence's colour. Checked by: visual check.

#### Scenario: Pick six
- **WHEN** an interception is returned for a touchdown
- **THEN** the banner is in the defence's team colour and the chip is plain

#### Scenario: Safety
- **WHEN** the offence is tackled in its own end zone
- **THEN** the SAFETY banner is in the defending team's colour

### Requirement: Plays wiped out by a penalty
A play wiped out by a penalty SHALL animate as it happened, then be redrawn as the penalty; the wiped-out play does not stay on the chart. Checked by: play check (labels), visual check (redrawn as the penalty), by eye (animation).

#### Scenario: Holding wipes out a long run
- **WHEN** a 30-yard run is called back for holding
- **THEN** the run animates, then the lane shows the holding penalty instead

### Requirement: 3D picture with a flat fallback
The chart SHALL be drawn in 3D, and fall back automatically to a flat drawing on phones that can't draw 3D, with the same information, including when the phone drops the 3D drawing mid-session, and in the ticker's scoring drives. Checked by: visual check (both modes), by eye (fallback mid-session).

#### Scenario: A phone without 3D
- **WHEN** 3D drawing is not available
- **THEN** the flat chart shows the same drive with the same labels

#### Scenario: 3D drops out mid-game
- **WHEN** the phone loses the 3D drawing
- **THEN** the flat chart is shown instead of a black picture

### Requirement: Plain chips
Chips on the drive chart SHALL never use a team colour or a white ring; team colours belong to the banners. A big play (20+ yards) and a touchdown get a chip 1.4 times bigger from the start, with no grow-in (owner's choice, 6 Dec 2026). Checked by: visual check, unit check.

#### Scenario: A 35-yard catch
- **WHEN** a pass gains 35 yards
- **THEN** its chip is plain and 1.4 times the normal size
