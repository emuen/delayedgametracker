# DelayDial

Sets how far behind live the page runs, so it matches the DAZN stream.

- Four steps around a big value (`val`, Big Shoulders 700 26px, tabular).
- Minus steps use `state-warn`, plus steps use `state-gain`, so direction reads without the sign. A pressed step flashes `signal-fill`.
- Raising the delay freezes the other-games ticker until it catches up: scores never go backwards.
