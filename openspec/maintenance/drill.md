# Sabotage drill

Last run: 2026-12-28 · `node harness/run.js drill` · planted bugs the unit check caught, per file.

A bug that got through is a gap in tests/unit.js: add a test that fails with it (normal case, boundary, missing data), or, if it changes nothing anyone could see, leave it. The browser checks cover some of these; the drill only runs the unit check.

| File | Planted | Caught | Got through | Score |
| --- | --- | --- | --- | --- |
| delay.js | 289 | 258 | 31 | 89% |
| playtext.js | 1022 | 862 | 160 | 84% |

## delay.js: what got through

- **pruneSnaps** (7): line 113 ArithmeticOperator → `Date.now() + delayMs()`; line 114 ConditionalExpression → `true`; line 114 EqualityOperator → `i <= s.length - 1`; line 114 ArithmeticOperator → `s.length + 1`; line 114 EqualityOperator → `s[i + 1].t <= cut`; line 115 ConditionalExpression → `true`; …
- **holdTexts** (6): line 93 StringLiteral → `"Stryker was here!"`; line 100 ConditionalExpression → `true`; line 100 ConditionalExpression → `false`; line 100 AssignmentOperator → `key -= p.id + ":" + k + ";"`; line 100 StringLiteral → `""`; line 100 StringLiteral → `""`
- **ok** (5): line 157 StringLiteral → `""`; line 159 ArrayDeclaration → `["Stryker was here"]`; line 161 ConditionalExpression → `true`; line 161 LogicalOperator → `!j || FINALTRY[id]`; line 164 StringLiteral → `""`
- **fetchEarly** (4): line 138 StringLiteral → `""`; line 139 ConditionalExpression → `false`; line 139 BlockStatement → `{}`; line 149 StringLiteral → `""`
- **noteFeedLag** (3): line 50 EqualityOperator → `lag <= 0`; line 50 EqualityOperator → `lag > FEED_LAG_MAX_S`; line 53 StringLiteral → `""`
- **endedDue** (2): line 169 EqualityOperator → `w >= last`; line 179 ObjectLiteral → `{}`
- **lagEst** (1): line 45 MethodExpression → `S.lagSamples`
- **markShown** (1): line 80 ConditionalExpression → `true`
- **delayedState** (1): line 127 ConditionalExpression → `true`
- **checkFinal** (1): line 155 ConditionalExpression → `false`

## playtext.js: what got through

- **scrub** (66): line 99 MethodExpression → `t.replace(/^.*?reported in as eligible\.`; line 99 Regex → `/.*?reported in as eligible\.\s*/i`; line 100 Regex → `/\*\*\s*Injury Update:\s*[A-Z]{2,4}-\S+(`; line 100 Regex → `/\*\*\s*Injury Update:\s*[A-Z]{2,4}-\S+(`; line 100 Regex → `/\s*\*\*.*/`; line 100 Regex → `/\s\*\*.*$/`; …
- **scoreDetail** (17): line 204 Regex → `/\s*\((?:No Huddle,?\s*)?(?:Shotgun|No H`; line 204 Regex → `/^\s\((?:No Huddle,?\s*)?(?:Shotgun|No H`; line 204 Regex → `/^\S*\((?:No Huddle,?\s*)?(?:Shotgun|No `; line 204 Regex → `/^\s*\((?:No Huddle,?\s*)(?:Shotgun|No H`; line 204 Regex → `/^\s*\((?:No Huddle,\s*)?(?:Shotgun|No H`; line 204 Regex → `/^\s*\((?:No Huddle,?\S*)?(?:Shotgun|No `; …
- **tally** (14): line 277 Regex → `/\s*\([^)]*\)\s*/`; line 277 StringLiteral → `"Stryker was here!"`; line 277 Regex → `/^\S*\([^)]*\)\s*/`; line 277 ConditionalExpression → `true`; line 277 ConditionalExpression → `false`; line 277 LogicalOperator → `(q.type || {}).text && ""`; …
- **tidy** (10): line 138 Regex → `/[\s.]*/`; line 138 Regex → `/[\s.]$/`; line 138 Regex → `/[^\s.]*$/`; line 139 Regex → `/\s([.,])/g`; line 139 StringLiteral → `""`; line 139 Regex → `/\./g`; …
- **retSuffix** (10): line 182 StringLiteral → `""`; line 186 StringLiteral → `""`; line 188 StringLiteral → `""`; line 188 StringLiteral → `""`; line 188 BlockStatement → `{}`; line 188 StringLiteral → `""`; …
- **driveStory** (10): line 222 MethodExpression → `d.plays || []`; line 222 ArrayDeclaration → `["Stryker was here"]`; line 222 ArrayDeclaration → `["Stryker was here"]`; line 225 Regex → `/for (\d+) yards, TOUCHDOWN/`; line 225 ArrayDeclaration → `["Stryker was here"]`; line 227 StringLiteral → `"Stryker was here!"`; …
- **outcomeOf** (8): line 244 StringLiteral → `"Stryker was here!"`; line 245 ConditionalExpression → `true`; line 245 StringLiteral → `"Stryker was here!"`; line 247 Regex → `/extra point|two.point|kickoff/i`; line 247 StringLiteral → `"Stryker was here!"`; line 248 StringLiteral → `"Stryker was here!"`; …
- **firstCarry** (5): line 39 Regex → `/\b[A-Z][^a-z]?\.(?:St\. )?[A-Z][A-Za-z'`; line 41 Regex → `/\b([A-Z][A-Za-z'’]+(?:-[A-Z][A-Za-z])?)`; line 41 Regex → `/\b([A-Z][A-Za-z'’]+(?:-[A-Z][A-Za-z]+)?`; line 43 Regex → `/ (Jr\.|Sr\.|III|II|IV)/`; line 45 Regex → `/^[A-Z][^a-z]?\./`
- **pl** (5): line 270 StringLiteral → `""`; line 271 StringLiteral → `""`; line 271 StringLiteral → `""`; line 272 StringLiteral → `""`; line 273 StringLiteral → `""`
- **intOf** (4): line 159 Regex → `/\.?\s*/`; line 159 Regex → `/^\.\s*/`; line 159 Regex → `/^\.?\s/`; line 162 ConditionalExpression → `true`
- **boxNames** (3): line 76 ArrayDeclaration → `["Stryker was here"]`; line 76 ArrayDeclaration → `["Stryker was here"]`; line 76 ArrayDeclaration → `["Stryker was here"]`
- **keptFumble** (2): line 169 ConditionalExpression → `false`; line 169 EqualityOperator → `i <= 0`
- **driveOf** (2): line 242 ArrayDeclaration → `["Stryker was here"]`; line 242 ConditionalExpression → `true`
- **nameKey** (1): line 52 Regex → `/^([A-Z])\.\s?[A-Z]\.\s*(\S.*)/`
- **shortNames** (1): line 87 ConditionalExpression → `false`
- **scoreText** (1): line 197 StringLiteral → `""`
- **returnerOf** (1): line 199 StringLiteral → `"Stryker was here!"`
