# Review

Reviewed: 2026-12-28 · 6 files · Not ready yet: no spoilers found, but two bugs, three risks and four tidies to close first

## Findings

### 1. If live.js doesn't load, nobody is told
- Severity: bug
- Where: monitor.js, `MON_CORE`
- What: The list of the page's own files leaves out live.js, which index.html loads and the game view needs (`render()` calls `liveTick`). Tried with live.js blocked: no "Something didn't load" banner and no core-file-missing report, although the new rule covers every page file. An open game would then fail on each redraw, with only knock-on errors reported. The list is a hand-kept copy of the script tags, so the next new file can be forgotten the same way: a check that every page script in index.html is in the list would catch it.
- Outcome: live.js added to the list; a unit test compares the list with every page script in index.html

### 2. Chat messages that mention you lost their highlight
- Severity: bug
- Where: index.html, `.cm.hit`
- What: The colour change left half of the old rule behind (`background:var(--page-bg) 22%,transparent)`). That isn't valid, so the browser drops it: the background is see-through and only the thin line on the left remains. Confirmed in the browser. Seen on beta only, since the chat is off on production, but the broken line would go live.
- Outcome: fixed: plain background behind the message, no signal yellow

### 3. The "No new data" banner stays away in the most likely quiet-feed case
- Severity: risk
- Where: render.js, `staleBanner`; core.js, `poll` (`S.lastOk`) and `getJSON`
- What: The 90 seconds count from ESPN's last answer, not from the last answer with something new in it. If ESPN keeps answering with the same frozen game, the clock restarts every 6 seconds and the banner never shows. If ESPN answers with an error, the error banner shows instead. So this banner appears only when a request hangs without an answer, and no new request is made until the browser gives up on it. The rules check sets the time by hand, so it doesn't show this. Either word the rule as "no answer from ESPN" (and give a hanging request a time limit, so "still trying" is true), or count from the last changed data, with care for halftime and long breaks. The owner should choose.
- Outcome: owner's choice (28 Dec 2026): the banner means ESPN doesn't answer; text and rule now say so

### 4. A page file that arrives broken still sends the knock-on errors
- Severity: risk
- Where: monitor.js, `fileMissing` and the "load" listener
- What: A file cut short is only noticed once the whole page has loaded, after the errors it causes are already waiting to be sent. Tried it: a cut drivecore.js gives 4 error reports plus the clear one, a cut core.js 9 plus the clear one. The limit is 10 per visit, so one more error would push out the report that names the file. The new rule promises one report for "doesn't arrive or doesn't run"; the reporting check only tests "doesn't arrive". Dropping the waiting errors when a missing file is found would fix it, plus a test with a cut file.
- Outcome: waiting knock-on errors are dropped when a missing file is found; the reporting check now covers a file cut short

### 5. The same 0-0 fault can still show in the game list and ticker
- Severity: risk
- Where: delay.js, `delayedState`
- What: The header now ignores a newest play that ESPN sends as 0-0, but the score "one delay ago" for other games, used just after opening, still takes the newest due play as it is. An empty score is skipped, a 0-0 is not, so a 3-7 game could show 0-0 there. The new rule only names the header, but it is the same cause, and the other-games rule says scores never go backwards. Use the highest score among the due plays there too, with a unit test.
- Outcome: the early scores also take the highest score among the due plays; unit test added

### 6. The banner stays up when you open another game
- Severity: tidy
- Where: render.js, `render` (the early return while a game is loading)
- What: The banner is only cleared once the new game's data is in. Until then the old "No new data for 3 min" sits above "Loading the game…". Confirmed in the browser. Clear it before that early return.
- Outcome: cleared while the new game loads; rules check added

### 7. Turnovers returned for a touchdown are not red
- Severity: tidy
- Where: render.js, `renderDrives` (`lost`, `TURNOVER_RES`)
- What: "Pick-six", "Fumble return TD" and a blocked punt returned for a touchdown are not red, although the ball changed hands, and they are shown bold like the drive team's own scores. The new rule names interceptions, fumbles and blocked punts without this exception. Either make them red or write the exception into the rule, and add these labels to the rules check. The owner should choose.
- Outcome: owner's choice (28 Dec 2026): stays neutral, it is a score for the defence; the exception is written into the rule and the rules check

### 8. The new ticker rule says more than the ticker does
- Severity: tidy
- Where: specs/other-games/spec.md "A steady ticker"; alerts.js, `dockGames`; index.html, `.tk.done`
- What: The rule says the ticker never dims and its chips keep their order. In the page, finished games are dimmed to 75%, and chips are sorted live, upcoming, finished, so a chip moves when its game starts or ends. This was already so before this release. If that is what the owner wants, the rule should say it: no dimming as a whole, and a score never moves a chip.
- Outcome: rule reworded to what the ticker does: only finished chips step back, a score never moves a chip

### 9. Three texts still ask for font weights that don't exist
- Severity: tidy
- Where: index.html, `.tk .ln em` (600), `.tk.flash .ln em` and `.tk.flash .ln b` (500), `.game .sc .pend` (500)
- What: These use the display font, which the new rule allows only at 700 to 900. The browser falls back to a weight it has, so little or nothing looks wrong, but the release says this was cleaned up. Set them to 700.
- Outcome: set to 700
