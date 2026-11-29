# Delay Booth: project guide

A personal phone web page that follows NFL games drive by drive, **held back by a user-set delay** so nothing spoils a delayed TV stream (the owner watches the Rams on DAZN). Vanilla JS, no build step, hosted on GitHub Pages from `main`. Used by the owner and three friends. The owner is a product manager, not a coder: explain in plain words, keep replies short.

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

## Environments
- **Production:** https://emuen.github.io/delayedgametracker/ (repo root files).
- **Beta:** https://emuen.github.io/delayedgametracker/beta/ (the `beta/` folder; tab title starts "BETA").
- **Lab:** https://emuen.github.io/delayedgametracker/lab/ (the `lab/` folder; tab title starts "LAB"). A throwaway copy of beta for wilder experiments. Work in `lab/` directly; `./scripts/lab.sh` resets it to the current beta. Keep beta to fixes and small things while an experiment runs, copy beta fixes into the lab when they matter there. If the owner keeps an experiment, it becomes the next beta (with beta's fixes copied in); if not, delete `lab/`.
- **Simulation:** add `?sim=1&speed=1|2|4|16&from=1..4#g-<eventId>` to either. It replays a finished game as if live; other games in the same window score alongside. 401873057 = JAX at TEN, week 10 (good default, from Q3).

## Start of a session
1. Install the tools (the machine starts empty):
   `npm i -g @fission-ai/openspec@latest && export OPENSPEC_TELEMETRY=0`
   `mkdir -p /home/claude/test3d && cd /home/claude/test3d && npm init -y >/dev/null && npm i -s three@0.128.0` (for the 3D test pictures)
2. Pull, then run `./scripts/from-beta.sh` so the root files hold beta's latest work (another session may have pushed since; skipping this lets `beta.sh` overwrite newer beta work).
3. Check what's pending: `openspec list`.

## Workflow: two speeds
Lab and beta are a **fast loop**: no spec, no full test run. Going live passes the **gate**. OpenSpec commands: `/openspec-propose`, `/openspec-apply-change`, `/openspec-archive-change`, `/openspec-explore` (skills in `.claude/skills/`).

### Lab and beta (fast loop)
1. Change the root files (or `lab/` for experiments).
2. If play text could be affected, run the play check (5 s). Run the UI check (25 s) only for layout, CSS or markup changes. Picture sheets only when drawing changed; look at 1–2 images at most.
3. Publish to beta: `./scripts/beta.sh`, then commit **only `beta/`** and push. Production keeps the last approved root files.
4. **Add one line to the running note**: `openspec/changes/next-release/proposal.md` under "What Changes" (what changed, and why if the owner said). Create the change with `openspec new change next-release` if it doesn't exist. No specs yet.
5. The owner tries it on his phone and replies in batches.

Lab changes get no note; if an experiment becomes beta, add one line for it.

### Going live (the gate) — only when the owner says so
1. **Write the spec change.** Turn the running note into the OpenSpec change: rename `next-release` to a short name for the batch, finish `proposal.md`, add spec deltas for every rule that is new or changed (`## ADDED` / `## MODIFIED` with the full requirement, each with a scenario and a "Checked by:" line), a short `tasks.md`. `openspec validate <name> --strict` must pass. Show the owner the rules in plain words; he approves.
2. **Run `./scripts/golive.sh`.** It brings beta into the root files and runs the play, delay, rules, load and UI checks. Errors, failures and UI flags are fixed on beta first.
3. **Explain every difference from "known good"** that golive.sh lists, in plain words ("punt returns now say −5 yd return"). The owner confirms each is intended. Anything he didn't ask for is fixed on beta, and the gate runs again.
4. **Independent code review.** Start the `golive-reviewer` agent (`.claude/agents/golive-reviewer.md`) with only the change name; its instructions are fixed in that file, don't rewrite them. (If that agent type isn't offered in the session, start a general-purpose agent and pass the file's body word for word, plus the change name.) It writes `openspec/changes/<name>/review.md`. For each bug, risk or tidy finding, fix it on beta (and rerun golive.sh) or ask the owner in plain words if it needs his decision, then replace `Outcome: open` with what was done. Craft findings don't block: fix small ones if quick, otherwise leave them open and `finish.sh` moves them to the maintenance backlog.
5. **New rules get a test where possible** (play check fixtures, `tests/rules.js`, `tests/delay.js`, `tests/ui.js`); otherwise "Checked by: by eye".
6. **The automatic GitHub checks must be green** on the latest commit.
7. Then: `./scripts/finish.sh <name>`. It moves open craft findings to the backlog and refuses to finish without a review record with every other finding closed; then saves the new "known good" and archives the change. Commit everything changed for the go-live (root files, `tests/golden.json`, `openspec/`, and any new or changed tests and scripts), push.

### Maintenance (keeping the code easy to change)
Craft findings from reviews (code that works but is hard to maintain) live in `openspec/maintenance/backlog.md`; they never block a go-live. The go-live review adds new ones automatically (`scripts/finish.sh` moves open craft findings there). Real bugs found in old code are fixed through beta like any other change.
- Work an item as a normal beta change, one or a few small items at a time. **Behaviour must not change**: the play check shows 0 differences and the rules, delay and UI checks pass. Add tests first where an item touches untested logic.
- Add one line per item to the running note ("Maintenance M-012: ..."); move the item to "Done" when it goes live.
- Review records from full reviews of existing code are kept in `openspec/maintenance/`.

### Game-day hotfix
If production breaks during a game: fix the root files, run the play, delay, rules and UI checks, push to production straight away, and add a line to the running note. The spec catches up at the next go-live.

## Checks
All need the repo served: `python3 -m http.server 8765` (from the repo). They share their browser setup in `tests/browser.js`. **A page error fails every check.**
- **Play check** `node tests/run.js [beta|lab]` (5 s): 3 real examples of each of ~118 play types; diffs info box, chips, banners, labels, caption and hold against `tests/golden.json` ("known good" = what's live). `--strict` fails on any difference, and when golden.json is missing. Golden entries of removed examples show as differences. `--accept` saves the run as known good (root files only, no errors); with a type filter (`node tests/run.js fg_ --accept`) only those entries change. Each example's key (`type#i`) must be unique. `--shots [typeRegex] [--3d]` writes a picture sheet to `tests/out/` (about 3 min for all in 3D).
- **Delay check** `node tests/delay.js [beta|lab]` (5 s): nothing shows ahead of the delay, checked on what the user sees (page text, score header, ticker, alerts, game list, stats) with the page's clock moved forward: plays held back, opening mid-game (feed lag, plays without an ESPN time), raising the delay during a live animation, the ticker freezing after a longer delay, Final and live scores in the game list (and its decisions on their own), the right stats snapshot.
- **Rules check** `node tests/rules.js [beta|lab]` (5 s): exact checks of label and name rules (full names, fourth-down penalties, yards from text, Unknown), the info box layout (no card for a player not yet named) and the drawing plan. Add a check here for each new rule that can be tested this way.
- **Load check** `node tests/load.js [beta|lab]` (10 s): no two page scripts declare the same global name (they share one global scope), and a live game open for 4 s doesn't hammer ESPN (summary, scoreboard and offline retries counted). Give every new top-level constant a name unique to its file (e.g. `DOCK_POLL_MS`).
- **UI check** `node tests/ui.js [beta|lab]` (30 s): key screens at phone size, light and dark, every sheet opened and every screen, sheet and scrolling row scrolled through; writes `tests/out/ui.png` and prints flags (tap targets under 44 px, native-looking controls, controls near the edge, too wide, cut-off text). Fix every flag, then look at the sheet once against the visual-style spec.
- **GitHub** runs all of them after every push (`.github/workflows/checks.yml`): production and beta, plus the delay and rules checks on the lab if there is one. The roster and crew bots start the checks after their commits, so the latest commit always has a result.
- `scripts/players.py` (daily roster) keeps the old `players.json` and fails if the new roster looks incomplete.
- `tests/fixtures.json` is built by `tests/build_fixtures.py` from a season dump (outside the repo). Add synthetic cases there for new edge cases.

## Rules for agents
- **The owner does not review code.** Never show him code or diffs, never open pull requests; push straight to `main` (beta folder, or root files once approved). He judges behaviour; quality is on you, the checks and the go-live review, so hold a high bar.
- **Models (to save the owner's token budget):** sessions run on Sonnet (`.claude/settings.json`), the beta, lab and maintenance loop included. The go-live reviewer always runs on Opus (set in its agent file). Helper agents use Sonnet. Suggest the owner switch the session to Opus only for a hard bug the checks can't pin down.
- Make small and medium changes directly. Use helper agents only for big batches. No reviewer passes on the beta loop; the one independent review happens at go-live.
- Keep reports to a few lines: what changed, beta link, anything to decide. No recaps. Don't mention the 2D fallback; it is maintained silently.
- A new rule from the owner goes in the running note now and into a spec at go-live, never only into this guide.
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
| main.js | Drive list taps, sync to stream, tabs, keep-screen-on, startup |
| players.js | Player photos (`Players`): `players.json` (nflverse rosters, refreshed daily by `.github/workflows/players.yml` → `scripts/players.py`, keyed by ESPN id), `find`/`byId`, preloading (`warm`, `preload`), `imgOf` for the chart (CORS) and `face()` HTML. One image size (160 px). Cache Storage `db-players-v1`; the chart's picture cache includes `Players.ver()` so a late photo gives a fresh picture |
