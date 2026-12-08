## ADDED Requirements

### Requirement: Pregame records never spoil
On the pregame page, a division rival's record SHALL be held back ("–") while that rival is playing, finished less than one delay ago, or is set to No spoilers and has played this week. While any record is held back, the standings are listed alphabetically without places and the matchup leaves out the division place. Checked by: UI check.

#### Scenario: A rival is playing now
- **WHEN** a division rival's game is under way while the user looks at the pregame page
- **THEN** that rival's record shows "–" and the standings are alphabetical without places

### Requirement: League ranks never spoil
The pregame league ranks SHALL only reflect games the user may already know about: while any game this week can't show its result yet, the card shows the ranks from before this week's games, marked "rank among the 32 teams before this week's games". Checked by: unit check.

#### Scenario: Other games under way
- **WHEN** other games this week are under way or ended less than one delay ago
- **THEN** the ranks shown are the ones from before this week's games, and say so

### Requirement: Season averages are not game stats
The season averages ESPN sends before kickoff SHALL be shown only as "Season per game" on the pregame page, never as the game's own stats after kickoff. Checked by: UI check.

#### Scenario: First minute after kickoff
- **WHEN** a game has just kicked off and no game stats are a full delay old yet
- **THEN** the stats tab does not show the season averages as game stats

### Requirement: Team card and bye week results follow the game list's rules
A team card's schedule and the bye week card's records SHALL follow the game list's spoiler rules: a result shows only with scores on, neither team set to No spoilers, and the game ended at least one delay ago (or long ago); otherwise the schedule says "Played", or "Live" while under way, and a bye team shows no record. Checked by: UI check (team card), delay check (bye week).

#### Scenario: A game that just ended
- **WHEN** a team's game ended less than one delay ago
- **THEN** its team card says "Played" instead of the result

#### Scenario: Bye team whose last game just ended
- **WHEN** the week before's game of a bye team hasn't ended at least one delay ago
- **THEN** the bye week card shows no record for that team
