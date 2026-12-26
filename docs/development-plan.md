# Relay CRM — Frontend development plan

**Step 14: Development planning.** The MVP requirements and ADR-01–ADR-20 are approved. This plan is ready for review; no implementation milestone has started or been verified.

**Baselines:** [AGENTS.md](../AGENTS.md) · [MVP requirements and acceptance criteria](./requirements.md) · [Approved architecture](./architecture.md) · [ADR register](./decisions.md) · [MVP decision register](./requirements-analysis.md#9-original-findings-and-approved-mvp-decisions)

## Scope and workflow

Build a single Angular 22.x CSR frontend on native Windows with Node.js/npm and a project-local CLI. Use the approved Angular Material/SCSS theme, CDK, Signals, typed Reactive Forms and local fictional data. Preserve the original prototype UI and workflows unless an approved MVP decision supersedes them. No Docker, backend, external AI, or deferred functionality.

Each milestone can be tested once its listed dependencies are available. Use fictional fixtures and a controlled local date where needed; fixtures do not replace the final cross-module scenarios. Where an acceptance criterion spans multiple milestones, verify the milestone's portion first and rerun the full scenario in M11.

Before implementation of a milestone, inspect affected files and requirements, identify components and dependencies, and present the scoped plan for approval as directed by [AGENTS.md](../AGENTS.md). Obtain approval before dependency installation or Git commits or pushes. This document does not authorize those actions.

### Dependency order

| Milestone | Depends on | Completion status |
|---|---|---|
| M01 — Angular workspace | Approved requirements and architecture; setup authorization | Not started |
| M02 — UI foundation and shell | M01 | Not started |
| M03 — Domain, store and mock persistence | M01 | Not started |
| M04 — Contacts and Sales teams foundations | M02, M03 | Not started |
| M05 — Leads and Pipeline | M04 | Not started |
| M06 — Activities and due counts | M05 | Not started |
| M07 — Inbox and communications | M04, M05 | Not started |
| M08 — Overview and Reports | M05, M06 | Not started |
| M09 — Settings and local data controls | M03, M05 | Not started |
| M10 — Simulated Assistant and handoffs | M02, M05, M06, M07, M08 | Not started |
| M11 — MVP verification and handoff | M01–M10 | Not started |

M02 and M03 have no functional dependency on each other. After M05, Activities, Inbox and Settings can be verified independently. Contacts and Sales teams rely on related opportunity data for some views; M04 uses seeded data and M05 completes live navigation. The Inbox can verify handoff resolution with fixtures before M10 supplies the actual creation path.

## M01 — Angular workspace

- **Objective and requirements:** Establish the approved build and test baseline (SCP-01, NFR-01, NFR-02, NFR-10; ADR-01–ADR-05, ADR-17–ADR-18).
- **Dependencies and scope:** Approved baselines and authorization for setup and dependency installation. Configure one root Angular 22.x workspace: standalone, strict TypeScript, Router, SCSS and CSR only. Use compatible local Node/npm and Angular CLI tooling; keep the npm lockfile. No CRM implementation.
- **Deliverables and acceptance:** Runnable development entry point, production build and Vitest/TestBed smoke test. An install from the lockfile reproduces the approved dependency set; no Docker, SSR or backend artifacts (foundation portion of AC-20).
- **Verification:** Record the actual Node/npm and project-local CLI versions. Inspect compiler, builder and routing config, lockfile and Git ignore. Run the authorized install, local serve smoke, build and non-watch unit tests.
- **Status:** Not started; no verification run.

## M02 — UI foundation and shell

- **Objective and requirements:** Deliver prototype-aligned navigation and reusable UI (FR-NAV-01, FR-NAV-02, FR-NAV-05; NFR-03–NFR-05; ADR-04, ADR-05, ADR-14, ADR-16).
- **Dependencies and scope:** M01. Build the persistent sidebar/header/outlet, assistant placement and all nine routes, with eager Pipeline and lazy secondary routes. Add Relay tokens, Material theme, supported overrides and shared dialog, feedback and confirmation patterns. Use route placeholders until features are implemented; no temporary business workflows.
- **Deliverables and acceptance:** Root lands on Pipeline; route navigation marks the correct page, reload preserves the module, and the shell matches the approved responsive behavior. Dialog basics support keyboard focus and dismissal; record interactions and live badges are verified with their features (shell portions of AC-02, AC-19).
- **Verification:** Run Router and component tests. Compare with the [HTML prototype](./references/relay-crm.html) at desktop, tablet and phone widths and around the specified breakpoints. Check keyboard navigation, focus restoration and mobile drawer behavior.
- **Status:** Not started; no verification run.

## M03 — Domain, store and mock persistence

- **Objective and requirements:** Establish shared typed records, testable rules and recoverable browser storage (BR-01, BR-09, BR-10, BR-14–BR-18; VAL-01–VAL-08; NFR-06–NFR-10; ADR-06–ADR-13, ADR-20).
- **Dependencies and scope:** M01. Create the typed domain, one Signals store, focused operations as needed, controlled local-date provider, fictional seed factory, local repository and storage adapter. Set consistent date, cents, snapshot validation and retention conventions. Share validation and calculations without putting them in components.
- **Deliverables and acceptance:** Loading and saving one versioned snapshot works under `relay-crm-angular-v1`, leaving `relay-crm-v1` untouched. Missing data seeds relative to the local date; invalid data is preserved until confirmed reset; unavailable storage permits session-only operation. Unit coverage establishes fixture totals, half-up per-opportunity rounding, text and money limits and retention (domain/storage portions of AC-01, AC-17, AC-18, AC-22–AC-25).
- **Verification:** Run pure rule and TestBed tests against a fixed date and storage doubles. Check missing, valid, malformed, unavailable and write-failure cases, and verify no invalid snapshot is silently overwritten.
- **Status:** Not started; no verification run.

## M04 — Contacts and Sales teams foundations

- **Objective and requirements:** Supply valid contacts and salespeople for Leads, Pipeline, Activities and handoffs (FR-CON-01, FR-CON-02, FR-TEAM-01, FR-TEAM-02; FR-NAV-03, FR-NAV-05; BR-01, BR-09; VAL-01–VAL-03, VAL-08).
- **Dependencies and scope:** M02, M03. Implement contact list/details/forms and eligible deletion; salesperson cards, search, creation and editing. Show related-record and owner metrics from seeded records. Complete related lead/opportunity actions and the live Pipeline shortcut in M05.
- **Deliverables and acceptance:** Contact and salesperson forms respect required fields, email uniqueness and applicable C24 limits. Linked contacts cannot be deleted. Unlinked deletion requires confirmation. Salesperson cards count open opportunities only (AC-04; applicable portions of AC-03, AC-11, AC-16, AC-21, AC-23).
- **Verification:** Run form, selector and relationship tests with linked and unlinked fixtures. In a browser, create, edit, search and cancel on both screens; check errors, empty results and contact deletion guards.
- **Status:** Not started; no verification run.

## M05 — Leads and Pipeline

- **Objective and requirements:** Deliver lead qualification, single conversion and opportunity management (FR-LEAD-01–FR-LEAD-03; FR-PIPE-01–FR-PIPE-05; FR-CON-02, FR-TEAM-02, FR-SET-01; BR-01–BR-09, BR-14–BR-18; VAL-04, VAL-05, VAL-08; WF-01–WF-03).
- **Dependencies and scope:** M04. Build Leads and the five-lane board and sortable list, with direct creation, conversion, details, stage history and CDK moves. Wire contact links and salesperson shortcuts. Use the stored automatic probability preference in tests before Settings exposes its control. Use linked activity/communication fixtures; wire live dialogs and counts in M06–M07.
- **Deliverables and acceptance:** Archived leads must be restored before qualification. Conversion creates one linked Qualified opportunity at 45% and leaves the lead read-only. Drag, details and edit use the same loss/reopening rules; cancellation leaves the stage unchanged. Linked records block deletion. The team shortcut excludes Won and Lost. Values obey the approved bounds and precision (AC-05–AC-09, AC-24; applicable portions of AC-02, AC-03, AC-11, AC-21, AC-25–AC-26).
- **Verification:** Run conversion, stage, guard and validation tests. Exercise board/list filtering and creation, contact-prefilled forms, salesperson shortcut, conversion and all three reopening paths in a browser.
- **Status:** Not started; no verification run.

## M06 — Activities and due counts

- **Objective and requirements:** Deliver follow-up tasks and independent global and Pipeline workload counts (FR-ACT-01–FR-ACT-03, FR-NAV-04, FR-PIPE-01, FR-PIPE-02, FR-PIPE-05; BR-07, BR-09, BR-10, BR-14, BR-17; VAL-06; WF-04).
- **Dependencies and scope:** M05. Schedule, edit, complete, reopen and delete general and opportunity-linked activities. Add date classification, alert navigation and linked-activity actions and displays in Pipeline. Exclude general activities from the Pipeline KPI, not the global badge.
- **Deliverables and acceptance:** Closing an opportunity warns about pending work without closing the tasks. Date changes and focus return update date categories. The filtered Pipeline example yields 2, 0 and 3 while the global notification stays at 4 (AC-10, AC-26; activity portions of AC-08 and AC-21).
- **Verification:** Run controlled-date tests with overdue, due-today, future and completed records. In a browser, open the global notification, complete and reopen a linked activity, vary Pipeline filters and compare list, badge and card behavior.
- **Status:** Not started; no verification run.

## M07 — Inbox and communications

- **Objective and requirements:** Deliver local communication history and the receiving side of the simulated handoff (FR-IN-01, FR-IN-02, FR-NAV-04, FR-PIPE-05; BR-05, BR-09, BR-11–BR-13; VAL-07, VAL-08; WF-05, WF-07).
- **Dependencies and scope:** M04, M05. Build Inbox list, status badges, search and filters, details, local logging and confirmed deletion. Wire Pipeline notes and linked communication details. Implement read and resolve operations; test handoffs from fixtures until M10.
- **Deliverables and acceptance:** Note history keeps the original contact after an opportunity is reassigned. Manual inquiry starts Logged; Unread becomes Read on opening. Handoffs resolve Open → Resolved without external contact. Communications block linked-record deletion (AC-13, communication portion of AC-21, Inbox portion of AC-15).
- **Verification:** Run communication, handoff and badge tests with seeded items. In a browser, log a note via Pipeline, change the opportunity contact, inspect historical links, mark an inquiry read and resolve an Open handoff.
- **Status:** Not started; no verification run.

## M08 — Overview and Reports

- **Objective and requirements:** Show consistent CRM metrics and export the selected opportunity data (FR-OV-01, FR-OV-02, FR-REP-01–FR-REP-03; BR-14–BR-18; WF-08).
- **Dependencies and scope:** M05, M06. Build dashboard metrics, linked top-opportunity and due-activity lists, filtered reports, monthly and salesperson aggregates, CSS charts and CSV export. Reuse the same weighted rows as Pipeline, not separate calculations.
- **Deliverables and acceptance:** Seed metrics match AC-01; Overview lists respect limits and ordering. Reports honor owner filters, include Unassigned, show a dash for undefined win rate and omit closed records from forecast weighting. Per-row rounding example reconciles to $0.02 across applicable views/monthly totals and CSV (AC-01, AC-12, AC-25; reporting portions of AC-03, AC-21).
- **Verification:** Run fixed-date calculation and CSV tests. In a browser, switch owner filters, follow related-record links and inspect an exported CSV against the UI for both seeded and rounding-boundary datasets.
- **Status:** Not started; no verification run.

## M09 — Settings and local data controls

- **Objective and requirements:** Expose probability preference, persistence status and safe data controls (FR-SET-01, FR-SET-02; BR-06, BR-08; NFR-06–NFR-08; WF-09).
- **Dependencies and scope:** M03, M05. Build Settings, probability control, audit view, JSON export and confirmed reset. Connect recovery status and session-only feedback. No restore, import or legacy migration.
- **Deliverables and acceptance:** The preference survives refresh and governs open-stage transitions without overriding the reopening rule. Backup contains the complete current snapshot; cancel preserves data; confirmed reset restores the fictional baseline. Settings displays the latest ten audit entries. Invalid raw data remains untouched unless reset is confirmed (AC-18; Settings portions of AC-07, AC-17, AC-22).
- **Verification:** Run settings, export, retention and recovery tests. In a browser, toggle the preference and check Pipeline behavior, inspect JSON, reload, cancel and confirm reset, and check unavailable versus invalid storage.
- **Status:** Not started; no verification run.

## M10 — Simulated Assistant and handoffs

- **Objective and requirements:** Connect deterministic local assistance to existing CRM actions (FR-AI-01–FR-AI-05, FR-IN-02; BR-03, BR-12, BR-13, BR-15; VAL-07, VAL-08; NFR-08, NFR-09; WF-06, WF-07).
- **Dependencies and scope:** M02, M05, M06, M07, M08. Implement AI Assist, Guided and Human modes, local intents and templates, opportunity disambiguation, reviewable drafts and handoff creation. Reuse existing forms, metrics and validation. No network-backed AI or messages.
- **Deliverables and acceptance:** Generic follow-up omits closed opportunities, ambiguous matches require a choice, and cancellations never write CRM records. Confirmed handoffs open in Inbox with salesperson ID and historical name; no external contact. Chat mode/history persist according to the approved cap (AC-14, AC-15; assistant portions of AC-17, AC-19 and AC-22).
- **Verification:** Run intent, selection, draft and retention tests. In a browser, exercise keyboard submission, cancel and confirm across modes, resolve a handoff after renaming its salesperson, and check that the workflows make no external service calls.
- **Status:** Not started; no verification run.

## M11 — MVP verification and handoff

- **Objective and requirements:** Verify the assembled frontend against all approved behavior (AC-01–AC-26; WF-01–WF-09; SCP-01–SCP-05; NFR-01–NFR-10).
- **Dependencies and scope:** M01–M10. Run cross-module regression and prototype parity checks; fix only in-scope gaps through the project workflow. Record findings without adding deferred features or changing ADRs.
- **Deliverables and acceptance:** Release candidate and verification record with outcomes for all 26 scenarios. Required workflows pass; any unresolved failures are reported, not marked complete. No backend or external AI dependency. Original references remain unchanged.
- **Verification:** In the approved Windows environment, reproduce installation from the npm lockfile, run the production build, Vitest/TestBed suite and Playwright workflows. Compare the UI to the [HTML prototype](./references/relay-crm.html) and the [functional reference](./references/relay-crm-documentation.pdf). Exercise conversion, closing and reopening, activity counts, export consistency, persistence recovery, reset and handoff end to end. Check responsive breakpoints and keyboard behavior manually where browser automation does not establish parity.
- **Status:** Not started; no verification run.

## Completion record

For each milestone, record the changed files, acceptance IDs covered, commands and actual results, manual checks, and any failures, assumptions or follow-up. Mark it **Complete** only when its listed exit criteria have been verified. Keep partial cross-milestone scenarios open for M11. Do not count planned checks or a successful build alone as evidence of functional acceptance.
