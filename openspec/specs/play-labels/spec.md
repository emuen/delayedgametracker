# play-labels Specification

## Purpose

ESPN is the raw source, but the page is responsible for labelling every play and drive correctly, and may decide ahead of ESPN when ESPN's own data shows the answer (owner's call, 26 Nov 2026).

## Requirements

### Requirement: Every play type gets a correct label
Every play SHALL get a correct label, chips and drive caption for its type (passes, runs, kicks, punts, returns, turnovers, penalties, scores and the rest). Checked by: play check (3 real examples of each of about 118 play types).

#### Scenario: A blocked punt
- **WHEN** a punt is blocked
- **THEN** the play is labelled as a blocked punt, with the right chip and change of possession

### Requirement: Corrections only from evidence
The page SHALL correct or decide a label only from evidence in ESPN's own data (play text, downs, yards), never from guesses. When nothing can be decided it SHALL show what ESPN says, "Unknown" included. Each new correction is added to this spec. Checked by: play check.

#### Scenario: Nothing to decide from
- **WHEN** ESPN says a drive result is Unknown and the plays don't show the answer
- **THEN** the page shows Unknown

### Requirement: Failed fourth downs decided early
A failed fourth down SHALL be shown as a turnover on downs as soon as the play shows it, before ESPN updates. A penalty only saves the drive if the defence committed it during the play and it was accepted; a foul by the offence during the play or a taunting/unsportsmanlike foul after the play still leaves Downs. A play that was only a penalty (like a false start) never decides Downs. When the feed has no yardage yet, the yards are read from the play text. Checked by: play check, rules check.

#### Scenario: Fourth and two, gain of one
- **WHEN** a fourth-and-2 run gains 1 yard with no penalty
- **THEN** the drive ends as a turnover on downs

#### Scenario: Taunting after a failed fourth down
- **WHEN** a fourth-and-2 run gains 1 yard and the defence is flagged for taunting after the play
- **THEN** the drive still ends as a turnover on downs

#### Scenario: Defensive holding on fourth down
- **WHEN** a fourth-down pass falls incomplete and defensive holding is accepted
- **THEN** the drive is not shown as a turnover on downs

#### Scenario: False start on fourth down
- **WHEN** the offence false-starts on fourth-and-1
- **THEN** the drive is not shown as a turnover on downs

#### Scenario: Feed has no yardage yet
- **WHEN** the play text says "for 1 yard" on fourth-and-2 and the feed has no yardage number
- **THEN** the drive ends as a turnover on downs

### Requirement: The page's drive result beats Unknown
When the plays show how a drive ended, the page's own result SHALL be shown instead of ESPN's "Unknown". ESPN's "Unknown" (or an empty result) SHALL never be shown when the page can decide; when nobody can decide yet, the drive says Unknown. Checked by: play check, rules check.

#### Scenario: ESPN lags on a punt
- **WHEN** a drive ends with a punt and ESPN still says Unknown
- **THEN** the drive is labelled Punt

#### Scenario: Nobody can decide yet
- **WHEN** ESPN says Unknown and the plays don't show how the drive ended
- **THEN** the drive is labelled Unknown

### Requirement: End spots match the yards gained
A play whose end spot disagrees with the yards gained SHALL be drawn from the yards, and offensive touchdowns SHALL end at the goal line. Checked by: play check.

#### Scenario: Wrong spot from the feed
- **WHEN** ESPN gives an end spot 10 yards off from a 6-yard gain
- **THEN** the play is drawn as a 6-yard gain

### Requirement: Returns fumbled and kept
When the returning team fumbles during a return (kickoff, punt, blocked kick or interception) and gets the ball back itself, the info box SHALL give the total return and say "fumbled and kept"; the yards before the fumble aren't shown separately. A fumble the other team recovers stays a change of possession. Checked by: play check.

#### Scenario: Blocked field goal, fumbled and kept
- **WHEN** Denver returns a blocked field goal 5 yards, fumbles, and a Denver player recovers and runs 4 more
- **THEN** the info box reads "DEN recovers · 9 yd return, fumbled and kept"
