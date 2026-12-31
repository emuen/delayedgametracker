# Maintenance

**The owner is reminded by GitHub, not by you.** A job opens an issue once beta has been quiet for two days, and repeats it at a calm rhythm; closing it means not now. While he is building, say at most one line about maintenance, at the end of a piece of work.

When he asks for "the outstanding maintenance": `node harness/run.js upkeep`. Start with what is past its limit, then do the small items as one batch on beta.

- **Backlog** (`openspec/maintenance/backlog.md`): code that works but is hard to maintain. `finish` adds craft findings here. **Behaviour must not change** when you work on an item. Add tests first where it touches untested logic. Mark a finished item "(on beta)" at the end of its title, and move it to "Done" when it goes live. More than the limit waiting stops a go-live.
- **Sabotage drill** (`node harness/run.js drill`, if the project has one): plants small bugs and sees whether the tests notice. Turn what got through into tests. A score under the target stops a go-live.
- **Full review** of existing code: the `golive-reviewer` agent with "full", an area name and a list of files, one area at a time. Records are kept as `openspec/maintenance/review-<area>.md`; bugs, risks and tidies found there must be closed before the next go-live.
- **Not now** (`openspec/maintenance/not-now.md`): only the owner can say it. It lasts 31 days at most.

## The harness itself
The shared files come from the owner's `foundation` repo.

**Bring in a newer version:** attach and clone `foundation` (same owner), then from its folder run `node bin/setup.js <path to this project>` on the beta branch. It says what changed and stops if a shared file was edited here. Run the checks, commit, push, and add a line to the running note.

**Improve it:** when something here would help every project (a sharper check, a clearer instruction, a mistake the harness let through), change it in `foundation`, following its `CLAUDE.md`, and bring it in with an update. Something that only makes sense for this project goes in `guide/`, `guide/review.md` or `harness.json` instead.
