## ADDED Requirements

### Requirement: A component earns the right to be different
A new screen part SHALL reuse a component the page already has unless it has a real reason to differ (owner's rule, 3 Dec 2026): few components, one way to do each thing. Checked by: go-live review, design check.

#### Scenario: A new sheet
- **WHEN** a new feature needs a sheet
- **THEN** it uses the shared sheet component rather than a look of its own

### Requirement: One sheet component
Every sheet (settings, teams, your teams, week picker, team card, welcome name, ticker view) SHALL share one header and behaviour: a grab handle, a ✕ close button at the top left, the title, and the sheet's own actions at the top right; swiping down on the handle or header closes it while the content still scrolls normally. Checked by: UI check.

#### Scenario: Swiping a sheet away
- **WHEN** the user drags the settings sheet's header down past a third of its height
- **THEN** the sheet closes (a shorter drag snaps back; a fast flick also closes it)

#### Scenario: Ticker view's drive page
- **WHEN** the user is on a drive page inside the ticker view
- **THEN** the top-left button is a back arrow instead of the ✕

### Requirement: Sheets slide in and out
All sheets and panels SHALL open with a slide up from the bottom while the backdrop fades in, and slide down on close (about 0.3 s in, a little faster out), from one shared rule; with reduced motion they appear and disappear at once. A closed sheet is invisible and can't be tapped. Checked by: by eye.

#### Scenario: Opening settings
- **WHEN** the user opens settings
- **THEN** the sheet slides up from the bottom and the page behind dims

### Requirement: Colours in two levels
The page and the charts SHALL take every colour from one palette (the only place colour codes live) through named roles (page background, main text, signal fill, plate fill ...); only roles change between light and dark. The design system in the repo (`design/system/`) describes the colours, corners and components of beta, with rules and a preview for each component and no working notes, dates or experiments in it. Checked by: design check.

#### Scenario: A one-off colour
- **WHEN** a change adds a colour code outside the palette
- **THEN** the design check fails
