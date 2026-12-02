# scoreboard-and-game-list Specification

## Purpose

An easy-to-read scoreboard for the main game and a game list that gets the user into their game fast.

## Requirements

### Requirement: Easy-to-read score header
The score header SHALL show each team's badge above a compact score plate, a "BALL" tab on the plate of the team with the ball, and the clock in the middle. It SHALL NOT show down and distance (the info box covers it). Checked by: UI check (layout), by eye.

#### Scenario: Rams have the ball
- **WHEN** the Rams have the ball
- **THEN** the BALL tab sits on the Rams' score plate

### Requirement: Header extras stay out of the way
The delay chip SHALL sit top right; a status line SHALL appear only when something is wrong; game info SHALL sit at the bottom of Stats. Checked by: UI check.

#### Scenario: Feed is fine
- **WHEN** the feed is working
- **THEN** no status line is shown

### Requirement: Game list
The game list SHALL show team logos and nicknames, the user's games pinned on top and starred, delayed clocks on live games, and times in 24 h. It SHALL NOT show the TV network. Checked by: UI check (layout), by eye.

#### Scenario: Rams play this week
- **WHEN** the user follows the Rams and they play this week
- **THEN** the Rams game is pinned at the top with a star

### Requirement: Choosing your teams
The user SHALL be able to pick any number of their teams in Settings; all their games are pinned and starred. The teams sheet shows team logos. Checked by: UI check.

#### Scenario: Two teams picked
- **WHEN** the user picks the Rams and the Lions
- **THEN** both teams' games are pinned and starred

### Requirement: Week picker
The week picker SHALL be a sheet of number plates grouped by season part, with this week outlined, the chosen week as a dark plate, and each week's span of games. Checked by: UI check.

#### Scenario: Picking last week
- **WHEN** the user opens the week picker and taps last week
- **THEN** the list shows last week's games
