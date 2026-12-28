# Maintenance

Read this before working on a maintenance item, or when the owner asks for the outstanding maintenance.

## Maintenance (keeping the code easy to change)
Craft findings from reviews (code that works but is hard to maintain) live in `openspec/maintenance/backlog.md`; one item never blocks a go-live, more than ten waiting do (see Upkeep). The go-live review adds new ones automatically (`scripts/finish.sh` moves open craft findings there). Real bugs found in old code are fixed through beta like any other change.
- Work an item as a normal beta change, one or a few small items at a time. **Behaviour must not change**: the play check shows 0 differences and the rules, delay and UI checks pass. Add tests first where an item touches untested logic.
- Add one line per item to the running note ("Maintenance M-012: ..."); move the item to "Done" when it goes live.
- Review records from full reviews of existing code are kept in `openspec/maintenance/`. When a bug, risk or tidy finding from one is fixed, replace its `Outcome: open` with what fixed it: golive.sh lists open ones and finish.sh refuses to go live while any is open (`scripts/open-findings.sh`).
- **Sabotage drill** `node scripts/drill.js` (about 2 min, sessions only): plants small bugs in delay.js and playtext.js one at a time and runs the unit check against each; writes the score and every bug that got through to `openspec/maintenance/drill.md`. Monthly or before a go-live that touches those files (session start says when it is due); turn what got through into unit tests.
- **Upkeep** (`scripts/upkeep.js`): what is outstanding, its limits and the reminder's rhythm, in one place. A full code review is due every 90 days (golive-reviewer in full mode, one area at a time) and the drill every 30.
  - **The owner is reminded by GitHub, not by you.** `.github/workflows/upkeep.yml` opens an issue once beta has been quiet for two days, and repeats it every 4 days when something is past its limit, otherwise every 14. Closing the issue means not now, for 14 days. It uses no tokens.
  - **While he is building, don't interrupt.** Session start prints the same list for you; at most one line about it at the end of a piece of work.
  - When he asks for "the outstanding maintenance", run `node scripts/upkeep.js`, start with what is past its limit, then do the small items as one batch on beta.
- The type and lint checks' known lists (`tests/types-baseline.json`, `tests/lint/known.json`) are part of the backlog: shrink them with `--accept` whenever a change fixes some.
