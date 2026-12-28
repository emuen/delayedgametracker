# PlayerCard

The "Card" face: a player's photo in a team-colour frame with the jersey number on a tab over the bottom edge. The tab's outline is `page-surface`, so it follows Light and Dark.

- Size is a variable (`--pf`), not fixed: everything scales from it.
- Photo from the open nflverse roster data; a silhouette while loading or when there is none. Preload the teams in the game, skill players first.
- Used only where there's room: next to the info box, in the scoring-drive story and in the pregame key players and injury report rows (44px). In tight places the jersey number alone is the identifier.
- The info box never cuts play text to make room for photos: it grows and the photos give way.
