# Proposal

## Why

Delay Booth has been built by prompting, one change at a time. The rules and decisions behind the page lived in the project guide (CLAUDE.md) and in the owner's Claude memory. That worked for one person with one assistant, but regressions kept slipping into production, and anyone new (a person or a different AI tool) would start without the context. Writing the rules down as specs keeps them in the repo, visible to every agent, and gives each future change something to be checked against.

## What Changes

- Records the page's current behaviour as specs. No behaviour of the page changes.
- Moves the owner's decisions and standing rules out of the project guide into the specs, so there is one place for them.
- Marks how each requirement is checked today: the play check (`tests/run.js`), the UI check (`tests/ui.js`), the delay check (`tests/delay.js`), or by eye.
- Sets up the two-speed workflow: lab and beta stay a fast loop with no spec needed; going live passes a gate (spec updated, tests pass, every difference from "known good" explained, new rules tested where possible).

## Capabilities

### New Capabilities
- `delay-and-spoilers`: the user-set delay, never showing anything ahead of it, and the per-team spoiler settings
- `drive-card`: the shared drive chart component and its controls, the same in the game view and the ticker
- `info-box`: the text box above the chart and the chips on the chart: wording, emphasis and size
- `play-labels`: labelling every play and drive correctly, including corrections ahead of ESPN
- `drive-chart`: how a drive is drawn: lanes, line to gain, changes of possession, penalties
- `player-photos`: player photo cards, their order, preloading and caching on the phone
- `other-games`: the ticker of other games, holding alerts during plays, scoring chips and sounds
- `scoreboard-and-game-list`: the score header, the game list and the week picker
- `visual-style`: the "Ballpark × Station" look, light and dark, and the UI checklist
- `environments-and-release`: production, beta, lab and simulation, and the go-live gate

### Modified Capabilities

## Impact

- New `openspec/` folder; OpenSpec skills for Claude Code in `.claude/skills/` (and `.agents/skills/` for other tools).
- CLAUDE.md slimmed to how to work; rules now live in `openspec/specs/`.
- New `tests/delay.js`, `scripts/golive.sh`, and a GitHub workflow that runs the checks on every push.
- No change to the page itself.
