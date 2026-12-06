# Buttons

The full button set. Few kinds on purpose: a new kind has to earn the right to be different.

- **Primary** (`btn`): filled `text-main` with `page-bg` text, radius `r`. One per view at most.
- **Outline** (`btn-outline`): Big Shoulders uppercase, 1.5px `text-main` border; `.on` fills it. Toggles like Replay.
- **Chip**: small settings shortcut on `page-surface` with a `page-line` border, `caption` size. `.warn` only for a real problem (late feed).
- **Stepper** (`step` + `stepn`): back/forward through plays in the drive chart, with the shared hint "Tap a play to see it". Disabled at 35% opacity.
- **Close** (`icon-btn` ✕): top left of every sheet.

## Rules
- Every button is at least `tap-min` (44px) in both directions where it can be.
- No browser default looks; every control is styled.
