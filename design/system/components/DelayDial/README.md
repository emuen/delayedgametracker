# DelayDial

Sets how far behind live the page runs, so it matches the DAZN stream.

- Four steps around a big value (`val`, Big Shoulders 700 26px, tabular).
- Minus steps use `warn`, plus steps use `score`, so direction reads without the sign. A pressed step flashes `accent`.
- Raising the delay freezes the other-games ticker until it catches up: scores never go backwards.
