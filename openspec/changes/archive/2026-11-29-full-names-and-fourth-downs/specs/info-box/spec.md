# Spec Delta

## MODIFIED Requirements

### Requirement: Fixed size with room for photo cards
The info box SHALL keep one size on every play, always leaving room for two player photo cards to its right. With three players named, the cards SHALL be drawn a little smaller and overlap in that same room, first named on top. Players appear as number plates in the text, for short and full names alike. Checked by: rules check (number plates), by eye (size and cards).

#### Scenario: Plays of different length
- **WHEN** the user steps from a short play text to a long one
- **THEN** the info box does not change size

#### Scenario: Three players named
- **WHEN** a play names a passer, a receiver and a tackler
- **THEN** three overlapping cards fit in the room for two, the passer's on top
