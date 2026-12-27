# Purchase & Consumption Data Architecture Restructure

**Document type:** Architecture plan, phase checklist and completion
tracker\
**Status:** Proposed direction approved; implementation not started\
**Repository destination:**
`docs/purchase-consumption-restructure/purchase-consumption-restructure-plan.md.`

## 1. Purpose

This document is the working source of truth for restructuring Petpooja
Purchase and Consumption data in Gulmohar Insights.

The goal is to retain the source information, make invoice and item data
reliably queryable, preserve existing application behaviour, and provide
a stable foundation for future purchase, consumption, inventory,
supplier and reporting features.

This is a **controlled data-layer redesign**, not a complete application
rewrite.

We will retain the existing invoice tables and identifiers wherever
practical, extend them additively, add child tables for invoice line
items, retain redacted raw API responses, and update dependent
application code in controlled phases.

Use the checkboxes to track progress. Mark a task complete only after
its implementation and evidence have been reviewed.

## 2. Agreed architectural direction

1.  **Three-layer data retention**
    -   Raw source layer: complete original invoice response in JSONB,
        after explicit redaction of sensitive fields.
    -   Structured invoice layer: frequently queried invoice-level
        fields in typed columns.
    -   Structured item layer: each `item_details[]` entry in a separate
        child table, with its original item JSON.
2.  **Preserve existing invoice tables and IDs**
    -   Extend the existing Purchase and Consumption invoice models.
    -   Preserve existing primary keys, outlet relationships, unique
        constraints and fields used by the application unless an
        approved design says otherwise.
    -   Do not drop and recreate existing invoice tables.
3.  **Separate item tables**
    -   Add a Purchase item table linked to Purchase invoices.
    -   Add a Consumption item table linked to Consumption invoices.
    -   Retain source item order with a line index, subject to
        verification of source behaviour.
4.  **Backward-compatible rollout**
    -   Use additive migrations.
    -   Keep existing analytics contracts working during the transition.
    -   Do not change business definitions or calculations as part of
        this structural project unless separately approved.
5.  **Idempotent and atomic ingestion**
    -   Re-fetching the same source invoice must update the same invoice
        record.
    -   Invoice header, raw payload and child-item replacement must be
        atomic.
    -   Failed item persistence must not leave a partially updated
        invoice.
6.  **Historical recovery**
    -   Re-fetch historical Purchase and Consumption invoices to
        populate raw and item data.
    -   Verify API date semantics, pagination, historical availability,
        rate limits and response behaviour before a large backfill.
    -   Reconcile source and database counts and financial totals.
7.  **Structured data is the application interface**
    -   Use structured columns for fields frequently filtered, joined,
        grouped, aggregated or reported.
    -   Retain other source fields in raw JSON until there is a concrete
        requirement to promote them.
    -   Do not build routine analytics by repeatedly querying deeply
        nested JSONB.
8.  **Approval gates**
    -   This plan does not itself authorise migrations, backfills,
        production deployment, destructive changes, commits or pushes.
    -   Take and verify backups before authorised database changes and
        production rollout.

## 3. Current state --- findings from completed read-only audits

These findings are based on the separate Purchase and Consumption audits
already performed. Phase 1 must verify them against the current working
tree and actual source files.

### 3.1 Purchase ingestion

The audit reported:

-   API client: `src/lib/petpooja/inventory-client.ts`
-   Fetch function: `fetchAllPurchaseInvoices`
-   Endpoint: `POST /V1/thirdparty/get_purchase/`
-   Pagination: up to 50 records per call; next `refId` uses the last
    record's `purchase_id`.
-   The client applies a lower date boundary of `01-11-2026`.
-   The current filter accepts `type === "Normal"` and
    `receiver_type === "Supplier"`.
-   Sync function: `syncPurchaseInvoices` in
    `src/lib/petpooja/inventory-sync.ts`.
-   Date ranges are split into monthly batches.
-   Invoice upsert identity is outlet plus Petpooja purchase ID.

Existing structured Purchase fields reported by the audit:

  Source field                                  Existing field
  --------------------------------------------- ------------------
  `purchase_id`                                 `purchaseId`
  `mrn_no`                                      `mrnNo`
  `invoice_number`                              `invoiceNumber`
  `invoice_date`                                `invoiceDate`
  `receiver_id`                                 `supplierId`
  `restaurant_details.receiver.receiver_name`   `supplierName`
  `action_status`                               `status`
  `payment`                                     `paymentStatus`
  `sub_total`                                   `subtotal`
  `total_tax`                                   `tax`
  `total_discount`                              `discount`
  `delivery_charge`                             `deliveryCharge`
  `total`                                       `total`

The audit reported that `type` and `receiver_type` are used for
filtering but not persisted. Other invoice-level fields are discarded,
and all `item_details[]` fields are discarded. No Purchase item child
table was found.

### 3.2 Consumption ingestion

The audit reported:

-   API client: `src/lib/petpooja/inventory-client.ts`
-   Fetch function: `fetchAllConsumptionInvoices`
-   Endpoint: `POST /V1/thirdparty/get_sales/`
-   Request includes `slType: "sale"`.
-   Pagination: up to 50 records per call; next `refId` uses the last
    record's `sale_id`.
-   The client applies a lower date boundary of `2026-11-01`.
-   Sync function: `syncConsumptionInvoices` in
    `src/lib/petpooja/inventory-sync.ts`.
-   Date ranges are split into monthly batches.
-   Invoice upsert identity is outlet plus Petpooja consumption invoice
    ID.

Existing structured Consumption fields reported by the audit:

  Source field                                  Existing field
  --------------------------------------------- ---------------------------
  `sale_id`                                     `consumptionInvoiceId`
  `mrn_no`                                      `mrnNo`
  `invoice_date`                                `invoiceDate`
  `restaurant_details.sender.sender_name`       `sender`
  `restaurant_details.receiver.receiver_name`   `receiver`
  `department_name` or receiver-name fallback   `department`
  `sub_total`                                   `subtotal`
  `total_tax`                                   `tax`
  `total_discount`                              `discount`
  `total`                                       `invoiceTotal`
  `paid_amount`                                 `paidAmount`
  `balance`                                     `balance`
  `item_details.length`                         `lineItemCount` (derived)

The audit reported that fields such as `action_status`, `type`,
`invoice_number`, delivery charge, round-off and timestamps are not
retained as structured fields, and all item-level data is discarded. No
Consumption item child table was found.

### 3.3 Known downstream dependencies

The audits identified these dependencies, which Phase 1 must re-verify
and expand into a complete repository-wide inventory:

-   `src/app/api/dashboard/purchases-consumption/route.ts`
-   `src/lib/analytics/purchases-expenses.ts`
-   `src/lib/analytics/pl.ts`
-   `src/lib/analytics/analytics-kpis.ts`
-   `src/lib/analytics/daily-sales-purchase-consumption.ts`

Reported analytics dependencies include Purchase `total`, `invoiceDate`,
`supplierName`, `status`, and Consumption `invoiceTotal`, `invoiceDate`,
`department`, `mrnNo`, and `lineItemCount`.

Purchase analytics currently exclude cancelled invoices using a status
comparison equivalent to `LOWER(COALESCE(status, '')) <> 'cancelled'`.
Do not change this or any other business rule without explicit approval
and regression evidence.

### 3.4 Existing source-filter fix

The imported-versus-manual Consumption source-filter fix was committed
as `2283695`
(`fix: apply source filter to monthly consumption records`). The audit
identified these files:

-   `src/lib/analytics/purchases-expenses.ts`
-   `src/app/api/dashboard/purchases-consumption/route.ts`
-   `tests/purchases-consumption-integration.test.ts`

This behaviour must remain intact.

### 3.5 Git and uncommitted-work safety

A previous audit reported branch `dev`, HEAD `2283695`, and
`dev...origin/dev [ahead 8]`. It also reported existing **uncommitted
Consumption three-layer retention changes** that must be preserved.

These are historical observations, not a guarantee of the current state.
Before every implementation phase:

-   Inspect current branch, HEAD, `git status` and relevant complete
    diffs.
-   Identify and preserve all pre-existing modified and untracked files.
-   Never reset, checkout, overwrite, stage, commit or discard user
    changes without explicit approval.
-   Record the actual baseline in the phase notes.

## 4. Target architecture

### 4.1 Logical data flow

``` text
Petpooja Purchase API          Petpooja Consumption API
          |                               |
          +---------------+---------------+
                          |
                 API client / fetch
          authentication, dates, pagination
                          |
                 response validation
                          |
                source-specific mapping
                    /           \
             Purchase          Consumption
              invoice            invoice
             raw JSONB          raw JSONB
                 |                  |
          Purchase items     Consumption items
          structured rows   structured rows
          raw item JSON      raw item JSON
                    \           /
                     data access
                          |
              analytics / APIs / UI / reports
```

This represents shared patterns. It does not require merging the two
invoice types into one physical table.

### 4.2 Proposed database entities

-   Existing `PetpoojaPurchaseInvoice` --- extend in place.
-   New `PetpoojaPurchaseItem` --- one row per Purchase invoice line.
-   Existing `PetpoojaConsumptionInvoice` --- extend in place.
-   New `PetpoojaConsumptionItem` --- one row per Consumption invoice
    line.

Final names, mappings and database types must be confirmed against the
actual Prisma schema and API samples in Phase 2.

### 4.3 Invoice header fields

Keep all existing structured fields and their current meanings. Evaluate
additional source fields, where present and useful:

-   Source document type and receiver type.
-   Invoice number and MRN.
-   Invoice date.
-   Supplier, sender and receiver identifiers/names.
-   Department identifiers/names.
-   Action/status and payment status.
-   Subtotal, tax, discount, delivery charge, delivery-charge tax,
    round-off and total.
-   Paid amount and balance, where applicable.
-   Source creation/modification timestamps.
-   Line-item count.
-   Raw payload and sync metadata.

Do not add every API field as a database column. Promote fields used for
filtering, joining, grouping, validation or reporting. Retain other
fields in raw JSON. Purchase and Consumption may have different business
fields; use consistent conventions only where concepts are equivalent.

### 4.4 Item fields

Inspect actual payloads and decide which fields should be structured.
Candidate fields include:

-   Source item/product identifier and item name.
-   Line index.
-   Quantity and unit information.
-   Unit price, weighted price and line amount.
-   Discount values and metadata.
-   Tax rates, tax amounts and tax labels.
-   HSN/SAP identifiers.
-   Category/subcategory.
-   Yield and weight information.
-   Batch, manufacturing and expiry information.
-   Other source-specific fields needed by current or planned features.
-   Complete raw item JSON.

Do not force identical item columns where Purchase and Consumption API
semantics differ.

### 4.5 Numeric precision

Do not assume every numeric value fits `Decimal(12,2)`. Inspect
representative source values and define suitable precision/scale
separately for currency, unit prices, quantities, weights, yield
quantities, tax rates and percentages. Preserve null versus zero and
avoid silent rounding.

### 4.6 Raw payload and redaction

-   Retain the complete invoice response, including useful nested
    objects and arrays.
-   Retain each original item object in its item row.
-   Redact known sensitive fields before persistence, including
    `restaurant_details.SERVER_PRIVAT_ADDRESS`, identified in the audit.
-   Review `uniqueFormId` and other identifiers/metadata for sensitivity
    and business need.
-   Never log API credentials, tokens, cookies or secret values.
-   Make redaction deterministic and test it.
-   Document exactly what is redacted and why.

### 4.7 Relationships and constraints

Verify and define:

-   Existing invoice primary keys and foreign keys remain stable.
-   Invoice uniqueness remains correctly scoped (reported as outlet +
    source invoice ID).
-   Item rows reference the correct invoice.
-   Stable item uniqueness (for example invoice + line index if no
    stable source line ID exists).
-   Appropriate indexes for common queries.
-   Deliberate item deletion behaviour when an invoice is deleted.
-   Handling of duplicate source item IDs within an invoice.

### 4.8 Atomic sync flow

Desired logical operation:

1.  Fetch and validate the source invoice.
2.  Apply deterministic redaction to the raw payload.
3.  Map the header and all line items.
4.  Begin a database transaction.
5.  Upsert the invoice using its existing stable unique identity.
6.  Replace/synchronise child items.
7.  Update raw payload and sync metadata.
8.  Commit.

A failure must roll back the whole invoice-and-items update. Validate
transaction strategy against batch size, database limits and Prisma
behaviour.

## 5. Scope boundaries

### Included

-   Purchase and Consumption API response mapping.
-   Invoice header persistence.
-   Separate Purchase and Consumption item tables.
-   Raw JSON retention and redaction.
-   Idempotent and atomic sync.
-   Related analytics/API/dashboard/report dependency updates.
-   Regression tests.
-   Historical backfill tooling and execution plan.
-   Production migration and controlled rollout.

### Not automatically included

-   Changing Purchase or Consumption business definitions.
-   Changing cancelled, complimentary, payment or status treatment.
-   Changing P&L formulas or KPI calculations.
-   Rewriting unrelated sales/order ingestion.
-   Rebuilding unrelated dashboards or UI.
-   Introducing a full event-sourcing platform or mandatory raw-payload
    version history.
-   Deleting old data or backups.
-   Production deployment or backfill without explicit approval.

------------------------------------------------------------------------

# 6. Phases and task checklists

## Phase 1 --- Repository audit and unified implementation design

**Goal:** Establish the real current state and produce a complete design
before modifying code.

### Tasks

-   [ ] Inspect current Git branch, HEAD, status and relevant diffs.
-   [ ] Identify all pre-existing modified and untracked files,
    especially uncommitted Consumption-retention work.
-   [ ] Read the current Prisma schema and related migrations.
-   [ ] Verify Purchase and Consumption models, field types, indexes,
    constraints and relations.
-   [ ] Trace Purchase API request, response parsing, filtering,
    pagination and date batching.
-   [ ] Trace Consumption API request, response parsing, filtering,
    pagination and date batching.
-   [ ] Inspect representative API payloads and document actual field
    types, nullability and variations.
-   [ ] Verify how raw responses are currently handled, logged or
    persisted.
-   [ ] Search the entire repository for Purchase and Consumption
    model/table references.
-   [ ] Inventory dependent API routes, server actions, analytics,
    scheduled jobs, scripts, UI components, exports and reports.
-   [ ] Identify existing tests and test gaps.
-   [ ] Record current analytics formulas, filters, status handling and
    source classification.
-   [ ] Verify current historical date boundaries and whether they are
    intentional.
-   [ ] Verify API pagination, date-range semantics, historical
    availability and rate-limit evidence.
-   [ ] Compare uncommitted Consumption-retention changes with the
    unified architecture.
-   [ ] Produce field-by-field source-to-database mapping for both APIs.
-   [ ] Produce a complete dependency map and file-by-file
    implementation inventory.
-   [ ] Produce implementation sequence, risks, prerequisites and
    recovery considerations.

### Deliverables

-   [ ] Current-state architecture report.
-   [ ] Purchase and Consumption field-mapping matrices.
-   [ ] Complete codebase dependency inventory.
-   [ ] Unified proposed Prisma schema.
-   [ ] Migration and backfill design.
-   [ ] Test and acceptance plan.
-   [ ] Explicit list of existing changes to preserve.

### Exit criteria

-   [ ] No unresolved high-impact ambiguity about source identity,
    pagination, date behaviour, field meaning or current analytics
    dependencies.
-   [ ] Final design is reviewed and approved before implementation.

**Restrictions:** Read-only. No file modifications, migrations, database
writes, backfill or deployment.

## Phase 2 --- Finalise database schema and migration design

**Goal:** Turn the approved architecture into exact,
implementation-ready database definitions.

### Tasks

-   [ ] Finalise Purchase invoice header additions.
-   [ ] Finalise Consumption invoice header additions.
-   [ ] Finalise Purchase item model and structured fields.
-   [ ] Finalise Consumption item model and structured fields.
-   [ ] Finalise raw invoice JSONB and raw item JSONB fields.
-   [ ] Finalise redaction rules and tests.
-   [ ] Finalise decimal precision/scale for every numeric field.
-   [ ] Define nullability and defaults without inventing historical
    values.
-   [ ] Define line identity and duplicate-line handling.
-   [ ] Define invoice-item foreign keys and deletion behaviour.
-   [ ] Define unique constraints and query indexes.
-   [ ] Define sync metadata fields and meanings.
-   [ ] Verify Prisma and PostgreSQL compatibility.
-   [ ] Design additive-only migrations.
-   [ ] Verify migration ordering and special handling for enum/default
    changes.
-   [ ] Define recovery approach; prefer forward corrective migrations
    over destructive rollback after data is written.
-   [ ] Review expected table growth and query/index impact.
-   [ ] Confirm all existing invoice fields used by current code remain
    compatible.

### Deliverables

-   [ ] Approved final Prisma model design.
-   [ ] Approved source-to-column mapping.
-   [ ] Approved migration specification.
-   [ ] Approved redaction and precision rules.
-   [ ] Database migration verification checklist.

### Exit criteria

-   [ ] Schema and migration design reviewed and approved.
-   [ ] No existing invoice data needs to be dropped or recreated.
-   [ ] Existing analytics contracts remain supported.

**Restrictions:** Design first. Do not run migrations or alter a
database unless separately authorised.

## Phase 3 --- Implement ingestion and persistence

**Goal:** Persist raw invoices, structured headers and structured item
rows reliably.

### Tasks

-   [ ] Re-check Git status and preserve existing work.
-   [ ] Implement/refine Purchase invoice mapping.
-   [ ] Implement/refine Consumption invoice mapping.
-   [ ] Implement deterministic raw-payload redaction.
-   [ ] Implement Purchase item mapping.
-   [ ] Implement Consumption item mapping.
-   [ ] Add Purchase raw invoice persistence.
-   [ ] Add Consumption raw invoice persistence.
-   [ ] Add Purchase item persistence.
-   [ ] Add Consumption item persistence.
-   [ ] Implement atomic invoice upsert and item synchronisation.
-   [ ] Ensure failed item writes roll back the invoice update.
-   [ ] Ensure repeated syncs do not create duplicate invoices or items.
-   [ ] Handle zero-item invoices and missing/null item arrays safely.
-   [ ] Handle malformed/unexpected source fields safely.
-   [ ] Preserve source values and null-versus-zero distinctions.
-   [ ] Add useful diagnostics without logging secrets or sensitive raw
    data.
-   [ ] Preserve current date batching, filters and pagination unless a
    correction is separately approved.
-   [ ] Use consistent shared patterns without forcing inappropriate
    shared business logic.
-   [ ] Review transaction size and batch limits.

### Deliverables

-   [ ] Purchase and Consumption mappers.
-   [ ] Raw payload redaction utility.
-   [ ] Purchase and Consumption item synchronisation.
-   [ ] Atomic persistence implementation.
-   [ ] Focused unit and integration tests.

### Exit criteria

-   [ ] Both pipelines persist all three layers.
-   [ ] Sync is idempotent.
-   [ ] Invoice and item writes are atomic.
-   [ ] Existing uncommitted work is preserved and intentionally
    incorporated.
-   [ ] Required tests and static checks pass.

## Phase 4 --- Update dependent code across the codebase

**Goal:** Make affected features use the improved data model without
changing established business results.

### Tasks

-   [ ] Re-check the Phase 1 dependency inventory.
-   [ ] Update Purchase analytics data access where required.
-   [ ] Update Consumption analytics data access where required.
-   [ ] Update Purchase/Consumption dashboard API routes.
-   [ ] Update P&L and expense calculations only where schema access
    requires it.
-   [ ] Update KPI and trend calculations only where schema access
    requires it.
-   [ ] Update daily sales/purchase/consumption analytics where
    required.
-   [ ] Update supplier and department queries where required.
-   [ ] Add item-level query services for approved reports/features.
-   [ ] Update dashboard components only where response contracts
    require it.
-   [ ] Update exports, scheduled jobs, scripts and reports that read
    affected models.
-   [ ] Update types, validators, DTOs and API response contracts.
-   [ ] Remove obsolete mapping paths only after all consumers have
    migrated.
-   [ ] Keep raw JSON out of routine analytics unless justified.
-   [ ] Preserve manual-versus-imported source filtering.
-   [ ] Preserve cancelled/status handling and existing business
    definitions.
-   [ ] Document unavoidable API response changes.
-   [ ] Search again for old field assumptions and direct table access.

### Deliverables

-   [ ] Updated dependent code.
-   [ ] Updated API/type contracts.
-   [ ] Item-level data access services.
-   [ ] Updated technical documentation.
-   [ ] Completed dependency migration checklist.

### Exit criteria

-   [ ] No affected consumer uses an obsolete or incomplete data path.
-   [ ] Existing dashboard and analytics contracts remain compatible.
-   [ ] No unapproved business-logic changes are introduced.

## Phase 5 --- Testing, regression and data-integrity verification

**Goal:** Prove the new architecture is reliable and existing outputs
remain correct.

### Tasks

-   [ ] Test Purchase API response mapping.
-   [ ] Test Consumption API response mapping.
-   [ ] Test optional, missing, null and zero-valued fields.
-   [ ] Test raw payload retention.
-   [ ] Test sensitive-field redaction.
-   [ ] Test item mapping and raw item retention.
-   [ ] Test invoices with no items.
-   [ ] Test duplicate item identifiers and repeated line values.
-   [ ] Test multi-page pagination.
-   [ ] Test monthly date batching and boundary dates.
-   [ ] Test invoice upsert idempotency.
-   [ ] Test item replacement on re-sync.
-   [ ] Test rollback when item persistence fails.
-   [ ] Test overlapping/concurrent sync behaviour if applicable.
-   [ ] Test foreign-key and unique-constraint behaviour.
-   [ ] Test manual-versus-imported source separation.
-   [ ] Compare Purchase totals before/after for identical source data.
-   [ ] Compare Consumption totals before/after for identical source
    data.
-   [ ] Verify P&L, KPI, trend and dashboard calculations remain
    unchanged.
-   [ ] Verify cancelled/status handling remains unchanged.
-   [ ] Run relevant unit and integration suites.
-   [ ] Run Prisma validation and migration checks.
-   [ ] Run TypeScript checks.
-   [ ] Run production build.
-   [ ] Record unavailable or environment-dependent tests.
-   [ ] Perform independent review of the final diff.

### Deliverables

-   [ ] Test results and command outputs.
-   [ ] Before/after analytics reconciliation.
-   [ ] Data-integrity verification report.
-   [ ] Independent review findings and resolutions.
-   [ ] Release candidate approval.

### Exit criteria

-   [ ] No unresolved critical/high-severity defect.
-   [ ] Existing analytics match for identical source data, except
    explicitly approved differences.
-   [ ] Build, type checks and required tests pass.
-   [ ] Backfill is safe to run.

## Phase 6 --- Historical backfill and reconciliation

**Goal:** Re-fetch historical invoices and populate raw payloads and
item tables without duplicates or corruption.

### Pre-backfill tasks

-   [ ] Confirm exact Purchase and Consumption date ranges.
-   [ ] Confirm Petpooja still exposes required historical invoices.
-   [ ] Confirm API date filtering and timezone/boundary semantics.
-   [ ] Confirm pagination termination and continuation behaviour.
-   [ ] Confirm API rate limits, throttling and practical request
    volume.
-   [ ] Estimate invoice count, item count, request count and runtime.
-   [ ] Decide batch size, delay, retry policy and resume strategy.
-   [ ] Define how incomplete/failed date batches are recorded.
-   [ ] Ensure backfill uses the same validated mapping and persistence
    as normal sync.
-   [ ] Ensure rerunning a date range is safe and idempotent.
-   [ ] Take and verify a database backup before backfill writes.
-   [ ] Define a dry-run/report-only mode if practical.
-   [ ] Obtain explicit approval for the actual backfill.

### Execution tasks

-   [ ] Apply the approved additive migration in the authorised
    environment.
-   [ ] Run a small representative Purchase batch.
-   [ ] Validate its headers, raw JSON and item rows.
-   [ ] Run a small representative Consumption batch.
-   [ ] Validate its headers, raw JSON and item rows.
-   [ ] Review performance, API errors and database load.
-   [ ] Process remaining approved Purchase date batches.
-   [ ] Process remaining approved Consumption date batches.
-   [ ] Record successful, failed, skipped and retried batches.
-   [ ] Resume failures without duplicating processed invoices.
-   [ ] Record inaccessible or malformed source invoices for review; do
    not silently skip them.

### Reconciliation tasks

-   [ ] Compare source and database invoice counts by date/outlet.
-   [ ] Compare item counts by invoice and date/outlet.
-   [ ] Identify invoices with missing/empty item arrays.
-   [ ] Identify duplicate invoice identities and duplicate item rows.
-   [ ] Compare invoice totals and relevant financial aggregates.
-   [ ] Investigate discrepancies rather than forcing totals to match.
-   [ ] Verify raw payload completeness and redaction.
-   [ ] Verify analytics outputs after backfill.
-   [ ] Produce a report of unavailable historical records and
    unresolved gaps.

### Deliverables

-   [ ] Backfill execution log.
-   [ ] Purchase reconciliation report.
-   [ ] Consumption reconciliation report.
-   [ ] Failed/unavailable record report.
-   [ ] Historical data sign-off.

### Exit criteria

-   [ ] Backfill completed for approved ranges, or remaining gaps
    documented and accepted.
-   [ ] Invoice and item counts reconcile with source evidence.
-   [ ] Financial discrepancies are explained and approved.
-   [ ] Existing analytics remain correct.

**Restrictions:** Backfill writes require separate explicit approval. Do
not run them merely because code or migration is ready.

## Phase 7 --- Production rollout, monitoring and closure

**Goal:** Deploy validated changes safely and confirm production sync
health.

### Deployment preparation

-   [ ] Confirm Phases 1--6 exit criteria are met.
-   [ ] Inspect production Git revision and working-tree state.
-   [ ] Identify and preserve VPS-local configuration and Compose
    changes.
-   [ ] Review production environment and secret handling without
    exposing secret values.
-   [ ] Verify production database backup and restore-readiness
    evidence.
-   [ ] Confirm migration order and production compatibility.
-   [ ] Confirm deployment image/build includes required runtime code
    and migration tooling.
-   [ ] Prepare deployment and recovery runbook.
-   [ ] Define maintenance/low-traffic window if required.
-   [ ] Obtain explicit production deployment approval.

### Rollout tasks

-   [ ] Take a fresh production database backup.
-   [ ] Verify the backup archive and record location/checksum.
-   [ ] Deploy the approved application revision without overwriting
    VPS-local configuration.
-   [ ] Apply the approved additive migration.
-   [ ] Verify application startup and database connectivity.
-   [ ] Run a controlled Purchase sync.
-   [ ] Run a controlled Consumption sync.
-   [ ] Verify invoice and item counts for the controlled sync.
-   [ ] Verify Purchase/Consumption dashboards and reports.
-   [ ] Verify the scheduled Petpooja sync service/timer.
-   [ ] Monitor logs, sync failures, database health and disk usage.
-   [ ] Confirm credentials and sensitive raw data do not appear in
    logs.

### Closure tasks

-   [ ] Record deployed Git revision and migration identifier.
-   [ ] Record backup location and verification result.
-   [ ] Record production smoke-test results.
-   [ ] Record known limitations and follow-up work.
-   [ ] Update this document with completion dates and evidence.
-   [ ] Obtain final production sign-off.

### Exit criteria

-   [ ] Production application is healthy.
-   [ ] Purchase and Consumption syncs complete successfully.
-   [ ] Item and raw payload retention is verified.
-   [ ] Existing dashboards and analytics work as expected.
-   [ ] Monitoring and recovery instructions are documented.

## 7. Cross-phase acceptance criteria

The restructure is complete only when:

-   [ ] Every successfully ingested Purchase invoice has its structured
    header and retained raw invoice payload.
-   [ ] Every successfully ingested Consumption invoice has its
    structured header and retained raw invoice payload.
-   [ ] Purchase line items are stored in the Purchase item table.
-   [ ] Consumption line items are stored in the Consumption item table.
-   [ ] Sensitive fields are consistently redacted.
-   [ ] Existing invoice identities and relationships are preserved.
-   [ ] Repeated syncs do not create duplicate invoices or items.
-   [ ] Invoice and item updates are atomic.
-   [ ] Historical data is backfilled for approved ranges, or
    unavailable records are documented.
-   [ ] Existing analytics remain correct.
-   [ ] Manual and imported records remain correctly separated.
-   [ ] Affected code paths are documented and tested.
-   [ ] Production deployment and post-deployment verification are
    complete.

## 8. Risks and controls

  -----------------------------------------------------------------------
  Risk                                Control
  ----------------------------------- -----------------------------------
  Analytics break after schema        Preserve current contracts and add
  changes                             regression comparisons

  Historical API data is unavailable  Verify retention before backfill;
                                      document gaps

  Pagination misses or duplicates     Test continuation logic and
  invoices                            reconcile source identity

  Re-sync duplicates item rows        Stable invoice identity, item
                                      identity strategy and transactional
                                      replacement

  Header updates but item writes fail One transaction for header, raw
                                      payload and child rows

  Sensitive values are retained or    Explicit redaction tests and
  logged                              secret-safe logging

  Decimal rounding changes totals     Inspect source precision and select
                                      suitable database precision

  Backfill overloads API/database     Pilot, controlled batches,
                                      throttling, retries and monitoring

  Uncommitted work is lost            Capture Git baseline and preserve
                                      all existing diffs/untracked files

  Production configuration is         Inspect and preserve VPS-local
  overwritten                         Compose/configuration changes

  Migration is difficult to reverse   Additive migration, verified backup
                                      and forward-recovery plan
  -----------------------------------------------------------------------

## 9. Working rules for Codex and implementation

1.  Act as a Senior Software Architect and Full-Stack Engineer. Audit
    before proposing code changes.
2.  At the start of each implementation task, inspect branch, HEAD, Git
    status and relevant diffs.
3.  Preserve all pre-existing modified and untracked files. Never assume
    the working tree is clean.
4.  Work on one clearly bounded task at a time.
5.  Before editing, explain intended files and changes.
6.  Do not make unrelated refactors.
7.  Do not change business calculations without explicit approval.
8.  Do not run migrations, backfills, database writes, deployments,
    commits or pushes unless explicitly authorised.
9.  After each task, report files changed, tests run, results, remaining
    risks and the exact next task.
10. Mark a checkbox complete only when implementation and evidence have
    been reviewed.
11. If repository behaviour conflicts with this plan, stop and report
    the discrepancy. Do not silently make assumptions.
12. Update this document when an approved architectural decision
    changes.

## 10. Decision and progress log

  -----------------------------------------------------------------------
  Date              Phase/task        Decision or       Approved by
                                      evidence          
  ----------------- ----------------- ----------------- -----------------
  Pending           Overall direction Controlled        Pending Phase 1/2
                                      redesign;         design approval
                                      preserve invoice  
                                      tables/IDs; add   
                                      item tables;      
                                      retain redacted   
                                      raw JSON; update  
                                      dependent code;   
                                      historical        
                                      refetch           

  -----------------------------------------------------------------------

### Phase completion tracker

  Phase                                     Status        Completion date   Evidence / review reference
  ----------------------------------------- ------------- ----------------- -----------------------------
  1\. Repository audit and unified design   Not started   ---               ---
  2\. Schema and migration design           Not started   ---               ---
  3\. Ingestion and persistence             Not started   ---               ---
  4\. Dependent code updates                Not started   ---               ---
  5\. Testing and regression                Not started   ---               ---
  6\. Historical backfill                   Not started   ---               ---
  7\. Production rollout                    Not started   ---               ---

**Status definitions:** `Not started`, `In progress`, `Blocked`,
`Ready for review`, `Complete`, `Deferred`. Record the reason for any
deferred work.

## 11. Immediate next action

Start with **Phase 1 only**. Ask Codex to perform the complete read-only
repository audit and produce the unified design and dependency
inventory. Do not ask it to implement the schema or modify files yet.

After reviewing and approving Phase 1, proceed to Phase 2. Each later
phase should begin only after its prerequisites and approval gates are
satisfied.


---

## Execution Status Update (Local)

- **Phase 5 (Testing & Regression):** Complete — 4 migrations applied locally, `prisma validate` & `prisma generate` passed, `41/41` tests passed, `tsc --noEmit` & `npm run build` passed.
- **Phase 6 (Historical Backfill & Reconciliation):** Complete — Local backfill (`2026-11-01`–`2026-12-24`) succeeded (`762` purchases / `4,834` items; `1,319` consumption / `12,103` items; `0` null `raw_payload`; `0` `SERVER_PRIVAT_ADDRESS`; `0` `line_item_count` mismatches; `0` invoice-total mismatches).
- **Operational Runbook:** Documented in [docs/operations/petpooja-worker-operations.md](../operations/petpooja-worker-operations.md#historical-inventory-backfill-procedure-local-three-layer).
- **Note on Financial Reconciliation:** `petpooja_purchase_invoices.total`, `petpooja_consumption_invoices.invoice_total`, and `petpooja_purchase_items.amount` have `0` mismatches against `raw_payload` / `raw_item`; `petpooja_consumption_items.amount` (`DECIMAL(12,2)`) has `2,756` rounding differences vs 3-decimal `raw_item->>'amount'`.
- **Precision Alignment:** Created `20261227030000_align_consumption_item_precision` to align `petpooja_consumption_items` (`DECIMAL(12,3)` for `amount`/`discount`/`tax1_amount`–`tax4_amount`, `DECIMAL(14,6)` for `price`/`weighted_price`) and restore exact values from `raw_item` (pending `prisma migrate deploy`).
- **Phase 6 Final Status:** Historical backfill (`2026-11-01`–`2026-12-24`), reconciliation (`762` Purchase invoices / `4,834` items; `1,319` Consumption invoices / `12,103` items; `0` `SERVER_PRIVAT_ADDRESS` values), and `20261227030000_align_consumption_item_precision` (`0` mismatches across all 8 fields) are **complete** locally. Final verification: `42/42` tests, `npx tsc --noEmit`, and `npm run build` (54/54 static pages) passed. (Phase 7 remains pending.)
