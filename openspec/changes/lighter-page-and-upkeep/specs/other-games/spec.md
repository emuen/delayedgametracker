## MODIFIED Requirements

### Requirement: Scoring chips
A score in another game SHALL show a chip in short words, such as "TD · J.Gibbs, 12 yds", for 10 seconds, scrolled into view. It names the player who scored (returner, last ball carrier after a lateral; on a safety the tackler), read the same whether ESPN writes names short or in full. Tapping it opens the scoring drive in the drive card, with outcome and top contributors underneath. Checked by: unit check and rules check (names), by eye.

#### Scenario: Tapping a scoring chip
- **WHEN** the user taps a touchdown chip
- **THEN** the scoring drive opens on its still picture, with the outcome and top contributors below

#### Scenario: Full names in another game
- **WHEN** ESPN writes "Caleb Williams pass to Rome Odunze for 12 yards, TOUCHDOWN"
- **THEN** the chip reads "C.Williams to R.Odunze, 12 yds"

#### Scenario: A kickoff returned for a touchdown
- **WHEN** a kickoff is returned 95 yards for a touchdown
- **THEN** the chip names the returner, not the kicker
