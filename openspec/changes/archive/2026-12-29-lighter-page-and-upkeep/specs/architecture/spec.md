## ADDED Requirements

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
