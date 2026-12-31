# What the reviewer must know about Delay Booth

Read by the `golive-reviewer` agent before its general checks.

**The most important rule: never spoil.** Nothing may show, sound or be announced before the user's delay: plays, scores, stats, alerts, sounds, "Final", photos named ahead of the text. Read `openspec/specs/delay-and-spoilers/spec.md` every time, and `guide/code-map.md` for where things belong.

**Check first:**
1. **Spoilers,** in every place new or changed code shows, plays or sends something. The rule lives in delay.js; code that works it out for itself is a finding.
2. **ESPN's data:** absent fields, "Unknown", overtime, ties, two-point tries, penalties, no time on a play. Logic that leans on ESPN's wording where a structured field exists is fragile.
3. **Long games and phones:** timers or listeners that pile up, lists without a limit, work repeated on every poll, redraw or animation frame, anything heavy during the live animation. The owner's rule: the page is never heavy, in data, work or things to read.
4. **Reports to Sentry** never carry play text, scores or names.
5. **Shared files** (`scripts/shared.sh`) load with `rootUrl()`, so they work under /beta/ and /lab/. Fixes that matter to a running lab branch are noted.
6. **Housekeeping:** a `?v=` bump in index.html for every changed JS file; the visual-style rules for any UI change (tokens, 44 px tap targets, no browser defaults).

**Tests:** new or changed logic in delay.js or playtext.js needs unit tests for the normal case, the boundaries and missing data. A missing test for a spoiler rule is a risk, otherwise craft.

**Good practice here** is a small vanilla-JS phone page with no build step, whose scripts share one global scope: watch for hidden coupling through globals, the same idea done two ways, growing text patterns, and logic tangled with drawing so it can't be tested.
