# Review

Reviewed: 2026-12-29 · 22 files · Not ready yet: no spoilers found on the page, but one bug, two risks and one tidy to close first

## Findings

### 1. After a run with a lateral, the touchdown still goes to the wrong player
- Severity: bug
- Where: playtext.js, `tally` (the carry branch) and `scoreDetail` (`SCORE_LINES`)
- What: The proposal and the new rule say the chip names the last ball carrier after a lateral. That works for a catch that is tossed on and for kick returns, but not for a run. Tried "J.Cook left end to BUF 27 for 2 yards. Lateral to K.Shakir for 73 yards, TOUCHDOWN.": the chip says "J.Cook, 73 yds" and the story says "J.Cook · 1 carry, 2 yds, TD"; K.Shakir, who scored, is nowhere. Production does the same, so it is not new, but the release says it is fixed. The unit test only covers the catch. A test with a run is needed for both the chip and the story.
- Outcome: fixed: after a lateral the chip and the drive story both name the last man, on runs, catches and interception returns; unit tests for each

### 2. Error reports can now carry pieces of play text
- Severity: risk
- Where: monitor.js, `clean` and `MON_SAFE_TEXTS`
- What: Messages starting "Failed to execute ..." used to be withheld and are now sent with the quoted values cut out. The cutting pairs up quote marks, so it goes wrong when the value itself holds one. Tried: a selector holding "Ja'Marr Chase 12 yards" is sent as "'…'Marr Chase 12 yards"]' is not a valid selector", and a broken feed file leaves an unquoted piece ("Bills lead") in the report. Text after the colon with no quotes, and anything after "Permission denied", is also sent as it is, as long as it isn't shaped like "K.Cousins" or capitals. The same broken-file message without the "Failed to execute" start ("Unexpected token 'B', ..."Cook","a":Bills lead"...") gets through whole; production already has that gap, because the pattern expects the quote straight after the comma, not after three dots. This goes to Sentry and the owner's email, not onto the page, and needs an unusual error, but the rule says any text that could hold play text is withheld. Safer: keep only the fixed start of such a message plus known endings, and cut everything after "Unexpected token 'x'". Add these texts to the unit test.
- Outcome: fixed: only the browser's own words are sent (the start of the message and a known ending), everything else is cut; the reviewer's examples are in the unit test

### 3. One short hiccup ends the watcher's night
- Severity: risk
- Where: scripts/watch-loop.js, `main` and `checkIn`
- What: Any single failed request ends the run as "failed": ESPN not answering once, or Sentry not accepting one check-in. Tried with a healthy game and Sentry answering 503 once: the run stopped in round 1 and marked itself failed. A failed run starts no successor. Before, a hiccup cost one hourly check; now, on a night when GitHub starts only one run (the case this was built for), the rest of the night is unwatched, and the owner gets an email about a fault that isn't there. The new rule says that run checks every hour until no game is on. Try a failed request again after a minute or so, don't let a failed check-in count as a failed check, and after a real failure go on watching and report it at the end or once. Also, from reading only (not tried): cancelling a run by hand gives no result either, so the second job looks set to start a replacement up to three times.
- Outcome: fixed: a failed request is tried three times a minute apart, a failed check-in no longer ends the run, and after a real failure the watching goes on (Sentry hears at once, GitHub emails when the run ends); a run stopped by hand is not replaced; harness check added

### 4. The rule says the safety chip names the tackler; only the story does
- Severity: tidy
- Where: playtext.js, `scoreDetail` and `driveStory`; the other-games spec change, "Scoring chips"
- What: For "J.Allen sacked in End Zone for -8 yards, SAFETY (B.Chubb)." the opened drive names B.Chubb, but the chip reads "J.Allen sacked in End Zone for -8 yds, SAFETY." The proposal and the new rule both promise the tackler in the chip. The story also names nobody when two players share the tackle ("(B.Chubb and C.Wilkins)"). Either make the chip name the tackler, or word the rule to match what the page does. If the code changes, add a unit test for the chip and for a shared tackle.
- Outcome: fixed: the chip and the story both name the tackler, or both of them when shared; unit tests added

### 5. Who scored is worked out separately for the chip and for the story
- Severity: craft
- Where: playtext.js, `SCORE_LINES`/`scoreDetail`, `driveStory` and `tally`
- What: Returns, laterals and safeties now share one function (`scorerOf`). Interceptions and fumble recoveries still have their own patterns in the chip and in the story, so they can drift apart.
- Suggestion: Move those two into `scorerOf` as well.
- Size: small
- Outcome: backlog M-053

### 6. Guards for a missing monitor.js are left over beside the new stand-in
- Severity: craft
- Where: core.js, feed.js, players.js, pregame.js, chatui.js (`typeof Monitor!=="undefined"`)
- What: core.js now always provides a `Monitor`, and the new calls rely on it, but seven older calls still check for it first. A reader can't tell which way is right.
- Suggestion: Remove the checks in the files loaded after core.js, and keep the one in drivecore.js, which loads before it. feed.js also runs alone in the unit check, so give the test page the same stand-in.
- Size: small
- Outcome: backlog M-054
