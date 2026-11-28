# Design

## Context

The page already exists and works. This change writes down what it does today; it adds no behaviour.

## Goals / Non-Goals

**Goals:**
- One place for every rule the owner has set, readable by any agent or person.
- Each requirement says how it is checked, so gaps in testing are visible.
- A fast loop for lab and beta, and a gate for production.

**Non-Goals:**
- Changing how the page looks or behaves.
- Writing a test for every requirement now. Tests are added when a rule goes live or regresses.

## Decisions

- **Specs catch up at go-live, not before beta** (owner's call, 28 Nov 2026). One-liner requests stay fast; the spec is written once the owner has seen the change on beta.
- **A running note on beta** (`next-release` change) keeps one line per beta change so the go-live write-up doesn't depend on memory.
- **The delay rule is the first area with its own test** (`tests/delay.js`), since it matters most and had none.
- **Red GitHub checks block going live; game-day hotfixes are allowed** with the checks passing and the spec catching up later.
- **The owner does not review code** (owner's call, 29 Nov 2026: "automated" level for this hobby project). Quality comes from the checks, a syntax check on every script, and an independent reviewer agent at each go-live.
- **Rules move out of CLAUDE.md** into the specs, to avoid two copies drifting apart. CLAUDE.md keeps how to work, the code map and style values.

## Risks / Trade-offs

- Specs written from the old guide may miss rules that only lived in conversations → the owner reviews them, and new rules are added at each go-live.
- "Checked by: by eye" covers many requirements → acceptable for now; it shows where tests would help next.
