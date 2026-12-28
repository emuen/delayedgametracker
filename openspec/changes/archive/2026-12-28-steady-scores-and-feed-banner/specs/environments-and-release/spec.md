## MODIFIED Requirements

### Requirement: Four environments
The page SHALL exist as production (the `main` branch, the live page), beta (the `beta` branch, where the owner tries changes on his phone), lab (a `lab` branch, only while a bigger experiment runs) and simulation (a finished game replayed as if live, on any of them). Each branch has one copy of the code, and every push publishes the whole site within minutes. Beta and lab are marked "BETA" and "LAB" in the tab title. Checked by: publish check.

#### Scenario: Opening beta
- **WHEN** the owner opens the beta link
- **THEN** the tab title starts with BETA and the page shows the beta branch's latest work

#### Scenario: Ending an experiment
- **WHEN** an experiment is kept or dropped
- **THEN** the lab branch is merged into beta (if kept), and the owner is asked to delete it on GitHub (sessions can't delete branches)

## ADDED Requirements

### Requirement: A missing page file is one clear problem
If one of the page's own files doesn't arrive or doesn't run, the page SHALL show "Something didn't load · Tap to reload" and send one report naming the file, without the knock-on errors it causes. Checked by: reporting check.

#### Scenario: A file doesn't arrive
- **WHEN** drivecore.js fails to load
- **THEN** the reload banner shows and one report names drivecore.js

### Requirement: Simulator changes take effect in place
Changing the simulator's speed or start quarter SHALL take effect without reloading, and a speed change keeps the game clock where it is. Checked by: by eye.

#### Scenario: Speeding up
- **WHEN** the user changes the speed from 2x to 16x
- **THEN** the game goes on from the same moment, faster
