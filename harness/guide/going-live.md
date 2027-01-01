# Going live, undo and hotfix

## Going live (the gate): only when the owner says so
1. **Close the spec change.** Rename `openspec/changes/next-release` to a short name for the batch, finish `proposal.md` and add a short `tasks.md`. The rules were written and approved before building; compare them with what beta does, and ask the owner where they differ. A rule that slipped through without a spec gets one now, by steps 1 to 3 of `new-behaviour.md`. What is not going live yet moves, with its rules and thinking, to a fresh `next-release`. `openspec validate <name> --strict` must pass. Remind the owner in plain words of what goes live and what was assumed without asking him; he says yes. If the project has a designer agent, let it confirm that the design system matches.
2. **New rules get a check where possible;** otherwise the spec says "Checked by: by eye".
3. **`node harness/run.js golive`** runs every check in its strict form. `FAIL` is fixed on beta first. `ASK` goes to the owner: every difference from "known good" explained in plain words (send pictures if there are any), every rule made easier to pass. Upkeep past its limit is done now or put off by him, never by you: write his "not now" in `openspec/maintenance/not-now.md`.
4. **Independent review.** Start the `golive-reviewer` agent with only the change name. (If that agent isn't offered, start a general-purpose agent with the body of `.claude/agents/golive-reviewer.md` word for word.) It writes `openspec/changes/<name>/review.md`.
5. **Close the findings.** Fix each bug, risk and tidy on beta, or ask the owner if it needs his decision, and replace `Outcome: open` with what was done. Craft findings never block: fix small ones, leave the rest open for the backlog.
6. **If anything changed after the review,** run `golive` again and start the reviewer once more with the change name and "follow-up": it looks only at what changed since. After two follow-ups with changes still coming, stop and ask the owner.
7. **`node harness/run.js finish <name>`** refuses, and says why, if the checks or the review belong to an older version, a finding is open or upkeep is past its limit. Otherwise it saves "known good", moves craft findings to the backlog, archives the change, pushes beta and opens the pull request.
8. **Give the owner the full link** and say what he gets by merging. Call it ready only when the GitHub checks are green.

## Undo
If the last release broke production and the fix isn't quick: `node harness/run.js undo`. It opens a pull request that puts production back; beta keeps the work. Give the owner the link. Fix it on beta, and the next go-live brings it back.

## Hotfix
Branch from production (`git checkout -b hotfix origin/main`), fix, add the test that would have caught it, run `node harness/run.js check --strict`, push, and open a pull request into production with `gh api repos/<repo>/pulls`. No review and no upkeep gate. After the merge: run `start` (it brings production into beta), add a line to the running note, and give the owner the link to delete the branch. The spec catches up at the next go-live.
