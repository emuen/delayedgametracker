# other-games Specification

## Purpose

Keep the user up to date on other games without distracting from or spoiling the main game.

## Requirements

### Requirement: The main game comes first
The main game SHALL be the most important thing on screen; other games are shown in a dock (ticker) at the bottom. Checked by: UI check.

#### Scenario: Busy Sunday
- **WHEN** several other games score at once
- **THEN** they appear in the dock, and the main game's chart and info box stay in place

### Requirement: Alerts hold while a play is under way
Other-game alerts SHALL wait silently while a play in the main game is under way (from the snap to the settled result) and come out between plays. No "waiting" indicator is shown. Checked by: delay check.

#### Scenario: A touchdown elsewhere during a snap
- **WHEN** another game scores while a main-game play is animating
- **THEN** the alert appears after the play has settled, with no waiting sign before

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

### Requirement: Sounds only when live
The page SHALL play a chime for other-game scores, a doink sound for kicks off the post, and a sack shout easter egg for the Colts, only if sounds are on. The chime and the sack shout play only in live games; the doink also plays when a drive is replayed in the drive card (owner's choice, 2 Dec 2026). Checked by: rules check (sound switches), by eye (live only).

#### Scenario: Watching a replay
- **WHEN** the user replays an old drive
- **THEN** no chime or sack shout plays, and a kick off the post still doinks if sounds are on

### Requirement: Injury scene
In a live game, when ESPN reports a player injured on the play, the 3D chart SHALL show the player going down where the play ended and two small medic robots carrying him off on a stretcher, with the ice cream vendor's shout in the stands if sounds are on. Kept by the owner's choice (29 Nov 2026). Checked by: by eye.

#### Scenario: A player is hurt on the play
- **WHEN** a live play says a player was injured during the play
- **THEN** the injury scene plays during the hold after the play

### Requirement: A steady ticker
The ticker SHALL never dim as a whole; only finished games' chips step back. Chips are ordered live, upcoming, finished, and a score never moves a chip: it scrolls into view instead. The team with the ball is marked with the ball dot. Checked by: by eye.

#### Scenario: A score in the last chip
- **WHEN** a game at the end of the ticker scores
- **THEN** the ticker scrolls to that chip and the order stays the same
