# DriveRow

One row per drive in the drive list, newest first; tapping a row shows that drive in the chart without moving the page: the chart is already in view and the tapped row stays under the finger.

## Anatomy
- Row (`button.drive`): drive team badge `dt`, plays · yards · time in `small` / `text-muted`, result in Big Shoulders on the right, followed by a `▸`. `page-surface`, 1px `page-line` border, radius `r`, at least 52px high, full width, 8px between rows. No play-by-play under it.
- Shown row (`.on`): the drive that is in the chart. Outlined in `signal-fill` and its `▸` becomes a `signal-fill` dot `●`.
- Every result is weight 700. A result where the ball changed hands is `state-warn`; every other result, scores included, is `text-main`.
- The plays of a drive are read in the drive card (stepper and the play's full text), not in the list.

## Back to live (`.tolive`)
- When an earlier drive is shown, a bar sits above the card: "Earlier drive" in Big Shoulders uppercase, `text-muted`, `signal-fill` 1px outline, radius `r`.
- On its right a `signal-fill` button, "Back to live drive" (`.tolive-b`, `signal-ink` text, Big Shoulders 800, 44px high). Gone when the live drive is shown, and gone once the game is over on screen (there is no live drive then): the outlined row shows which drive is in the chart, and tapping the newest drive goes back to it.

## Pinned chart (`.chartpin`)
- The bar, the drive card and "Just happened on TV" sit in one wrapper. Scrolling down to it makes it stick to the top of the screen, below the safe area, and the drive list scrolls underneath it on the page background. Switching drives needs no scrolling.
- While stuck it has a soft bottom shadow (`shadow-soft`).
- Not pinned on short screens (under 600px tall: small phones, landscape), where tapping a drive scrolls the chart into view instead, nor in the phone chat sheet where the card sits at the top of the chat.

## Colour rules
- Signal yellow only marks the shown drive and the way back to the live one.
- **Red (`state-warn`) only when the ball changes hands**: interceptions, fumbles lost, turnovers on downs, missed or blocked kicks. Sacks and lost yards stay neutral.
- A turnover returned for a touchdown ("Pick-six", "Fumble return TD") is a score for the defence and stays `text-main`.
- Safety: the row's result stays `text-main`. The defending team's colour is on the drive chart's SAFETY banner.

## Both widths
- Same row on phone and wide screens; the list stays in the 640px column. Rows are real buttons with a visible focus ring.
