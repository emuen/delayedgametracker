# Delay Booth

A second screen for NFL games watched on a delayed stream. Drives, stats and other games are held back to match the stream, so nothing on the page spoils what's on TV. It's used on a phone, mostly during ads and quiet moments (kneels, punts, running out the clock).

The look: big, tactile number plates like a ballpark scoreboard, on a crisp, calm off-white frame, with black plates and one signal yellow. Light is the primary theme; dark is its counterpart on a slate ground.

## Principles

1. **The scoreboard reads first.** Big, high-contrast, tabular numbers. If something competes with the score, it loses.
2. **A neutral frame; teams bring the colour.** The page itself is off-white, black and grey. Team colours appear only on that team's badges, frames and plays.
3. **Few components.** A component has to earn the right to be different. Otherwise reuse an existing one. Every overlay is the same Sheet; every sheet closes the same way.
4. **Calm screen.** Nothing moves unless the user asked or a play is animating. No clutter, consistent labels, enough time to read.
5. **Never spoil, never cut.** The delay rule beats everything. Play text is never truncated; boxes grow instead.
6. **Phone first.** One column, max 640px. Every tap target at least 44px. Charts, the dock and overlays run edge to edge on purpose; controls keep at least 8px from the screen edge.

## Colour

Colour works in two levels. **Palette**: the only colour codes, named by family and step (`yellow-400`, `slate-800`); see-through colours are families too, named by strength (`black-25` is black at 25%). **Roles**: the jobs colours do, named group then job (`page-bg`, `text-muted`, `signal-fill`, `state-warn`, `chart-ltg`), each pointing at a palette colour for Light and for Dark. In the Colors view each role links to the palette colour it uses in Light and in Dark; the palette groups (paper, slate, yellow …) follow the roles, one colour each. Components, the page and the charts use roles only. A new colour has to earn it: first look for the existing role or palette step that does the job.

Each role has a narrow job:

| Role | Job | Never |
|---|---|---|
| `page-bg`, `page-surface`, `page-line` | the frame: ground, cards, hairlines | browns or sepia tints |
| `text-main`, `text-muted` | text, selected states, primary buttons | — |
| `plate-fill` / `plate-ink` / `plate-edge` | score plates, selected week | anything that isn't a number |
| `signal-fill` + `signal-ink` | **signal yellow**, the same in both themes: the BALL tab, ball dot, the shown drive, back to live | as text on `page-bg` or `page-surface` (fails contrast) |
| `state-warn` | **red** on the page: changes of possession, real errors | sacks or lost yards |
| `state-gain` | yards gained | the score itself, the dial |
| `chart-ltg` | the line to gain and the penalty flag: a brighter yellow so it reads on the turf | the page's controls |
| `chart-alert` | the chart's red for marks on the turf: blocked or missed kicks, turnovers, X marks | the page (it uses `state-warn`) |
| other `chart-*` | the drive chart: sky, turf and its 10-yard bands, info box, 3D figures | the page's controls |
| `chat-0` to `chat-7` | each friend's name colour in chat | anything else |
| `shadow-scrim`, `shadow-soft`, `shadow-base`, `shadow-strong` | dimming behind sheets, and shadows for the two things that float (sheets, the ticker dock) and the replay panel | anything that doesn't float |
| team colours | team identity: badges, frames, that team's plays; text on them is picked for contrast (`team-ink-dark`, `team-ink-light`) | UI states |

- Sacks and lost yards are **neutral**: the minus sign says it.
- A safety is shown in the defending team's colour.
- Every screen works in both themes: dark mode re-points the roles, the palette stays the same. Drive pictures redraw when the phone switches theme.

## Type

Two families, both from Google Fonts:

- **Big Shoulders Display** (`--font-display`, weights 700/800/900 only): every number and short label: scores, clock, tabs, badges, yards, chart captions. Use tabular figures for anything that changes.
- **Work Sans** (`--font-body`, 400–700): running text, play descriptions, help and captions.

Text is never smaller than 12px. Uppercase with letter spacing for tabs (.08em), team abbreviations (.06em) and section labels (.06em). Body text stays sentence case. Charts and the info box use the same fonts, and redraw if the fonts arrive late.

## Shape and space

- Fade levels: `o-disabled` (.35: disabled, empty silhouettes), `o-dim` (.55: stepped back, such as the losing plate), `o-faint` (.75: secondary text on a filled tile).
- Focus: every control shows `focus-ring` (2px `text-main`, 2px offset) on keyboard focus.
- Stacking: `layer-dock` 15, `layer-scrim` 20, `layer-sheet` 21, `layer-sheet2` 22, `layer-overlay` 31, `layer-alert` 40.
- Corners are only `r` and `rs`, the sheet top and pills; no one-off radii.
- Radius `r` (10px) for cards, rows and plates; `rs` (6px) for badges, chips and tiles; 16px for sheet tops. Dark theme rounds a little more (14 / 8px).
- Spacing runs 4 · 6 · 8 · 10 · 12 · 14 · 16px. Page margin `page-margin` (14px, or the safe-area inset if larger).
- Borders, not shadows. Shadows only for the two things that float: sheets and the ticker dock.

## Phone and wide screens

Every component and screen works on both, in both themes. Text contrast is at least 4.5:1, and 3:1 for large numbers and controls.

Phone (under 780px), the main case:
- One column, content at most `content-max` (640px), page margin `page-margin`.
- Tap targets at least 44 × 44px with room between them. Nothing needs a precise tap: step buttons and swipe instead of small lanes.
- One-hand use: frequent actions sit low, within thumb reach.
- The keyboard and the visible screen can shrink the space; layouts fit what is visible, not the full screen height.
- Charts, the ticker dock and overlays run edge to edge; controls keep at least 8px from the screen edge.

Wide screens (780px and up):
- The content column stays at most 640px, centred. Extra room is used, not stretched into: the chat becomes a 340px column on the right, and the drive card stays in the game view.
- Hover and keyboard focus are real states, and every control shows `focus-ring`.
- Nothing works only on hover or only by swipe: every swipe also has a button.
- Targets and spacing stay the same as on the phone, so one design serves both.

## Motion

- Sheets and the chat panel slide in over `t-in` (0.3 s, ease out) and out over `t-out` (0.22 s); small state changes use `t-quick` (0.2 s). The ticker's score chip flips to its flash colours at once.
- Nothing else moves unless a play is animating or the user asked. Reduced motion makes every transition instant.

## Voice

Short, plain words, like a scoreboard operator. "Tap a play to see it." "No drives yet. Kickoff 22:25." "TD · J.Gibbs, 12 yds". No exclamation marks, no jargon the app made up. Empty states say what will be here and when.

## Iconography

No icon set. Text and a few glyphs (✕ close, ‹ › steppers, ▾ disclosure, ★ favourite) set in the page fonts. Team logos come from ESPN and appear only in the game list and team pickers. Player photos come from open nflverse roster data, in the PlayerCard frame.

## Components

Scoreboard, TeamBadge, GameRow, Tabs, Buttons, Switch, DelayDial, Sheet, Card, DriveRow, StatCompare, TickerChip, WeekTile, PlayerCard, KeyPlayers, FeedBanner. The drive chart is one shared component, used the same way in the game view, the ticker replay and the chat sheet.

