## RENAMED Requirements

- FROM: `### Requirement: Lab and beta need no spec`
- TO: `### Requirement: Small tweaks and lab need no spec`

## MODIFIED Requirements

### Requirement: Small tweaks and lab need no spec
Small tweaks, bugs that break a rule that already exists, and lab SHALL NOT need a spec or the full test run, so trying things stays a fast loop. Each such beta change gets one line in the running note, so the go-live write-up doesn't depend on memory. Checked by: by eye.

#### Scenario: A one-line request
- **WHEN** the owner asks for a small change, such as a colour or a word
- **THEN** it reaches beta without a spec, and gets one line in the running note

## ADDED Requirements

### Requirement: New behaviour is thought through before it is built
A new feature, a new or changed rule, and anything that could spoil SHALL be challenged first: the owner gets an honest view, the edge cases with suggested answers, and at most three questions. It is built only after he has approved the rules in the spec. Checked by: harness check (edge cases and approval), go-live review (new behaviour passed off as a tweak).

#### Scenario: A new feature in one line
- **WHEN** the owner asks for a new feature in one line
- **THEN** he first gets pushback, edge cases and at most three questions, and nothing is built until he has approved the rules

#### Scenario: Just build it
- **WHEN** the owner says "just build it"
- **THEN** the safest answers are chosen for him, he is told what was assumed, and the rules are still written down

#### Scenario: He changes his mind on beta
- **WHEN** the owner tries it on beta and wants it different
- **THEN** the spec changes together with the page

#### Scenario: A rule without thinking behind it
- **WHEN** a rule is added to the open spec change without edge cases or the owner's approval
- **THEN** the harness check fails and it can't go live
