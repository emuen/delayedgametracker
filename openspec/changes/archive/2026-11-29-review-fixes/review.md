# Review

Reviewed: 2026-11-29 · 15 files · No spoilers found and the round-1 fixes hold, but the taller info box now hides the TOUCHDOWN banner, one "fumbled and kept" case is missed, and two housekeeping gaps should be closed first.

## Findings

### 1. A taller info box hides the TOUCHDOWN / INTERCEPTED banner
- Severity: bug
- Where: drivecore.js `drawOverlay` (box height `bh` from `rows.length`) and `pill`/banner drawing (`B.bannerY`, default `0.385`); chart2d.js `build` (`boxB`, `bannerY`, `yCap`); chart3d.js `build` (`yMin = 78 * u0`)
- What: The banner's position and the far lane limit are fixed for the normal 3-line box. The box is drawn after the banner, so when a play needs a 4th line or more, the box covers the banner. Example `pen_between#1` (Burrow TD with a penalty on the kickoff): only the bottom half of "TOUCHDOWN" shows under the box. The same happens to INTERCEPTED, FUMBLE, SAFETY, BLOCKED FG and the team banners on any long scoring or turnover play, in the live animation, replays and the still picture. Very long plays (`lat_multi#0`, 7 lines) also cover the far lanes of a long drive. The owner chose "grow taller", but not covering the result banner.
- Outcome: fixed on beta. The banner is drawn after the info box and pushed below it when the box is taller than usual (checked on the pen_between#1 picture: TOUCHDOWN fully visible). On the rare very long plays the box can still cover the farthest lanes; reading the play comes first by the owner's rule.

### 2. A returner who recovers his own fumble doesn't get "fumbled and kept"
- Severity: tidy
- Where: chartspec.js `keptFumble` (only reads "recovered by XX-")
- What: The new rule says that when the returning team fumbles and gets the ball back, the box gives the total and says "fumbled and kept". ESPN writes some of these without a team code: "J.Lane to WAS 43 for 33 yards. FUMBLES (C.Downs), and recovers at WAS 43" (`ko_fum_own#1`), or "FUMBLES …, ball out of bounds at SEA 44". These still show "FUMBLE, recovered" while the other two examples of the same type now say "fumbled and kept". Both wordings mean the returning team kept the ball, so treat them as kept too, or (sturdier) decide "kept" from the team that has the ball after the play (`p.end.team`) rather than from the wording. `ko_fum_own#1` in the play check will show the change.
- Outcome: fixed on beta. A fumble the returner falls on himself ("and recovers") or that goes out of bounds also counts as kept; ko_fum_own#1 now reads "fumbled and kept".

### 3. Stale comments left behind by the removed score strip
- Severity: tidy
- Where: index.html CSS: "/* Down and distance under the clock: no longer shown (the info box covers it). render.js still fills it. */" and "/* The game you're watching stays pinned at the top of any replay over it */" (now above `.dlist .msg`)
- What: Round 1's fix removed `#sit`, its code in render.js, `#dvBug` and the `.dvbug` rules, but kept these two comments. The first one is now wrong ("render.js still fills it": nothing does). The second describes rules that are gone and sits on unrelated ones. The next reader will look for code that doesn't exist. Delete both.
- Outcome: fixed. Both stale comments removed.

### 4. Round 1's open craft findings would be lost at finish
- Severity: tidy
- Where: openspec/changes/review-fixes/review-round1.md findings 4–8; scripts/finish.sh (only reads `review.md`)
- What: `finish.sh` moves open craft findings to the backlog from `review.md` only. The five craft findings left open in `review-round1.md` would be archived with the change and never reach `openspec/maintenance/backlog.md`. Finding 6 (note shortened one letter at a time) no longer applies: that loop was replaced by squeezing the note to fit, so close it with that outcome. Move 4, 5, 7 and 8 with `python3 scripts/backlog.py openspec/changes/review-fixes/review-round1.md "go-live review-fixes (round 1)"`.
- Outcome: fixed. Round 1's craft finding 6 closed (no longer applies), the other four moved to the backlog; finish.sh now collects craft findings from every review round.

### 5. The info box is laid out again on every frame, up to three times
- Severity: craft
- Where: drivecore.js `drawOverlay` (`wrap`, the `for (slots = 2; slots >= 0; slots--)` loop, `widthOf`/`pieces`)
- What: `drawOverlay` runs on every frame of a replay and the live animation. It now wraps the whole play up to three times (2 cards, 1, none). Each wrap measures the growing line again for every word, and each measure re-scans names and highlights. For a long play (laterals, penalties) that is a few hundred text measurements per frame during the live animation, on a phone. The layout result only depends on the callout and the width. It is also layout logic buried in a drawing function, so the checks can't test it (same family as M-008 and M-013).
- Suggestion: Move the layout into a small function, `boxLayout(c, W, u)`, that returns `{rows, slots, bh}`. Store its result on the callout keyed by width (e.g. `c._lay`) so each frame reuses it. The banner fix in finding 1 can then read `bh` from the same place.
- Size: small
- Outcome: backlog M-032

### 6. A second, now-broken box layout path that the page never uses
- Severity: craft
- Where: drivecore.js `drawOverlay`: the `!CARDS` branch (two fixed lines, note squeezed onto the head line) and the `isNote`/squeeze handling in `drawLine`
- What: `CARDS` is `!!window.Players`, and players.js is always loaded, so the no-cards branch never runs on the page or in the checks. Lines are no longer shortened (`fitLine` without `max` returns the full text), so if this branch ever ran, a long play would be squeezed sideways into one unreadable line. The next person has to keep two layouts in step, and one of them is untested and wrong.
- Suggestion: Remove the `!CARDS` branch and always use the wrapped layout (with zero card slots when there are no photos).
- Size: small
- Outcome: backlog M-033

### 7. "Fumbled and kept" re-reads the play text with a copy of the return patterns
- Severity: craft
- Where: chartspec.js `keptFumble`, `blockLine` (the identical `re2` "yards after a recovery" loop), the kick and interception branches of `condense0`
- What: `keptFumble` cleans the raw text again and has its own recovery pattern. Its "yards after" pattern is a word-for-word copy of the loop in `blockLine`. The kick, interception and blocked-kick branches each add the extra yards and the ", fumbled and kept" suffix in their own way. Finding 2 shows how fragile the wording-based approach is. A change to how a return is read has to be made in four places.
- Suggestion: One helper, `yardsAfter(text)`, used by `blockLine` and `keptFumble`. One `retSuffix(kf)` for the ", fumbled and kept" wording. Decide "kept" from the possession field if it holds (see finding 2).
- Size: small
- Outcome: backlog M-034
