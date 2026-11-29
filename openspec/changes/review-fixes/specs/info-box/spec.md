# Spec Delta

## MODIFIED Requirements

### Requirement: Fixed size with room for photo cards
The info box SHALL keep one size from play to play, with room for two photo cards to its right and three lines of text; three players' cards overlap in that room, first named on top. Players appear as number plates in the text, for short and full names alike. Checked by: by eye (size and cards).

#### Scenario: Plays of different length
- **WHEN** the user steps from a short play text to a normal-length one
- **THEN** the info box does not change size

#### Scenario: Three players named
- **WHEN** a play names a passer, a receiver and a tackler
- **THEN** three overlapping cards fit in the room for two, the passer's on top


## ADDED Requirements

### Requirement: The play's text is never cut
Reading the whole play SHALL come before a steady box size and before the photos (owner's call, 29 Nov 2026). A play that wouldn't fit gives up card room (one card, then none) and only then makes the box taller. Checked by: play check (full text), by eye.

#### Scenario: A very long play
- **WHEN** a play has several laterals and fumbles
- **THEN** the box gives up the card room and grows taller so every word is readable

### Requirement: Notes get their own line
A note about the play (a review ruling, a fake punt, a timeout) SHALL get its own line in the info box, in grey, below the play text, never squeezed onto the top line. Checked by: by eye (picture sheet).

#### Scenario: A reversed challenge
- **WHEN** a play was reversed on a challenge
- **THEN** "challenge by LAC: reversed" sits on its own line, in full
