# GameRow

One game in the landing page's week list, grouped under day headings.

## Anatomy
- Day heading: `section-label` style in `text-muted` with a hairline running to the edge; `Live now` uses `text-main`.
- Two team lines: badge, name + record (`text-muted`), score on a small plate (`score-row`). The loser's plate is dimmed to 55%; the winner's name goes bold.
- Right column: a `livechip` (outlined, quarter + clock) while live; kickoff time and day before; final when done.
- Favourite teams' games get a 2px `text-main` outline.

## Rules
- Whole row is one tap target (at least 64px tall) into the game.
- Long names: use the nickname, or end with an ellipsis. Never cut text without one.
