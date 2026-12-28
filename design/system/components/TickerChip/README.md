# TickerChip

A chip per other game in the dock fixed to the bottom of the screen.

- Team colour bar (4 × 13), abbreviation and score per team; the leader in `text-main`, the trailer `text-muted`.
- Ball dot: a fixed 8px slot after each team, filled `signal-fill` for the team with the ball, so nothing shifts.
- A score flips the chip to `text-main` fill for 10 s with a short line ("TD · Name, 12 yds") and the scorer underlined.
- Chips are ordered live, upcoming, finished. A score never moves a chip; the dock scrolls it into view.
- The dock never dims as a whole. Only finished games' chips step back, to `o-faint`.
- Tapping a chip opens the drive replay. During chat, the same alerts arrive as highlighted chat lines plus a brief banner.
