## ADDED Requirements

### Requirement: Pregame records never spoil
On the pregame page, a division rival's record SHALL be held back ("–") while that rival is playing, finished less than one delay ago, or is set to No spoilers and has played this week. While any record is held back, the standings are listed alphabetically without places and the matchup leaves out the division place. Checked by: UI check.

#### Scenario: A rival is playing now
- **WHEN** a division rival's game is under way while the user looks at the pregame page
- **THEN** that rival's record shows "–" and the standings are alphabetical without places

### Requirement: League ranks and chances never spoil
The pregame league ranks and playoff and division chances SHALL only reflect games the user may already know about: while any game this week is under way, ended less than one delay ago, or a No spoilers team has played, the card shows the ranks from before this week's games, marked "rank among the 32 teams before this week's games", and the chances wait with a note. A team the page can't match to this week's games or its bye list counts as playing. Checked by: unit check, UI check.

#### Scenario: Other games under way
- **WHEN** other games this week are under way or ended less than one delay ago
- **THEN** the ranks shown are the ones from before this week's games, and say so, and the chances say they show once the games match the delay

### Requirement: Season averages are not game stats
The season averages ESPN sends before kickoff SHALL be shown only as "Season per game" on the pregame page, never as the game's own stats after kickoff. Checked by: by eye (the poll keeps no box score before kickoff; no check runs the first minute after kickoff).

#### Scenario: First minute after kickoff
- **WHEN** a game has just kicked off and no game stats are a full delay old yet
- **THEN** the stats tab does not show the season averages as game stats

### Requirement: Team card and bye week results follow the game list's rules
A team card's schedule and the bye week card's records SHALL follow the game list's spoiler rules: a result shows only with scores on, neither team set to No spoilers, and the game ended at least one delay ago (or long ago); otherwise the schedule says "Live" while the game is under way or ended less than one delay ago, "Played" when it ended earlier but the result may not show, and a bye team shows no record. Checked by: UI check (team card), delay check (bye week).

#### Scenario: A game that just ended
- **WHEN** a team's game ended less than one delay ago
- **THEN** its team card still says "Live", as the game list does

#### Scenario: Bye team whose last game just ended
- **WHEN** the week before's game of a bye team hasn't ended at least one delay ago
- **THEN** the bye week card shows no record for that team
