# Sheet

The bottom sheet: settings, week picker, teams, the team popup, the injury report and the GameDay chat all use this one container.

## Anatomy
- `page-surface` panel, top corners `radius-sheet` (16px), `shadow-sheet`, over a `shadow-scrim`.
- Grab handle, then a header row: **✕ top left**, title (`sheet-title`) centred.
- Content in sections divided by a `page-line` hairline, each with a `section-label`.

## Rules
- Every sheet closes the same three ways: ✕ top left, the grab handle, swipe down.
- Slides in over `t-in` and out over `t-out` (instant under reduced motion). Stacking uses the `layer-*` tokens: dock, scrim, sheet, second sheet, overlay, alert.
- The page behind doesn't scroll while a sheet is open.
- No sheet on top of a sheet, and no deep navigation inside one. A team name tapped inside a sheet does not open another sheet.
- Max height 88% of the screen; content max width `content-max`.
