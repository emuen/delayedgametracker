# Scoreboard

The scoreboard at the top of the game view: the most important thing on the page, and it has to read at a glance.

## Anatomy
- **Team abbreviation** on a `badge`-style bar in the team's own colour (`--tc` background, `--tci` text). The only team colour on the scoreboard.
- **Score plate**: `score-plate` (56px, 900) on `plate-fill` / `plate-ink`, 88 × 64, radius `r`. In dark the plate is clear with a 2px `plate-edge` outline.
- **Timeouts**: three 16 × 5 pips; `text-main` = left, `page-line` = used.
- **BALL tab**: `ball-tab` text on `signal-fill` with `signal-ink`, under the team with possession. The space is kept for both teams so nothing shifts when the ball changes hands.
- **Middle**: quarter and clock in `clock`; before kickoff "Kickoff" with the day and time, at the end "Final". The Chat button sits under it. No down & distance here: the info box shows it.

- **Final**: once the end has shown on the viewer's stream, the losing team's plate steps back to `o-dim` opacity. A tie keeps both at full strength.

## Rules
- Tabular figures everywhere, so digits don't shift between plays.
- A score never drops back: each team shows its highest score among the plays shown so far.
- Signal yellow appears here only as the BALL tab.
- The consumer supplies `--tc` and `--tci` per team, from the team's ESPN colours.
