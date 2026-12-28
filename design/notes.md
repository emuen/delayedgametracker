# Design working notes

Kept by the designer agent (`.claude/agents/designer.md`). These notes stay out of the design system, which is only a snapshot of the current agreement: https://claude.ai/artifact/1hNhGJzNRMPcb4GboaKk69. Clear items when they're done.

## Not yet in the design system (on beta)

- Info box: anatomy and the grow rule (text never cut, no size flipping, gives up photo room).
- Drive chart frame: caption, legend, stepper, hint, edge-to-edge rule (the chart itself is drawn by script).
- Chat: message line, own message, join/leave line, alert line + banner, play tag, name entry, composer.
- Pregame page: key players, season so far, standings, "Season per game" with ranks.
- Team card: schedule and roster.
- List row used by roster, key players and settings.

## How the system is built

- Previews are static renditions of the page's own CSS (`components/bundle.css`), not the live scripts.
- Fonts load from Google Fonts; no font files, team logos or player photos are stored in it.
- Dark-theme corners (14 / 8px) live in `bundle.css`, because a radius token can't differ by theme.
- The repo copy (`design/system/`) is the design system; the claude.ai page shows beta's copy and is published from it.

## To check

- Wanted, waiting on the viewer: two separate lists, the palette with one value per colour and the roles linking to it. Claude's design system viewer only allows links to colours in its Light/Dark table, so for now the palette sits after the roles in that table. Revisit if the viewer's format adds a single-value colour list.
- The design system page is read-only ("synced from code"), which is what lets it show role → palette links; its banner mentions /design-sync, but here the designer publishes from the repo. Palette colours still get a greyed-out Dark column (the page's own layout).

- Palette is 55 colours: 16 of them are chat name colours and 9 are 3D figure materials. Worth a later look at whether the chat colours can share steps with other families, and whether the 3D materials need their own steps.
- Beta and rule disagree (owner to decide): the visual-style rule keeps signal yellow for the BALL tab and line to gain only, but beta also uses it for the ticker ball dot, the shown drive, back to live and the simulator bar.
- Beta and rule disagree: the same rule keeps red for possession changes and missed or blocked kicks, but beta also uses it for feed errors.
- Beta and rule disagree: upcoming kickoffs in the ticker follow the phone's clock format, not always 24 h.
- A blocked punt returned for a touchdown can show red while ESPN still counts the drive as current, then turns neutral.
- Beta and the design system disagree on "no one-off corners": the replay panel on phones (14px bottom) and the ticker's small RZ tag (4px) have their own.
