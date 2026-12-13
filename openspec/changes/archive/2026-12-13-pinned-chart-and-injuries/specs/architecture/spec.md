## MODIFIED Requirements

### Requirement: New links, files and services earn their place
A new link between files, a new file or shared name, and a new outside service, library, font or API SHALL earn their place like a new component; prefer an existing file from the code map and file-unique names. The page talks only to listed outside services (ESPN, including its league leaders at sports.core.api.espn.com, logos, player photos, three.js, Firebase for the chat, the fonts, Sentry). Checked by: lint check, load check, go-live review.

#### Scenario: A new outside address
- **WHEN** a change makes the page call a service that isn't listed
- **THEN** the lint check fails
