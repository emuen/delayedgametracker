# Spec Delta

## MODIFIED Requirements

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
