# The design system

`design/system/` is **a snapshot of the design agreement right now**: colours, type, spacing, components and rules the owner has agreed to and that are on beta. Every agent builds from it instead of guessing. Each branch has its own copy: beta's is the current agreement, production's changes with a go-live.

- `README.md`: principles, what each colour is for, type, shape and space, motion, voice, the component list.
- `tokens.json`: every value, each with a note on its use. The palette (one value per colour) and the roles (what a colour is for, pointing at the palette) are two separate lists.
- `components/<Name>/README.md`: what it is, when to use it, how it behaves on phone and desktop.

**In:** what is agreed and on beta, written as it stands ("the dial has four steps").

**Never in:** experiments, open questions, dates, who decided what, names of mood boards or rounds of feedback, how it used to be. Working notes go in `design/notes.md`; decisions live in `openspec/changes/archive/`.

**When things disagree:** the specs, beta and the running note win over the design system. If beta disagrees with a spec or the note, nobody picks a side: ask the owner.

The `designer` agent keeps it true. Use it when the look changes on beta, not for lab.
