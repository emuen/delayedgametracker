# architecture Specification

## Purpose

TBD - created by archiving change pregame-and-harness. Update Purpose after archive.

## Requirements

### Requirement: Pure logic never touches the page
The delay rule, the play-text reading and the feed reading (delay.js, playtext.js, feed.js) SHALL decide and read only, and never change the page, so they can be tested on their own. Checked by: lint check.

#### Scenario: Delay code drawing something
- **WHEN** a change makes the delay rule change the page directly
- **THEN** the lint check fails

### Requirement: New links, files and services earn their place
A new link between files, a new file or shared name, and a new outside service, library, font or API SHALL earn their place like a new component; prefer an existing file from the code map and file-unique names. The page talks only to listed outside services (ESPN, including its league leaders at sports.core.api.espn.com, logos, player photos, three.js, Firebase for the chat, the fonts, Sentry). Checked by: lint check, load check, go-live review.

#### Scenario: A new outside address
- **WHEN** a change makes the page call a service that isn't listed
- **THEN** the lint check fails

### Requirement: Small files and functions
Files SHALL stay under 600 lines and functions under 80 lines; older exceptions are listed and may not grow in number. Checked by: lint check.

#### Scenario: A file grows past 600 lines
- **WHEN** a change takes a file over 600 lines
- **THEN** the lint check fails

### Requirement: Problems reported only with codes
The page SHALL report problems to the owner only through the one reporting call, with numbers and short codes, never play text, scores or names. Checked by: reporting check, go-live review.

#### Scenario: A new quiet failure
- **WHEN** a change adds a report for a new problem
- **THEN** it goes through the reporting call with codes only
