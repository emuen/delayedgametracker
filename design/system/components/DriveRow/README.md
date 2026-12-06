# DriveRow

A drive in the Drives log, newest first, with its plays when opened.

## Anatomy
- Summary: drive team `dt` badge, plays · yards · time in `small` / `text-muted`, result in Big Shoulders on the right.
- Play rows: down & distance plus spot (`pc`), play text (`play`, never cut, wraps anywhere), yards on the right.

## Colour rules
- Gained yards: `state-gain`. No gain: `text-muted`.
- **Sacks and lost yards: neutral**, both the tag and the yards. The minus sign says it.
- **Red (`state-warn`) only when the ball changes hands**: interceptions, fumbles lost, turnovers on downs, missed or blocked kicks.
- Safety: in the defending team's colour.
- Scoring plays bold.
