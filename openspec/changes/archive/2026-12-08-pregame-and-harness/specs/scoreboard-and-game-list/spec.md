## ADDED Requirements

### Requirement: Pregame page
Before kickoff, a game SHALL open on one page without the Drives and Stats tabs: a "Season so far" card (record, division place, ESPN's playoff and division chances), each team's key players with photo cards, "Season per game" numbers with the team's league rank under each, both divisions' standings, and game info at the bottom. Checked by: UI check.

#### Scenario: Opening a game before kickoff
- **WHEN** the user opens a game that hasn't started
- **THEN** the pregame page shows instead of an empty drive list

#### Scenario: League ranks
- **WHEN** a team allows the fewest points per game, shared with one other team
- **THEN** its rank reads "T-1st" (key players are the season leaders in passing, rushing, receiving, sacks and tackles)

### Requirement: Team card
Tapping a team's name or badge SHALL open a sheet with the team's season schedule and its active roster (offense, defense, special teams, with photo cards), in the game view header, the pregame page (badges and standings rows), the team stats badges and the bye week card. It never opens inside another sheet or the ticker view, and not from the game list, where tapping a row opens the game. Checked by: UI check.

#### Scenario: Tapping the away team
- **WHEN** the user taps the away team's badge in the game view
- **THEN** the team card opens with its schedule and roster

#### Scenario: Inside another sheet
- **WHEN** a sheet is already open
- **THEN** tapping a team in it does not open a team card on top

### Requirement: Bye week card
At the bottom of a week's games list, a "Bye week" card SHALL list the teams without a game that week, alphabetically, each with logo, name, favourite star and the record it took into the week; tapping a team opens its team card. Checked by: UI check, delay check (records).

#### Scenario: A week with byes
- **WHEN** six teams have a bye this week
- **THEN** the card at the bottom lists all six with their records
