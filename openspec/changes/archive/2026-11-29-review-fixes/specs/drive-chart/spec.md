# Spec Delta

## MODIFIED Requirements

### Requirement: Defensive scores in the scoring team's colour
A defensive or special teams score SHALL be drawn in the scoring team's colour. A safety is a defensive score: its chip and banner are in the defence's colour. Checked by: by eye (picture sheet).

#### Scenario: Pick six
- **WHEN** an interception is returned for a touchdown
- **THEN** the return is drawn in the defence's team colour

#### Scenario: Safety
- **WHEN** the offence is tackled in its own end zone
- **THEN** the SAFETY banner is in the defending team's colour

### Requirement: 3D picture with a flat fallback
The chart SHALL be drawn in 3D, and fall back automatically to a flat drawing on phones that can't draw 3D, with the same information, including when the phone drops the 3D drawing mid-session, and in the ticker's scoring drives. Checked by: by eye (picture sheet in both modes).

#### Scenario: A phone without 3D
- **WHEN** 3D drawing is not available
- **THEN** the flat chart shows the same drive with the same labels

#### Scenario: 3D drops out mid-game
- **WHEN** the phone loses the 3D drawing
- **THEN** the flat chart is shown instead of a black picture
