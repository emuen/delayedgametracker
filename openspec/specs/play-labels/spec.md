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
A failed fourth down SHALL be shown as a turnover on downs as soon as the play shows it, before ESPN updates, unless a penalty keeps the drive alive. Checked by: play check.

#### Scenario: Fourth and two, gain of one
- **WHEN** a fourth-and-2 run gains 1 yard with no penalty
- **THEN** the drive ends as a turnover on downs

### Requirement: The page's drive result beats Unknown
When the plays show how a drive ended, the page's own result SHALL be shown instead of ESPN's "Unknown". Checked by: play check.

#### Scenario: ESPN lags on a punt
- **WHEN** a drive ends with a punt and ESPN still says Unknown
- **THEN** the drive is labelled Punt

### Requirement: End spots match the yards gained
A play whose end spot disagrees with the yards gained SHALL be drawn from the yards, and offensive touchdowns SHALL end at the goal line. Checked by: play check.

#### Scenario: Wrong spot from the feed
- **WHEN** ESPN gives an end spot 10 yards off from a 6-yard gain
- **THEN** the play is drawn as a 6-yard gain
