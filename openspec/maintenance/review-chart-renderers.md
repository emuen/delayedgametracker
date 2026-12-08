# Review

Reviewed: 2026-11-29 · 2 files · No spoiler risk (the renderers only draw the spec they are given), but the charts use a font the page no longer loads and don't follow a light/dark switch; the two renderers are heavily duplicated

## Findings

### 1. Charts are drawn in a font the page no longer loads
- Severity: bug
- Where: chart2d.js and chart3d.js, font preload at the top of each file (plus `DISPLAY` in drivecore.js, which both use)
- What: Both renderers wait for "Barlow Condensed" and "Inter", and draw end-zone names and yard numbers in `K.DISPLAY` = "Barlow Condensed". Since the Ballpark × Station look went live, index.html only loads Big Shoulders Display and Work Sans. So the yard numbers, end-zone names, chips and banners on every chart fall back to Arial Narrow or the phone's plain sans-serif instead of the display font. Also, `document.fonts.load` for a font that isn't declared finishes at once, so "fonts ready" fires before Work Sans and Big Shoulders have actually arrived. The first pictures drawn after opening can then use fallback fonts, and they stay cached under the same key until the drive changes.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 2. Still pictures stay in the old look after the phone switches between light and dark
- Severity: bug
- Where: chart2d.js `render` and `background`; chart3d.js `render`, `fieldTexture`, `skyTexture`, `build` (ground colour)
- What: Dark or light is read from `matchMedia` while a picture is drawn, but the picture cache key (`JSON.stringify(spec)` + photo version) doesn't include the mode. When the phone switches automatically at sunset, which is common during evening games, the page switches to dark but up to 20 cached drive pictures stay light (or the other way round) until their drive changes. The visual-style spec requires the charts to use the dark look in dark mode. Fixing this needs the mode in the cache key, plus a re-render when the mode changes (no listener exists anywhere).
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 3. A lost 3D context gives black drive pictures with no switch to the flat chart
- Severity: risk
- Where: chart3d.js `renderer`, `render`
- What: All still pictures share one WebGL renderer. If the phone's browser drops that context (iOS does this under memory pressure or after a long time in the background, which is likely over a long game with the screen kept on), three.js doesn't throw. It just draws nothing, and `render` copies an empty canvas into a JPEG. The result is a black chart with only the info box on top, and it gets cached. The fallback to the flat chart in chartspec.js only happens on an exception, so it never kicks in. There is no `webglcontextlost` handling.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 4. In 3D still pictures, the farthest lane of a long drive loses its fade when plays are dimmed
- Severity: tidy
- Where: chart3d.js `render` (dimming block after `hasFocus`)
- What: The still picture first sets each lane's fade (`row.alpha`, fractional for the last lane before the info box, and 0.4 × alpha for an offsetting-fouls ghost). The dim block for a drive in progress (`dimFrom`) or a picked play (`focus`) then overwrites `opacity` without multiplying by `row.alpha`. On long drives the farthest lane jumps to a stronger opacity when the live animation hands over to the still picture, and while stepping. The replay's `setDim` and the flat chart both multiply by alpha.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 5. The injury scene isn't in any spec and only exists in 3D
- Severity: tidy
- Where: chart3d.js `makeHurt` / `hurtFrame` (and the live-only `spec.easter` flag from live.js)
- What: During live animation, a player-down scene with medic robots plays for about 8 seconds in the hold after a play with `hurt`. No spec mentions it (nor the "gdd" easter egg). The flat chart has no equivalent, so phones without 3D just get the long hold with nothing moving, which conflicts with the "same information" rule of the flat fallback. Either add it to the drive-chart spec (and say what the flat chart does), or decide it's 3D-only on purpose.
- Outcome: fixed in release review-fixes (live 29 Nov 2026); checked in the code and tests 8 Dec 2026

### 6. Leftover code
- Severity: tidy
- Where: chart2d.js and chart3d.js, throughout
- What: Unused or stale pieces that mislead the next reader:
  - `summaryDraw` / `setSummary` are stubs that return null, yet `K.summaryState` is called on every frame for them.
  - The line-of-scrimmage mesh `losM` is built in chart3d.js but never shown (the spec forbids it), and `setLines` takes a `los` argument it ignores.
  - The `else B.place(k, nR - 1 - k)` / `laneDepth` / `laneAlpha` branches never run, because `LANEMODE` is fixed to "off".
  - Unused: `Chart2D.ready` and `Chart3D.ready`, `ci` in 3D `render`, `mainF`, `n`, `tz`, the overwritten first assignment in 2D `stub`, and the one-line `B0`.
  - The chart3d.js header still says "(test)", and its spec comment (types, `los`) is out of date.
  - The 3D `split` guess for passes with a run after the catch (`parts.length === 3 && QuadraticBezierCurve3`) does what the 2D `hasRun` branch does in one explicit line.
- Outcome: fixed in release review-fixes (live 29 Nov 2026), per its release notes

### 7. The drawing decisions for each play are written twice
- Severity: craft
- Where: chart2d.js `makeRow` and chart3d.js `build` (the `spec.rows.forEach` body): field goals, interceptions, laterals, stubs, passes, incompletes, kicks, penalty ghosts, rings, missed-kick X
- What: The roughly 140-line decision tree that picks which pieces a play gets (arc, line, arrowhead, X, dots, ghost) is copied in both renderers. The copies have already drifted: different arc heights (1.6/17/0.36 vs 0.9/16/0.33), `split` set explicitly in one and guessed in the other. Every new play type or label rule has to be done twice, and the 2D copy is easy to forget because nobody looks at it. Because the logic is tangled with canvas paths and three.js meshes, the tests can't check it.
- Suggestion: Move the decision tree into drivecore.js as one function that returns a plain list of pieces in field yards (kind, from, to, height, colour, replay-only flag). Each renderer then only turns pieces into paths or meshes. That shared list can then be checked in `tests/rules.js`.
- Size: large
- Outcome: backlog M-014

### 8. Small shared helpers repeated in both files
- Severity: craft
- Where: chart2d.js and chart3d.js: font preload block, the dark-mode test (written inline 6 times), the turf, sky and line colours, the lane-placement loop (4 copies), and the `frame` / `seek` / `step` / `stop` replay loop
- What: The same few lines appear in both renderers and several times within each. The colours are hard-coded hex values that don't match the tokens: line to gain `#ffd23f` instead of the signal yellow `#f2c230` / `#e9bc34`, and red `#d32f2f`. So a palette change or a dark-mode fix (finding 2) has to be found and changed in many places.
- Suggestion: Add `K.dark()`, a small `K.PAL` with the chart colours for each mode, `K.placeAll(spec, B, cur, e)` and one font-preload helper to drivecore.js, and use them in both renderers.
- Size: small
- Outcome: backlog M-015

### 9. 3D rebuilds the whole scene for every still picture and every lane tap
- Severity: craft
- Where: chart3d.js `render`, `hits`, `build` (`fieldTexture`, `skyTexture`, 2048 px shadow map); chart2d.js `place` during slides
- What: Each still picture that misses the cache builds a 2640 × 1173 px field texture with text, a sky texture, all post meshes and a 2048 px shadow map, then throws them away. This happens for every drive in the list when the cache is cleared. `hits()` builds the same full scene, textures included, just to find where the lanes are on screen when the user taps. On a phone this costs noticeable time and battery over a long game. In the flat chart, `place` rebuilds every visible play's geometry on every frame of each 300 ms lane slide.
- Suggestion: Cache the field and sky textures by teams and mode and reuse them across renders. Let `hits()` build only the play lanes (no textures, posts or lights), or project the lane end points directly. In 2D, shift a built row down by the lane gap instead of rebuilding it.
- Size: medium
- Outcome: backlog M-016

### 10. Very dense lines and unexplained numbers
- Severity: craft
- Where: chart2d.js `makeRow`, `renderAt` and `background`; chart3d.js `build` and `renderAt`
- What: Many lines hold 3–6 statements and long ternary chains. Scale factors like `yd * 0.62`, `* 0.85`, `CONE * 0.9`, `CONE * 1.1` and `1.2 * yd` repeat dozens of times with no name. `k` means the chart scale, a loop counter and a play index within the same function. Changing one behaviour, such as how high a pass arcs, means decoding several lines and hoping every copy of the number was found.
- Suggestion: Name the repeated factors (height scale, arrowhead gap, minimum line length) as constants at the top of each file, give the scale a distinct name, and split the longest lines when the code is next touched. No rewrite.
- Size: medium
- Outcome: backlog M-017
