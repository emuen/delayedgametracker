# Proposal

## Why

Four changes have been waiting on beta, two of them since 26 Nov, and the go-live review needed fixed instructions and a record. Going live brings production in line with beta and with the specs written on 28 Nov.

## What Changes

- Beta (26 Nov): a failed 4th down shows "Downs" at once even when the only foul is by the offence (the defence declines it) or a taunting/unsportsmanlike foul after the play; yards are read from the play text when the feed has no number yet.
- Beta (26 Nov): ESPN's live "Unknown" drive result is never shown when the page can decide; when nobody can decide yet, the drive says Unknown.
- Beta (27 Nov): with 3 players named, the photo cards overlap (bigger, first named on top) instead of shrinking.
- Beta (28 Nov): number plates and photos also appear when play text uses full names ("Caleb Williams pass to Rome Odunze"), not only short names ("C.Williams").
- Process (29 Nov): the go-live review follows fixed instructions (`.claude/agents/golive-reviewer.md`) and leaves a record (`review.md`); `scripts/finish.sh` won't complete a go-live without it. The owner wanted the same instructions every time and proof the review happened.

## Capabilities

### New Capabilities

### Modified Capabilities
- `play-labels`: which penalties still leave a turnover on downs; yards from play text; Unknown only when nobody can decide
- `player-photos`: photos for full names in play text
- `info-box`: number plates for full names; a third card overlaps
- `environments-and-release`: the go-live review uses fixed instructions and leaves a record

## Impact

Production gets beta's labels, info box and photo card changes. Release process gains the reviewer file and finish script. New rule checks in `tests/rules.js`.
