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
The game list SHALL show team logos and nicknames, the user's games pinned on top and starred, delayed clocks on live games, and kickoff times and dates in the phone's own time zone, in 24 h. "Your game" shows the day under its kickoff time. It SHALL NOT show the TV network. Checked by: UI check (layout), by eye.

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

### Requirement: The score never drops back
Each team's score in the header SHALL be the highest among the plays shown so far, so a newest play that ESPN sends with an empty or 0-0 score can't reset it. The same goes for the early scores of other games in the game list and ticker. Checked by: rules check, unit check.

#### Scenario: ESPN's newest play has no score yet
- **WHEN** the score shown is 3-7 and the next play arrives with 0-0
- **THEN** the header still shows 3-7

### Requirement: The losing plate steps back at Final
Once the game is over on screen (Final, a delay after the end) the losing team's score plate SHALL be dimmed; in a tie, and before that moment, neither is. Checked by: rules check.

#### Scenario: Game over
- **WHEN** the game is Final on screen at 21-14
- **THEN** the plate with 14 is dimmed

#### Scenario: The end is still ahead of your stream
- **WHEN** the game has ended but the end is less than one delay ago
- **THEN** both plates look the same

### Requirement: Feed banner
In a live game where ESPN has not answered for more than 90 seconds, a banner SHALL say "No answer from ESPN for N min". A feed that keeps answering with the same frozen game does not show it (a quiet feed can't be told from a break; Sentry is told after 20 minutes in play without a new play). It does not show right after the phone is unlocked, and it goes away when ESPN answers. Checked by: rules check.

#### Scenario: ESPN goes quiet
- **WHEN** a live game has had no answer from ESPN for two minutes
- **THEN** the banner says "No answer from ESPN for 2 min"

#### Scenario: Unlocking the phone
- **WHEN** the user unlocks the phone after ten minutes
- **THEN** the banner doesn't show before the page has had 90 seconds to catch up

### Requirement: Sure only when it is settled
A playoff or division chance SHALL read 100% only when ESPN's standings say the team has clinched, and 0% only when they say it is eliminated; otherwise ">99%" and "<1%". The marks are held back like the chances. Checked by: unit check.

#### Scenario: Almost certain
- **WHEN** ESPN rounds a chance to 100% but the team hasn't clinched
- **THEN** the page shows ">99%"
