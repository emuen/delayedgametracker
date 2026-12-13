## ADDED Requirements

### Requirement: Key players' league rank
Under each pregame key player's number the page SHALL show his rank in the NFL for that stat ("4th in NFL", ties "T-12th"), from ESPN's league leaders (top 100); no rank below that or when ESPN's number differs from the one shown. Checked by: unit check, UI check.

#### Scenario: A league leader
- **WHEN** a key player is fourth in the league in rushing yards
- **THEN** "4th in NFL" shows under his number

### Requirement: Which season the ranks come from
In the playoffs the key players' rank SHALL be their final regular-season rank, marked "NFL rank in the regular season". In the preseason, week 1 and the off-season no ranks show (ESPN's list is too short then), and the game-day watcher does not treat that as a fault. Checked by: unit check.

#### Scenario: A playoff game
- **WHEN** the game is a playoff game
- **THEN** each key player shows his regular-season NFL rank, marked as such

#### Scenario: Week 1
- **WHEN** the game is in week 1
- **THEN** no NFL ranks show and nothing is reported as a problem

### Requirement: Injury report
A button under the key players ("Injury report · ARI 3 · LAC 0") SHALL open a sheet with each team's injured players from ESPN: photo card, position, injury, estimated return and status (Out, Doubtful, Questionable, Day to day, IR), most serious first; "No injuries reported" for a team without any. Only entries from before kickoff show. Checked by: UI check, unit check.

#### Scenario: Opening the injury report
- **WHEN** the user taps the Injury report button
- **THEN** a sheet lists each team's injured players, Out before Questionable

#### Scenario: Hurt during the game
- **WHEN** a player is listed as injured after kickoff
- **THEN** he does not show in the injury report
