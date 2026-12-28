# Buttons

The full button set. Few kinds on purpose: a new kind has to earn the right to be different.

- **Primary** (`btn`): filled `text-main` with `page-bg` text, radius `r`. One per view at most.
- **Outline** (`btn-outline`): Big Shoulders uppercase, 1.5px `text-main` border; `.on` fills it. Toggles like Replay. Also the full-width "Injury report" button in the pregame view (label left, muted count right; see KeyPlayers).
- **Chip**: small settings shortcut on `page-surface` with a `page-line` border, `caption` size. `.warn` only for a real problem (late feed).
- **Stepper** (`step` + `stepn`): back/forward through plays in the drive chart, with the shared hint "Tap a play to see it". The play's full text shows under the controls (`dc-tx`, 14px, wraps) while stepping. Disabled at `o-disabled` opacity.
- **Back to live drive** (`tolive-b`): `signal-fill` with `signal-ink` text, Big Shoulders 800 uppercase, 44px high; sits in the "Earlier drive" bar above the card (see DriveRow).
- **Just happened on TV** (`tvsync`): an outline button: 1.5px `text-main` border and text, radius `rs`, 13px, 44px high, no fill (signal yellow is not used), in a row right under the card.
- **Close** (`icon-btn` ✕): top left of every sheet.

## Rules
- Keyboard focus shows `focus-ring` on every control.
- Every button is at least `tap-min` (44px) in both directions where it can be.
- No browser default looks; every control is styled.
