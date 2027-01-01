# Everyday work

The same in every project that uses the harness. Branch names below are the defaults; `harness.json` has the project's own.

## Where things are
- **Production** = `main`. It changes only through a pull request that the owner merges. His tap on Merge is the approval.
- **Beta** = `beta`. All everyday work, and the starting point for every review.
- **Lab** = a `lab` branch, only while a bigger experiment runs that may be thrown away.

`node harness/run.js start` gets a session onto an up-to-date beta and prints what is pending. In Claude Code it runs by itself; in a chat, run it by hand. Deal with lines starting with `!` first.

## First: tweak or new behaviour?
- **New feature, new or changed rule, or anything that touches what must never go wrong:** read `new-behaviour.md` in this folder and follow it. You challenge the idea and bring the edge cases, he decides, the spec is written and approved, and only then do you build.
- **Small tweak, or a bug that breaks a rule that already exists:** straight to the fast loop.
- **Lab:** no spec. It gets one when he wants it on beta.

Say what you think also about a tweak: if it works against a rule or makes something worse, tell him before you build it.

## The fast loop
No full test run. Going live is a separate gate, only when the owner says so.
1. Make the change on beta.
2. Run the checks that fit it: `node harness/run.js check <name> ...`. Fix and repeat until they pass, **at most three tries at the same problem**, then stop and tell the owner what is in the way. Never make a check pass by weakening it.
3. Commit and push.
4. Add one line to the running note, `openspec/changes/next-release/proposal.md` under "## What Changes": what changed, and why if the owner said. Create it with `openspec new change next-release` if it doesn't exist. Lab gets no note until it is merged into beta.

The owner tries it himself and replies in batches.

## Rules
- **The owner does not review code.** Never show him code or diffs. He judges behaviour; quality is on you, the checks and the review.
- **Fix the cause, not the example.** Find the rule behind a problem and fix the whole class of cases. Every bug fixed gets a test that would have caught it.
- **Everything new has to earn its place:** a component, a library, a file, a check. Reuse first.
- **A rule that matters gets a check.** Written rules are requests; a check is what stops a mistake. Write a rule down only when it takes judgement.
- **A new rule from the owner** goes into the spec now (`new-behaviour.md`), not only into a guide or the running note.
- **Only the owner makes a rule easier to pass:** raising a limit, dropping a check, adding a "not now". Ask first. The go-live pull request lists every such change.
- **Reports are a few lines:** what changed, the full link to try it on a line of its own, anything to decide. No recaps.
- **Tokens are the owner's budget.** Sessions and helper agents run on Sonnet; only the go-live reviewer runs on Opus. Make small and medium changes directly, and use no reviewer in the fast loop.
- **Never push to production.** Sessions can't delete branches either: give the owner the link, `https://github.com/<repo>/branches`.
- **If a push fails with an access error,** attach the repo with the `add_repo` tool (access `push`) and push again. `gh pr` doesn't work in Claude sessions; use `gh api`.
