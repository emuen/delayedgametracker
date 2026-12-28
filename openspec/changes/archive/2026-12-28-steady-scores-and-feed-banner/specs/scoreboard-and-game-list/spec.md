## MODIFIED Requirements

### Requirement: Game list
The game list SHALL show team logos and nicknames, the user's games pinned on top and starred, delayed clocks on live games, and kickoff times and dates in the phone's own time zone, in 24 h. "Your game" shows the day under its kickoff time. It SHALL NOT show the TV network. Checked by: UI check (layout), by eye.

#### Scenario: Rams play this week
- **WHEN** the user follows the Rams and they play this week
- **THEN** the Rams game is pinned at the top with a star

## ADDED Requirements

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
