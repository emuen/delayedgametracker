# Review

Reviewed: 2026-11-29 · 4 files · No spoiler risk found and all checks pass; two name-matching gaps and one fourth-down edge case are worth fixing first

## Findings

### 1. Common full names get no number plate or photo
- Severity: bug
- Where: chartspec.js, `badgesFor` (the full-name pattern `FU`)
- What: The full-name pattern only accepts first names written as one capital followed by lower-case letters. It misses first names with a second capital, initials or an apostrophe: "DJ Moore", "CJ Stroud", "AJ Brown", "TJ Watt", "CeeDee Lamb", "DeVonta Smith", "DeAndre Hopkins", "JuJu Smith-Schuster". On scoring plays, which is when ESPN uses full names, these players get no plate and no card. This goes against the new player-photos rule ("full names alike"). Names like "Ja'Marr Chase", "De'Von Achane" and "D'Andre Swift" are worse: the match starts after the apostrophe, so the page looks up "M. Chase" or "V. Achane". Usually that finds nobody, but it would show the wrong player's card if a player with that initial and surname is in the game. The rules check only tests easy names. It needs examples with initials and apostrophes.
- Outcome: fixed on beta (and lab). First names may now have extra capitals and apostrophes; overlapping word pairs are also tried, and a player named twice gets one plate. Rules check covers DJ Moore, Ja'Marr Chase, CeeDee Lamb, TOUCHDOWN Caleb Williams and a repeated name; these checks failed on the old beta.

### 2. "III" read as "II" in full names
- Severity: tidy
- Where: chartspec.js, `badgesFor` (suffix list `Jr\.|Sr\.|II|III|IV`)
- What: The pattern tries "II" before "III", so "Kenneth Walker III" matches as "Kenneth Walker II". The plate and bold name stop there and the last "I" shows in plain type, so the info box reads "Kenneth Walker II" + "I". The card still finds the right player. Putting III before II fixes it.
- Outcome: fixed on beta (and lab). III is tried before II; rules check covers Kenneth Walker III.

### 3. A 4th-down offensive foul with no "No Play" in the text could show Downs too early
- Severity: risk
- Where: feed.js, `endOf` with `penaltyKeepsResult`
- What: Before this change, any accepted penalty on a 4th-down play blocked the early "Downs" decision. Now an offensive foul is let through unless the text says "No Play". A penalty-only play has the type "Penalty" and the feed gives it a negative yardage (for example −5 for a false start). If ESPN ever leaves "No Play" out of such a play's text on 4th and short, the page decides "Downs". The drive then shows as over with a TURNOVER ON DOWNS banner until the punt arrives and replaces the label. ESPN usually writes "No Play" for fouls before the snap, so this is unlikely, but a cheap guard would close it: skip plays whose type is "Penalty" and plays without a snap.
- Outcome: fixed on beta (and lab). Plays of type Penalty never decide Downs; rules check covers a false start without "No Play". Spec wording updated to match.

### 4. The new rules check is not in git
- Severity: risk
- Where: tests/rules.js (untracked), .github/workflows/checks.yml, scripts/golive.sh
- What: The GitHub checks and golive.sh now run `node tests/rules.js`, but the file has never been added to git. Step 7 of CLAUDE.md lists what to commit: root files, `tests/golden.json` and `openspec/`. That list leaves out `tests/rules.js`, `.github/workflows/checks.yml` and `scripts/golive.sh`. If they are left out, the GitHub check fails on the go-live commit, or the new check never runs there. They need to go in the same commit.
- Outcome: fixed. All three files go in the go-live commit; CLAUDE.md step 7 and finish.sh now say to commit everything changed for the go-live.
