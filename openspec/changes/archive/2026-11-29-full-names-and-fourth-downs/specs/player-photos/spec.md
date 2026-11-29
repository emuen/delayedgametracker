# Spec Delta

## MODIFIED Requirements

### Requirement: Card photos of the players named
Next to the info box, the page SHALL show Card photos of the players named in the text on screen, in naming order, never ahead of the text, whether the text uses short names ("C.Williams") or full names ("Caleb Williams"). A player named twice gets one card. A Card has a team-colour frame and the jersey number on a tab over the bottom edge. A name that matches no player, or more than one, gets no card. Checked by: rules check (names), by eye (cards).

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
