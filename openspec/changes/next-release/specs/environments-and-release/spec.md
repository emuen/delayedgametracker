# Spec Delta

## MODIFIED Requirements

### Requirement: Independent code review at go-live
Before going live, a separate reviewer agent that did not write the changes SHALL review all code changed since the last go-live, following fixed instructions kept in the repo: bugs, edge cases, conflicts with the specs, leftover debug code, duplication, beta and lab copies out of step, and missing `?v=` bumps. Its findings SHALL be recorded with the change, each with what was done, and a go-live SHALL NOT complete until every finding is closed. Checked by: finish script.

#### Scenario: The reviewer finds a bug
- **WHEN** the review finds a bug the tests missed
- **THEN** it is fixed on beta, a test is added where possible, and the gate runs again

#### Scenario: The review was skipped
- **WHEN** a go-live is finished without a review record
- **THEN** the finish step stops and nothing is archived
