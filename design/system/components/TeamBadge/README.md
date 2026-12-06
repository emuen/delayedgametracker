# TeamBadge

A team's abbreviation in the team's own colours: the one place team colour shows up in text UI.

## Use
- Game rows, drive rows (`dt`), stat cards, chart captions.
- The consumer sets `--tc` (fill) and `--tci` (text) on the badge or a parent. Without them it falls back to `text-main` / `page-bg`.
- Type: `badge` (Big Shoulders 700, 15px, .05em). Radius `rs`.

## Rules
- Team colours are for team identity only: badges, frames and that team's plays. Never for UI states.
- Keep the badge a fixed min-width (3.1em) so columns line up.
- Text colour is picked for contrast against the badge colour, not taken from the feed.
- When both teams in a game look alike, one team switches to its other colour, so the two are always easy to tell apart.
