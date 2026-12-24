# Gulmohar Insights — Pending Implementations

> **Purpose:** Tracks postponed or future implementation tasks that are approved for backlog tracking but not yet started.

---

## Dedicated QA / Demo Environment

**Status:** Pending — Not Started
**Priority:** Future infrastructure improvement

### Objective

Establish an isolated QA/Demo environment for safely testing Gulmohar Insights features without modifying production customer data.

### Expected Scope

- Separate QA database from production.
- Dedicated QA organisation and demo outlet (example: `DEMO-001`).
- Reusable synthetic test data and seed utilities.
- Support testing Petpooja unmapped items and Day Special classification.
- Support testing product mappings, menu master, dish costs, and analytics.
- Allow safe creation, modification, and cleanup of test records.
- Prevent real Petpooja production sync jobs from writing to the demo outlet.
- Document how to start, access, and reset the QA environment.

### Architecture Direction

Prefer reusing the existing application and infrastructure with a separate database and isolated test organisation/outlet, provided an audit confirms this is safe. Do not assume a new server or separate application is required.

### Safety Requirements

- No production customer data modifications.
- No accidental production Petpooja sync.
- No shared production database.
- Repeatable and safe test-data seeding.
- Clearly distinguish QA and production configuration.

### Acceptance Criteria

- QA environment can be started independently.
- Test data can be seeded repeatedly without duplicates.
- Mapping and analytics workflows can be tested end-to-end.
- Test data can be reset without affecting production.
- Production credentials and database are not used by QA.
