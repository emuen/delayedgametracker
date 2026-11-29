# Proposal

## Why

Running note for the next go-live: one line per beta change. Finished into a proper proposal at go-live.

## What Changes

- Beta (27 Nov): with 3 players named, the photo cards overlap (bigger, first named on top) instead of shrinking. Note: the player-photos spec already describes this, though production still shrinks them.
- Beta (28 Nov): number plates and photos also appear when play text uses full names ("Caleb Williams pass to Rome Odunze"), not only short names ("C.Williams").
- Go-live review now uses a fixed reviewer (`.claude/agents/golive-reviewer.md`) and leaves a written record (`review.md` in the change); `scripts/finish.sh` refuses to complete a go-live without it. Owner wanted the same instructions every time and proof that the review happened (29 Nov 2026).

## Capabilities

### New Capabilities

### Modified Capabilities
- `environments-and-release`: the go-live review uses fixed instructions and leaves a record
- `player-photos`: photos and number plates also for full names in play text
- `info-box`: a third photo card overlaps instead of shrinking

## Impact

Release process, and two beta changes to photo cards and number plates.
