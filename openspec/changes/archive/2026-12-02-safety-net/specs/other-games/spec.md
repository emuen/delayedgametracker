## MODIFIED Requirements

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

### Requirement: Sounds only when live
The page SHALL play a chime for other-game scores, a doink sound for kicks off the post, and a sack shout easter egg for the Colts, only if sounds are on. The chime and the sack shout play only in live games; the doink also plays when a drive is replayed in the drive card (owner's choice, 2 Dec 2026). Checked by: rules check (sound switches), by eye (live only).

#### Scenario: Watching a replay
- **WHEN** the user replays an old drive
- **THEN** no chime or sack shout plays, and a kick off the post still doinks if sounds are on
