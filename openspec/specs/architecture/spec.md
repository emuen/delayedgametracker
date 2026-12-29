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

### Requirement: The page is never heavy
The page SHALL never be heavy to use: not in data, in work for the phone, or in reading (owner's rule, 28 Dec 2026). Limits are kept for the page's download, the player list's download, requests to ESPN, and the work done while a drive plays and while scrolling; raising one takes the owner's yes. Checked by: load check (data and work), by eye (reading).

#### Scenario: A change makes the page heavier
- **WHEN** the page and its scripts would download as more than 210 kB
- **THEN** the load check fails

### Requirement: Shared facts and rules live in one place
The 32 teams (codes, names, ESPN ids, divisions, colours) SHALL live in one file, and whether a game may show as over SHALL be decided by one rule that every part of the page uses. Checked by: unit check.

#### Scenario: A second rule for Final
- **WHEN** another file decides for itself that a game is over
- **THEN** the unit check fails
