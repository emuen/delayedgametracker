# Spec Delta

## MODIFIED Requirements

### Requirement: Scoring chips
A score in another game SHALL show a chip in short words, such as "TD · J.Gibbs, 12 yds", for 10 seconds, scrolled into view. Tapping it opens the scoring drive in the drive card, with outcome and top contributors underneath. Names are read the same whether ESPN writes them short or in full. Checked by: rules check (names), by eye.

#### Scenario: Tapping a scoring chip
- **WHEN** the user taps a touchdown chip
- **THEN** the scoring drive opens on its still picture, with the outcome and top contributors below

#### Scenario: Full names in another game
- **WHEN** ESPN writes "Caleb Williams pass to Rome Odunze for 12 yards, TOUCHDOWN"
- **THEN** the chip reads "C.Williams to R.Odunze, 12 yds"

## ADDED Requirements

### Requirement: Injury scene
In a live game, when ESPN reports a player injured on the play, the 3D chart SHALL show the player going down where the play ended and two small medic robots carrying him off on a stretcher, with the ice cream vendor's shout in the stands if sounds are on. Kept by the owner's choice (29 Nov 2026). Checked by: by eye.

#### Scenario: A player is hurt on the play
- **WHEN** a live play says a player was injured during the play
- **THEN** the injury scene plays during the hold after the play
