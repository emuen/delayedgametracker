# player-photos Specification

## Purpose

Show who made the play with real player photos ("Card" design, live 27 Nov 2026), loaded fast enough to keep up with the game and without storing photos in the repo.

## Requirements

### Requirement: Card photos of the players named
Next to the info box, the page SHALL show Card photos of the players named in the text on screen, in naming order, never ahead of the text, whether the text uses short names ("C.Williams") or full names ("Caleb Williams"). A player named twice gets one card. A Card has a team-colour frame and the jersey number on a tab over the bottom edge. A name that matches no player, or more than one, gets no card. Checked by: rules check (names and cards in naming order), visual check (card look).

#### Scenario: A completed pass
- **WHEN** the text names the passer and then the receiver
- **THEN** the passer's card comes first and the receiver's second

#### Scenario: Full names in a scoring play
- **WHEN** the text reads "Caleb Williams pass to Rome Odunze for 12 yards, TOUCHDOWN"
- **THEN** Williams's card comes first and Odunze's second

#### Scenario: Harder full names
- **WHEN** the text names "DJ Moore", "Ja'Marr Chase" or "Kenneth Walker III"
- **THEN** each gets his own card

#### Scenario: Three players named
- **WHEN** three players are named
- **THEN** the cards overlap (first named on top) rather than shrinking

### Requirement: Silhouette when there is no photo
A player without a photo SHALL get a silhouette in the same Card frame. Checked by: rules check.

#### Scenario: A practice-squad call-up
- **WHEN** a named player has no photo in the roster data
- **THEN** a silhouette card with his number is shown

### Requirement: Same faces in the ticker
The ticker's top contributors SHALL use the same Card faces. Checked by: UI check.

#### Scenario: Scoring drive story
- **WHEN** the user opens a scoring drive from the ticker
- **THEN** its top contributors show Card faces

### Requirement: Photos come from open roster data
Photos SHALL come from the open nflverse roster data and the NFL's own headshot links (no scraping), refreshed daily. No photos are stored in the repo, and one image size is used everywhere. Checked by: rules check.

#### Scenario: Daily refresh
- **WHEN** the daily roster job runs
- **THEN** the roster file is updated and no image files are added to the repo

### Requirement: Photos are ready when needed
On entering a game, the page SHALL preload photos for both teams in this order: skill players, kickers, defence, the rest of the offence, the rest of special teams. Checked by: rules check.

#### Scenario: First play of a game
- **WHEN** the first play naming the quarterback is shown
- **THEN** his photo is already loaded

### Requirement: Kept on the phone
The roster SHALL be kept on the phone and counted fresh for 4 hours, then re-checked in the background, keeping the old copy if that fails. Photos SHALL be kept until their link changes. A page refresh fetches nothing new. Checked by: rules check (kept in the phone's storage), by eye (4-hour refresh).

#### Scenario: Refreshing the page
- **WHEN** the user refreshes the page within 4 hours
- **THEN** no roster or photo is downloaded again

### Requirement: Roster download is retried
If the roster download fails, the page SHALL try again with growing pauses (at most every 5 minutes) instead of going without photos and number plates for the session. Checked by: by eye.

#### Scenario: Patchy connection at kickoff
- **WHEN** the first roster download fails
- **THEN** photos appear once a later try succeeds
