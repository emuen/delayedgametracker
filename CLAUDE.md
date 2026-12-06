# Delay Booth: project guide

A personal phone web page that follows NFL games drive by drive, **held back by a user-set delay** so nothing spoils a delayed TV stream (the owner watches the Rams on DAZN). Vanilla JS, no build step, hosted on GitHub Pages, published from the branches by `.github/workflows/pages.yml`. Used by the owner and three friends. The owner is a product manager, not a coder: explain in plain words, keep replies short.

**What the page must do, and why, lives in the specs: `openspec/specs/<area>/spec.md`.** Read the spec for any area you touch before changing it. This guide is only how to work. Decision history lives in `openspec/changes/archive/`.

| Spec area | Covers |
|---|---|
| delay-and-spoilers | the delay, never spoiling, team spoiler settings (most important) |
| drive-card | the shared drive chart component and its controls |
| info-box | info box text, chips, size |
| play-labels | correct labels, corrections ahead of ESPN |
| drive-chart | how a drive is drawn |
| player-photos | photo cards, preloading, caching |
| other-games | ticker, alerts, scoring chips, sounds |
| scoreboard-and-game-list | score header, game list, week picker |
| visual-style | the look, light/dark, the UI checklist |
| environments-and-release | environments and the go-live gate |

## Environments (one branch each; one copy of the code)
- **Production:** https://emuen.github.io/delayedgametracker/ = the `main` branch. Changes only through a go-live pull request (or a hotfix pull request).
- **Beta:** https://emuen.github.io/delayedgametracker/beta/ = the `beta` branch (tab title "BETA · ...", stamped when the site is built). All everyday work happens here.
- **Lab:** https://emuen.github.io/delayedgametracker/lab/ = a `lab` branch, only while an experiment runs (tab title "LAB · ..."). Start it from beta (`git checkout -b lab beta && git push -u origin lab`). If the owner keeps the experiment, merge `lab` into `beta`; either way delete the branch afterwards (`git push origin --delete lab`), and the /lab/ link disappears at the next publish.
- **Reviews look at beta (owner's rule, Dec 2026):** any review of the page (UX/UI, design system, code, a feature) starts from the `beta` branch, never from production or lab. Beta is the state of the art; production lags behind it, and lab holds experiments that may go nowhere. Mention a lab experiment only as such, and never treat it as the current design.
- **The design system describes beta only** (owner's rule, Dec 2026): https://claude.ai/artifact/1hNhGJzNRMPcb4GboaKk69. It is a snapshot of the current design agreement: no experiments (lab work goes in only once merged into beta) and no working notes (those live in `design/notes.md`). The `designer` agent (`.claude/agents/designer.md`) is accountable for it: use it to update the system after an agreed UI change on beta, to check UI work against it (phone and desktop), and for new components.
- **Live data:** the `data` branch holds the rosters and crews (`players.json`, `crews.json`) and the league ranks from before this week (`ranks.json`), written only by the roster, crew and ranks bots (`.github/workflows/players.yml`, `crews.yml`, `ranks.yml`, which run the scripts from main; `scripts/ranks.js` saves only between weeks, when no game of the coming week has started). No code there and no pull requests; never edit it by hand.
- **Publishing:** every push to main, beta or lab, and every bot update, rebuilds and publishes the whole site within a minute or two (`scripts/build-site.sh`). Shared files (`scripts/shared.sh`) sit in the site root: rosters and crews from the data branch, sounds from main; the page loads them with `rootUrl()`.
- **Simulation:** add `?sim=1&speed=1|2|4|16&from=1..4#g-<eventId>` to any link. It replays a finished game as if live; other games in the same window score alongside. 401873057 = JAX at TEN, week 10 (good default, from Q3).

## Start of a session
`scripts/session-start.sh` runs automatically (hook in `.claude/settings.json`): installs openspec and three.js, switches to the `beta` branch, brings it up to date and merges in anything newer on main (go-lives, hotfixes), lists pending changes and what's on beta, and reports beta's latest GitHub checks and any very recent push (another session). If it printed a `!` line, deal with that first; run it by hand if the hook didn't run.

## Workflow: two speeds
Lab and beta are a **fast loop**: no spec, no full test run. Going live passes the **gate**. OpenSpec commands: `/openspec-propose`, `/openspec-apply-change`, `/openspec-archive-change`, `/openspec-explore` (skills in `.claude/skills/`).

### Lab and beta (fast loop)
1. On the `beta` branch (or `lab` for experiments), change the files.
2. Run the unit check (1 s) if delay.js or playtext.js changed. If play text could be affected, run the play check (5 s). Run the UI check (25 s) only for layout, CSS or markup changes. When drawing or styling changed, run the visual check (20 s) and look at 1–2 diff images at most.
3. Commit and push the branch. The beta link updates within a minute or two; production is untouched.
4. **Add one line to the running note**: `openspec/changes/next-release/proposal.md` under "What Changes" (what changed, and why if the owner said). Create the change with `openspec new change next-release` if it doesn't exist. No specs yet.
5. The owner tries it on his phone and replies in batches.

Lab changes get no note; if an experiment is merged into beta, add one line for it.

### Going live (the gate) — only when the owner says so
1. **Write the spec change.** Turn the running note into the OpenSpec change: rename `next-release` to a short name for the batch, finish `proposal.md`, add spec deltas for every rule that is new or changed (`## ADDED` / `## MODIFIED` with the full requirement, each with a scenario and a "Checked by:" line), a short `tasks.md`. `openspec validate <name> --strict` must pass. Show the owner the rules in plain words; he approves.
2. **Run `./scripts/golive.sh`** on the beta branch. It runs the unit, play, visual, delay, rules, load, UI and reporting checks. Errors, failures and UI flags are fixed on beta first.
3. **Explain every difference from "known good"** that golive.sh lists, in plain words ("punt returns now say −5 yd return"); for changed pictures, send the owner the diff images (`tests/out/visual-diff/`). The owner confirms each is intended. Anything he didn't ask for is fixed on beta, and the gate runs again.
4. **Independent code review.** Start the `golive-reviewer` agent (`.claude/agents/golive-reviewer.md`) with only the change name; its instructions are fixed in that file, don't rewrite them. (If that agent type isn't offered in the session, start a general-purpose agent and pass the file's body word for word, plus the change name.) It writes `openspec/changes/<name>/review.md`. For each bug, risk or tidy finding, fix it on beta (and rerun golive.sh) or ask the owner in plain words if it needs his decision, then replace `Outcome: open` with what was done. Craft findings don't block: fix small ones if quick, otherwise leave them open and `finish.sh` moves them to the maintenance backlog.
5. **New rules get a test where possible** (`tests/unit.js` for logic in delay.js or playtext.js, covering normal, boundary and missing-data cases, play check fixtures, `tests/rules.js`, `tests/delay.js`, `tests/ui.js`); otherwise "Checked by: by eye".
6. **The automatic GitHub checks must be green** on beta's latest commit.
7. Then: `./scripts/finish.sh <name>`. It moves open craft findings to the backlog and refuses to finish without a review record with every other finding closed; then saves the new "known good", archives the change, commits and pushes beta, and opens the go-live pull request (beta → main) with the proposal as its description. Only the owner can merge into main (a GitHub rule he set): his tap on Merge, once the checks are green, is the go-live approval. Tell the owner it's open and ready for him to merge; once merged, production publishes within minutes.

### Maintenance (keeping the code easy to change)
Craft findings from reviews (code that works but is hard to maintain) live in `openspec/maintenance/backlog.md`; they never block a go-live. The go-live review adds new ones automatically (`scripts/finish.sh` moves open craft findings there). Real bugs found in old code are fixed through beta like any other change.
- Work an item as a normal beta change, one or a few small items at a time. **Behaviour must not change**: the play check shows 0 differences and the rules, delay and UI checks pass. Add tests first where an item touches untested logic.
- Add one line per item to the running note ("Maintenance M-012: ..."); move the item to "Done" when it goes live.
- Review records from full reviews of existing code are kept in `openspec/maintenance/`.

### Game-day hotfix
If production breaks during a game: branch from main (`git checkout -b hotfix origin/main`), fix, run the unit, play, delay, rules and UI checks, push, and open a pull request into main through the REST API (`gh api repos/emuen/delayedgametracker/pulls -f title="Hotfix: ..." -f head=hotfix -f base=main -f body="..."`). Tell the owner to merge it once the checks are green (about 3 minutes); only he can merge into main. Then merge main into beta, add a line to the running note, and delete the hotfix branch. The spec catches up at the next go-live.

## Checks
Each check tests the files of the branch you have checked out, and serves the repo on 8765 itself if nothing runs there; each file's header explains its options (the old `beta|lab` folder argument is unused now). **A page error fails every check.** Shared browser setup: `tests/browser.js`.
- **Unit check** `node tests/unit.js` (under 1 s, no browser, no server): the delay rule (delay.js) and play-text reading (playtext.js), one function at a time; a failure names the function that broke. Run it on every change to those files. For each new or changed rule, test every function it relies on: the normal case, the boundaries (exactly at a limit and one step either side), missing or odd data (no ESPN time, empty lists, unknown names, overtime, ties), and each scenario in the rule's spec. Every bug fixed gets a test that would have caught it. A known bug is a `todo` test until fixed.
- **Play check** `node tests/run.js` (5 s): ~118 play types × 3 real examples vs `tests/golden.json` ("known good" = live). `--strict` fails on any difference; `--accept [typeFilter]` saves known good (finish.sh does this at go-live); `--shots [typeRegex] [--3d]` writes a picture sheet. Example keys (`type#i`) must be unique.
- **Visual check** `node tests/visual.js` (20 s, sessions only, not on GitHub): the drive chart for 10 example plays (flat and 3D) and 4 key screens, compared pixel by pixel with `tests/visual/` ("known good" pictures = live); flags any picture more than 0.5% changed and writes diff images to `tests/out/visual-diff/`. Run it when drawing or styling changed; `--accept` saves known good (finish.sh does this at go-live). At go-live, show the owner each changed picture's diff image and explain it.
- **Delay check** `node tests/delay.js` (5 s): nothing shows ahead of the delay, on everything the user sees, with the page's clock moved forward.
- **Rules check** `node tests/rules.js` (5 s): exact label, name, info-box layout and drawing-plan rules. Add a check here for each new rule that can be tested this way.
- **Load check** `node tests/load.js` (10 s): no duplicate global names across scripts (give new top-level constants a file-unique name, e.g. `DOCK_POLL_MS`); a live game doesn't hammer ESPN.
- **UI check** `node tests/ui.js` (30 s): key screens at phone size, light and dark; flags small tap targets, native controls, edge crowding, overflow, cut-off text. Fix every flag, then look at `tests/out/ui.png` once against the visual-style spec.
- **Reporting check** `node tests/monitor.js` (15 s): error reports to Sentry (`monitor.js`) from the page at its real production, beta and lab addresses (stand-in DSN, reports caught): an error and a quiet problem are reported, with the environment and game id; nothing sent holds play text, a score, taps or console lines; the lab and a simulation send nothing. Run it when monitor.js or a `Monitor.problem` call changes.
- **GitHub** runs them all after every push to main, beta or lab and on pull requests (`.github/workflows/checks.yml`). The play check fails on differences only on main and on pull requests; on beta and lab it lists them.
- `players.json` and `crews.json` on main and beta are a fixed sample the checks use (`ranks.json` there is an empty sample, season 0, which never matches a week) (the live ones are on the data branch), so tests don't change when a player is traded.
- `tests/fixtures.json` comes from `tests/build_fixtures.py` (season dump outside the repo); add synthetic cases there for new edge cases. `scripts/players.py` keeps the old roster if a new one looks incomplete.

## Rules for agents
- **The owner does not review code.** Never show him code or diffs. Push everyday work straight to `beta`; production changes only through the go-live or hotfix pull request, whose description is plain words (the rules and differences), never code. He judges behaviour; quality is on you, the checks and the go-live review, so hold a high bar.
- **Models (to save the owner's token budget):** sessions run on Sonnet (`.claude/settings.json`), the beta, lab and maintenance loop included. The go-live reviewer always runs on Opus (set in its agent file). Helper agents use Sonnet. Suggest the owner switch the session to Opus only for a hard bug the checks can't pin down.
- **If a push fails with an access error** (common in a session's first push): attach the repo yourself with the `add_repo` tool (owner `emuen`, repo `delayedgametracker`, access `push`), follow its clone instructions if it gives a new path, then push again. Don't ask the owner to fix it.
- Make small and medium changes directly. Use helper agents only for big batches. No reviewer passes on the beta loop; the one independent review happens at go-live.
- Keep reports to a few lines: what changed, beta link, anything to decide. No recaps. Don't mention the 2D fallback; it is maintained silently.
- A new rule from the owner goes in the running note now and into a spec at go-live, never only into this guide.
- Never push to `main` directly (the go-live and hotfix pull requests are the only way in).
- GitHub's GraphQL API is blocked in these sessions, so `gh pr ...` commands fail: use `gh api` REST calls (`repos/emuen/delayedgametracker/pulls`, `.../pulls/<n>/merge`, `.../pulls/<n>/ccr/auto_merge`).
- **Error reporting (Sentry):** `monitor.js` loads first and reports page errors, plus quiet problems through `Monitor.problem(key, info, err)` (once per visit and game; `info` = numbers and short codes only, never play text, scores or names). Reports go only from the real production and beta links, and only once `MON_DSN` is set. The owner gets Sentry's emails. `vendor-sentry.js` is Sentry's code, rebuilt with `scripts/sentry-bundle.sh`; don't edit it.
- **Game-day watcher:** `.github/workflows/watch.yml` runs from main once a day and every hour through the NFL game windows (owner's choice): the ESPN format check (`scripts/espn-shape.js`; when the page starts reading a new ESPN field, add it there) and, while a game is live, the live page check (`scripts/watch-page.js`: the game opens without page errors; ESPN turns away browsers on GitHub's machines, so whether the page keeps up with the feed is reported from the phones instead); it checks in with Sentry's cron monitor and fails (GitHub emails the owner) when something is wrong.
- ESPN can't be reached from the sandbox. To fetch live data, push a temporary workflow to the `scrape-debug` branch (see git history), read the result, then reset: `git push -f origin main:scrape-debug`.
- Bump the `?v=` number in index.html for every JS file you change (chart3d.js's lives in main.js, where it is loaded; bump main.js's too then).

## Visual style values ("Ballpark × Station")
The rules are in the visual-style spec; the values:
- Light: bg #f3f2ee, surface #fff, line #d9d7d1, ink #161616, muted #615f59, plate #1b1b1b / plate ink #f6f4ee, signal yellow #f2c230. Corners `--r` 10px, `--rs` 6px.
- Dark "Blue-hour slate": bg #1e232a, surface #2a3039, line #343b46, ink #eef1f4, muted #a4acb6, signal #e9bc34, red #ee6352; score plates outlined only (`--plate-border`), corners 14/8 px; dark sky and turf in the charts, dark info box (drivecore `DKM`). Dark team colours fall back to the team's own colour with a light edge on the header badges.
- Type: Big Shoulders Display (`--display`, numbers and labels) + Work Sans (`--body`). Reuse the tokens; no one-off colours or corners. New controls get their look from the base layer at the top of the CSS.
- Mood boards and mockups: https://claude.ai/artifact/CdXPvVJpsvVkVCwrWTX7ob (Round 4 light, Round 5 dark).

## Code map
`index.html` holds the markup and CSS. Classic scripts load in this order and share globals:

| File | What |
|---|---|
| monitor.js | Error reporting to Sentry (`Monitor`): off until `MON_DSN` is set, production and beta only; catches page errors, `Monitor.problem()` for quiet failures (feed failing or stalled, ESPN drive result missing, 3D trouble, roster file); strips anything that could spoil (`clean`, `safeInfo`, `keepCrumb`, `scrub`). Loads `vendor-sentry.js` a few seconds after startup |
| drivecore.js | Shared by both charts: timing plan, what each play is drawn with (`drawPlan`), colours (`pal`), chips (`chipFor`), banners (`overlayState`), the info box layout (`boxLayout`, tested on its own) and drawing, yardage format (`ydStr`), FG paths, doink watch, and the one still-picture call with the flat-chart fallback (`still(spec[, want3d])`) |
| chart2d.js / chart3d.js | Renderers with the same API: `render(spec)` still image, `replay(holder,spec,opts)`, `hits(spec)`. 3D (three.js r128 from cdnjs) is the default; 2D is the automatic fallback |
| core.js | State `S`, settings, simulation, polling, broadcast crews; `rootUrl(name)` for every shared root file (crews.json, players.json, the sounds; list in `scripts/shared.sh`) |
| delay.js | The delay rule, in one place (`Delay`, the only global): `isDue`, `happenedDue`, `newestDue`, `waitMs`, `receivedAt`, `dueAt`; the game view's steps `holdTexts` → `visible` (reads only) → `markShown`; feed lag (`noteFeedLag`, `lagEst`), box-score pruning, a game's state one delay ago (`stateAt`, `early`, `fetchEarly`), Final (`finalSafe`, `checkFinal`). `tests/delay.js` covers it |
| feed.js | ESPN feed reading: teams and colours, drive results (`endOf`, `resultLabel`), field positions, kicks, blocks, fumbles, `latestDrive()`, the team-colour picker (`pickTeamColor`, also used by the game list and ticker). Label corrections: `endOf` with `penaltyKeepsResult` and `textGain` (failed 4th downs), `driveState` (own result over "Unknown"), `latestDrive` (end spots from yards, TDs at the goal line) |
| render.js | Game view rendering (the delay's three steps are spelt out in `render()`; per-data work cached in `viewCache`), drive list, `playKind`, chart choice |
| playtext.js | `PlayText`: reading ESPN's play text in one place: names (`namesIn`, `nameKey`), `tidy`, interceptions, kept fumbles, the other games' scoring lines (`scoreDetail`) and drive stories (`driveStory`) |
| chartspec.js | `fieldChart3D(L,specOnly)`: a drive into a renderer spec, plus all info-box text (`condense`, `calloutOf`) and the change-of-possession, defensive score, try note rules |
| stats.js | Game info and stats tabs |
| games.js | Game list, routing (`#g-<id>`, `#w-...`), settings, teams sheet. The list's spoiler decisions are pure functions (`listState`, `listShows`, `recordOf`; tested in `tests/delay.js`); `lsView` is the only place that starts a Final check |
| live.js | Live animation of each new play (heads-up `S.lead`, snap, reveal at `playTime + delay`) |
| alerts.js | Other games: dock (ticker) at the user's delay (`isDue`), holding alerts while a play is under way (`mainHot`), scoring chips and the scoring-drive story (`scoreStory`), sounds; `dongSettingsChanged()` for the settings sheet |
| drivecard.js | The drive card, used by the game view (`renderDrives`) and the ticker sheet (`dongOpen`); the only place option is `onBusy`. `tests/ui.js` flags it if the two places' cards offer different controls |
| chat.js | GameDay chat rules and backends (`Chat`): the delay rule for messages (`stampFor`, `dueAt`, `isDue`, `pick`: a message stamped `gt` = sender's live moment shows at `gt + reader's delay`), phase (opens 20 min before kickoff, deleted 1 h after the end), names, slow mode, colours, mentions, join/leave lines (`sysLines`), the demo backend (pretend friends TV-Tom 10 s and Laggy-Lise 18 s; used while `CHAT_FIREBASE` is null and in `?sim=1`) and the Firebase backend (Realtime Database + anonymous sign-in, loaded lazily from gstatic). `CHAT_FIREBASE` (null = demo) holds the project's web config; the database rules and the owner's setup steps are in `firebase/` (`database.rules.json`, `SETUP.md`). Pure parts tested in `tests/unit.js`, held-back messages in `tests/delay.js` |
| chatui.js | The chat (`ChatUI`): Chat button under the clock toggles it. Phone (under 780 px): the chat is a sheet like the others, nearly full height, sized to the visible screen (`visualViewport`); the current drive card sits at its top (render.js puts it in `#chatCard` while `ChatUI.hostsCard()`; opening and closing re-render so there is only ever one card, the live one), chat below with its box at the bottom; with little room (keyboard up, `CHATUI_SHORT_PX`) the card shows only its chart. The page behind does not move. Other games' alerts arrive via `ChatUI.alert` from `scoreShow` (line + 4 s banner, tap = `dockOpen`, the chat steps aside and returns at the same scroll position); wide (780 px and up): a 340 px column on the right, the card stays in the game view. A sheet opening over the phone chat closes it. Messages are appended in the order they become due (not by game moment); a small "↩ 3rd & 7 · TEN 34" tag shows when the sender was reacting to an earlier play than your newest. Only due messages ever reach the DOM; unread dot and "New messages" pill for due messages only; welcome name sheet; name in Settings. `Monitor.problem("chat-load")` if Firebase fails |
| (base CSS + core.js) | ONE sheet component: every `.sheet` (the chat panel too) and the ticker view `.dongview` share the slide transition (closed = laid out but `visibility:hidden`; tests wait with `B.settle`), the `.sheethead` header (✕ `.sx` top left, title, actions right) and the grab handle + swipe-down-to-close added by core.js. Principle: a component has to earn the right to be different; reuse before adding |
| main.js | Drive list taps, sync to stream, tabs, keep-screen-on, startup |
| players.js | Player photos (`Players`): `players.json` (nflverse rosters, refreshed daily by `.github/workflows/players.yml` → `scripts/players.py`, keyed by ESPN id), `find`/`byId`, preloading (`warm`, `preload`), `imgOf` for the chart (CORS) and `face()` HTML. One image size (160 px). Cache Storage `db-players-v1`; the chart's picture cache includes `Players.ver()` so a late photo gives a fresh picture |
