# Delay Booth's design system: the practical part

The rules for any design system are in `harness/guide/design.md`. Here is what is special to this one.

- **Who it is for:** the owner and three friends, mostly on phones, during ads and quiet moments in a game. Phone first, but it is opened on wide screens too: cover both widths and both themes, light first.
- **The page on claude.ai:** https://claude.ai/artifact/1hNhGJzNRMPcb4GboaKk69 shows beta's copy; its files under `project/` are the files in `design/system/`, path for path. It is read-only (`"editing": "code"` in `design-system.json`, which must stay), so the repo is always the starting point. After a push, publish the changed files there if the session has the Artifact tools (patch mode, `design-system.json` last). If not, say so in one line; the next session that can, catches up.
- **File rules:** colour, spacing and radius families in `tokens.json` are lists of `{name, value, usage}`. Every component has `README.md` (first sentence = summary) and `preview.html` (line 1 is the `@dsCard` marker). `components/bundle.css` is the page's own CSS, condensed, for the previews. Set `lastChange` in `design-system.json`.
- **Colours** live in `:root` of index.html: the palette above the `ROLES` comment, and the dark block only re-points roles. After a colour change run `node scripts/design-colours.js`, which rebuilds the system's colour section and keeps the usage notes; write a note for any new role.
- **Looking at it:** `node harness/run.js check ui` puts pictures in `tests/out/`. Then `node harness/run.js check design` must pass.
- **Changing the page's code** when a task asks for it: bump `?v=` and follow the rest of `CLAUDE.md`.
