# info-box Specification

## Purpose

The info box tells the user in plain words what happened on the play shown, and the chips label results on the chart. Both must be quick to read on a phone during a game.

## Requirements

### Requirement: Info box placement
The info box SHALL sit fixed at the top of the chart with no pointer to the play. Checked by: by eye.

#### Scenario: Stepping through plays
- **WHEN** the user steps from one play to the next
- **THEN** the info box stays in the same place

### Requirement: Plain words with bold key words
The info box SHALL use plain words, with key words in bold in the normal text colour. Result text SHALL never be coloured; team colours are only for team identity. Checked by: play check (text), by eye (styling).

#### Scenario: A sack
- **WHEN** a sack is shown
- **THEN** the key words are bold in the normal text colour, not red

### Requirement: Short chips with a true minus sign
Chips on the chart SHALL use short words, for example "18 yds", "−5 yd return", "TD, 92 yds", "FLAG DAL, 5 yds", "Fair catch", "Kneel". Negative numbers use a true minus sign (−), not a hyphen. Checked by: play check.

#### Scenario: A loss on a return
- **WHEN** a return loses 5 yards
- **THEN** the chip reads "−5 yd return" with a true minus sign

### Requirement: Fixed size with room for photo cards
The info box SHALL keep one size from play to play, with room for two photo cards to its right and three lines of text; three players' cards overlap in that room, first named on top. Players appear as number plates in the text, for short and full names alike. Checked by: by eye (size and cards).

#### Scenario: Plays of different length
- **WHEN** the user steps from a short play text to a normal-length one
- **THEN** the info box does not change size

#### Scenario: Three players named
- **WHEN** a play names a passer, a receiver and a tackler
- **THEN** three overlapping cards fit in the room for two, the passer's on top

### Requirement: Enough time to read
Each play's result SHALL stay on screen long enough to read before the next play replaces it. Checked by: play check (hold time).

#### Scenario: Live animation of a play
- **WHEN** a play has finished animating
- **THEN** its result holds on screen before anything else moves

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
