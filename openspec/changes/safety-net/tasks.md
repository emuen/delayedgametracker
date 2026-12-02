# Plan: automate the "by eye" rules (owner, 2 Dec 2026)

Each slice is test-only (no page change) and committed on its own, so the work can stop anywhere.
At go-live, each spec rule's "Checked by:" line is updated to the check that now covers it.

- [x] 1. Spoiler rules: game list with scores off, "No spoilers" teams (ticker, alerts), alerts hold during a play (delay check); sound switches (rules check)
- [x] 2. Drive card (UI check, light pass; a deliberately broken card was caught): opens on the still picture, replay and stop, stepping, game view pauses while busy, ticker extras outside the card
- [x] 3. Player photos (rules check; ticker faces in the UI check): silhouette, same faces in the ticker, open roster data, preload order, kept on the phone. Roster retry stays by eye (it waits 15 s+ between tries)
- [x] 4. Other behaviour (UI check): main game first, choosing teams, syncing to the stream, charts use the page's fonts. Stay by eye: sheets lock the page (the test browser never spills a sheet's scroll onto the page, so a test couldn't fail; tried 2 Dec) and the redraw when fonts arrive late
- [x] 5. Info box layout (rules check): fixed size with card room, three cards, notes on their own line and text never cut were already tested (stale "by eye" labels); added steady height and three cards. Placement goes to the screenshot check
- [x] 6. Visual check (tests/visual.js, sessions and go-live only): 10 example plays flat and 3D + 4 key screens vs saved pictures; steady across runs; a deliberate font change was caught (54 of 58 pictures). Covers drive-chart drawing rules, info box placement and styling, chips, cards, team colours. The injury scene stays by eye (it only shows during a live animation)
- [x] 7. Publish smoke check (after each publish: the three links load with the right titles); lab-age nudge at session start (7 days). At go-live: relabel "Production only through the gate" as enforced by the GitHub rule, and the stale "by eye" labels found in slices 1 and 5

## Open decision for the owner
- Spec says sounds play only in live games, but the doink also plays when replaying a drive (drive card). Keep it in replays (change the spec) or live only (change the page)?

## Go-live (2 Dec 2026)
- [x] Spec deltas: rules now covered by a check get their new "Checked by:" line; new rules for owner-only merge, error reporting, reports never spoiling, the game-day watcher
- [x] golive.sh: all checks pass; 4 key-screen pictures differ from known good only by the display font (the saved pictures were taken without the web font); visual check pinned to Copenhagen time
- [ ] Owner approves the rules and the picture differences
- [ ] Go-live review
- [ ] finish.sh
