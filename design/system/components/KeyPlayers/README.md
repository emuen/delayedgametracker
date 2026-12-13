# KeyPlayers

The pregame player lists: a team's key players with their league rank, and the injury report sheet that opens from a button under them.

## Key players card
- A Card per team headed "<team> key players", one row per player: PlayerCard face (44px), category label (Big Shoulders 700 11px, `text-muted`), name (Work Sans 600 15px), position and line (12px, `text-muted`).
- The number on the right: the stat in Big Shoulders 800 22px, tabular, with its label under it (Big Shoulders 700 11px, `text-muted`).
- Under the label a rank line, "4th in NFL" or "T-12th in NFL" for ties: Work Sans 500 11px, `text-muted`, one line. Left out when there is no rank.
- The card may end with one centred source line (`pg-src`, 11px, `text-muted`), such as "NFL rank before this week's games". Ranks follow the delay rule: from before this week while this week's games could spoil.

## Injury report button
- A full-width outline button (the Replay look from Buttons) under the key players cards: "INJURY REPORT" on the left, a muted count on the right in Work Sans 500 12px, "ARI 3 · LAC 0" (away first). 44px high.
- It opens the Injury report sheet. The report is never part of the page scroll.

## Injury report sheet
- The shared Sheet: ✕ top left, title "Injury report", grab handle and swipe down to close.
- Per team a heading (team name, Big Shoulders 700 13px uppercase, `text-muted`), then a list of rows: PlayerCard face (44px), name, and a muted line "WR · Ankle · back 27 Dec (est.)" (position · injury · return estimate, when known).
- The status sits on the right in Big Shoulders at 15px: Out and Doubtful in `text-main` 800, all others `text-muted` 600. No colour carries the status; the word does.
- A team without injuries shows "No injuries reported."
- A source line ends the sheet (`pg-src`).

## Both widths and themes
- Rows keep a 44px face and the status never wraps; the text column wraps instead. Same layout on phone and wide screens, in Light and Dark.
