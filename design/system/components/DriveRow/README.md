# DriveRow

One row per drive in the drive list, newest first; tapping a row shows that drive in the chart.

## Anatomy
- Row (`button.drive`): drive team badge `dt`, plays · yards · time in `small` / `text-muted`, result in Big Shoulders on the right, followed by a `▸`. `page-surface`, 1px `page-line` border, radius `r`, at least 52px high, full width, 8px between rows. No play-by-play under it.
- Shown row (`.on`): the drive that is in the chart. Outlined in `signal-fill` and its `▸` becomes a `signal-fill` dot `●`.
- Scoring results are bold.
- The plays of a drive are read in the drive card (stepper and the play's full text), not in the list.

## Back to live (`.tolive`)
- When an earlier drive is shown, a bar sits above the card: "Earlier drive" in Big Shoulders uppercase, `text-muted`, `signal-fill` 1px outline, radius `r`.
- On its right a `signal-fill` button, "Back to live drive" (`.tolive-b`, `signal-ink` text, Big Shoulders 800, 44px high). Gone when the live drive is shown.

## Colour rules
- Signal yellow only marks the shown drive and the way back to the live one.
- **Red (`state-warn`) only when the ball changes hands**: interceptions, fumbles lost, turnovers on downs, missed or blocked kicks. Sacks and lost yards stay neutral.
- Safety: in the defending team's colour.

## Both widths
- Same row on phone and wide screens; the list stays in the 640px column. Rows are real buttons with a visible focus ring.
