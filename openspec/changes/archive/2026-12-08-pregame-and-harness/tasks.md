# Go-live: pregame-and-harness (8 Dec 2026)

- [x] Chat switched off on the production link (beta and lab keep it); reporting check covers it
- [x] Spec deltas for every new or changed rule; `openspec validate --strict` passes
- [x] Owner approves the rules (8 Dec)
- [x] golive.sh: all checks pass except the 17 expected picture changes (chips, drive list, sheet header); one UI flag on the chat (beta only) did not repeat on a rerun
- [x] Owner confirms the picture changes (8 Dec)
- [x] Go-live review: 2 bugs, 2 risks, 3 tidies fixed on beta; 3 craft findings to the backlog. The UI check's chat-alert scroll flag (beta-only chat) is intermittent and would not reproduce under instrumentation; left as a note
- [ ] GitHub checks green on beta
- [ ] finish.sh opens the go-live pull request
