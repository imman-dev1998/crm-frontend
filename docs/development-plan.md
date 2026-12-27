# Relay CRM — Frontend development plan

**Step 14: Development planning.** The MVP requirements and ADR-01–ADR-20 are approved. Milestone status and verification evidence are tracked below.

**Baselines:** [AGENTS.md](../AGENTS.md) · [MVP requirements and acceptance criteria](./requirements.md) · [Approved architecture](./architecture.md) · [ADR register](./decisions.md) · [MVP decision register](./requirements-analysis.md#9-original-findings-and-approved-mvp-decisions)

## Scope and workflow

Build a single Angular 22.x CSR frontend on native Windows with Node.js/npm and a project-local CLI. Use the approved Angular Material/SCSS theme, CDK, Signals, typed Reactive Forms and local fictional data. Preserve the original prototype UI and workflows unless an approved MVP decision supersedes them. No Docker, backend, external AI, or deferred functionality.

Each milestone can be tested once its listed dependencies are available. Use fictional fixtures and a controlled local date where needed; fixtures do not replace the final cross-module scenarios. Where an acceptance criterion spans multiple milestones, verify the milestone's portion first and rerun the full scenario in M11.

Before implementation of a milestone, inspect affected files and requirements, identify components and dependencies, and present the scoped plan for approval as directed by [AGENTS.md](../AGENTS.md). Obtain approval before dependency installation or Git commits or pushes. This document does not authorize those actions.

### Dependency order

| Milestone | Depends on | Completion status |
|---|---|---|
| M01 — Angular workspace | Approved requirements and architecture; setup authorization | Complete |
| M02 — UI foundation and shell | M01 | Complete |
| M03 — Domain, store and mock persistence | M01 | Complete |
| M04 — Contacts and Sales teams foundations | M02, M03 | Complete |
| M05 — Leads and Pipeline | M04 | Complete |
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
- **Status:** Complete; see the QA-02 completion record.

## M02 — UI foundation and shell

- **Objective and requirements:** Deliver prototype-aligned navigation and reusable UI (FR-NAV-01, FR-NAV-02, FR-NAV-05; NFR-03–NFR-05; ADR-04, ADR-05, ADR-14, ADR-16).
- **Dependencies and scope:** M01. Build the persistent sidebar/header/outlet, assistant placement and all nine routes, with eager Pipeline and lazy secondary routes. Add Relay tokens, Material theme, supported overrides and shared dialog, feedback and confirmation patterns. Use route placeholders until features are implemented; no temporary business workflows.
- **Deliverables and acceptance:** Root lands on Pipeline; route navigation marks the correct page, reload preserves the module, and the shell matches the approved responsive behavior. Dialog basics support keyboard focus and dismissal; record interactions and live badges are verified with their features (shell portions of AC-02, AC-19).
- **Verification:** Run Router and component tests. Compare with the [HTML prototype](./references/relay-crm.html) at desktop, tablet and phone widths and around the specified breakpoints. Check keyboard navigation, focus restoration and mobile drawer behavior.
- **Status:** Complete; see the QA-02 completion record.

## M03 — Domain, store and mock persistence

- **Objective and requirements:** Establish shared typed records, testable rules and recoverable browser storage (BR-01, BR-09, BR-10, BR-14–BR-18; VAL-01–VAL-08; NFR-06–NFR-10; ADR-06–ADR-13, ADR-20).
- **Dependencies and scope:** M01. Create the typed domain, one Signals store, focused operations, controlled local-date provider, fictional seed factory, local repository and storage adapter. Add a PHP default and USD application-configuration alternative, one snapshot currency, shared decimal parsing and formatting, and exact integer calculations outside components. Retain existing date and retention conventions.
- **Deliverables and acceptance:** Use `relay-crm-angular-v1`, leaving the prototype `relay-crm-v1` untouched. Support only the current versioned snapshot with explicit `PHP` or `USD`; no legacy migration. Seed missing data relative to the local date in the configured currency. A fictional current-format USD snapshot loads under PHP configuration without writes and retains USD, amounts and history. Unknown or invalid snapshots stay untouched until confirmed reset; unavailable storage permits session-only use. Verify the domain/storage portions of AC-01, AC-17, AC-18 and AC-22–AC-25.
- **Verification:** Run pure rule and TestBed tests with a fixed date and storage doubles. Cover PHP default and USD override on first use and confirmed reset, fixture totals, missing and unavailable storage, and write failures. With PHP configured, load an explicit USD fixture, persist a logical edit, reload, and verify USD, preserved amounts and history, and the edit. Verify that the complete backup identifies USD and that load, reload, backup and reset cancellation leave raw storage unchanged without mutation calls. Derive the missing-currency case by removing only currency from the valid current fixture; also test malformed JSON, unsupported currency and unknown schema. Assert invalid-data status, unchanged raw JSON and no storage mutations through ordinary save attempts or reset cancellation; only confirmed reset replaces the Angular data. Assert the prototype key is never accessed or mutated. Check input limits and excess precision, exact totals above the per-record limit, and half-up rounding before summation. Verify the Settings UI portions of export and reset in M09.
- **Status:** Complete for the M03 domain and storage scope (2026-12-27). Production build passed (338.40 kB initial, 87.11 kB estimated transfer); Vitest/TestBed passed 53/53 tests across five files; Playwright passed 4/4 Chromium tests, including first-use storage and reload. The [domain tests](../src/app/domain/crm-rules.spec.ts) and [store tests](../src/app/state/crm-store.spec.ts) cover the M03 portions of AC-01, AC-17, AC-18, and AC-22–AC-25. Settings controls and other feature UI remain deferred to their respective milestones.

## M04 — Contacts and Sales teams foundations

- **Objective and requirements:** Supply valid contacts and salespeople for Leads, Pipeline, Activities and handoffs (FR-CON-01, FR-CON-02, FR-TEAM-01, FR-TEAM-02; FR-NAV-03, FR-NAV-05; BR-01, BR-09; VAL-01–VAL-03, VAL-08).
- **Dependencies and scope:** M02, M03. Implement contact list/details/forms and eligible deletion; salesperson cards, search, creation and editing. Show related-record and owner metrics from seeded records. Complete related lead/opportunity actions and the live Pipeline shortcut in M05.
- **Deliverables and acceptance:** Contact and salesperson forms respect required fields, email uniqueness and applicable C24 limits. Linked contacts cannot be deleted. Unlinked deletion requires confirmation. Salesperson cards count open opportunities only and display open value in the dataset currency (AC-04; applicable portions of AC-03, AC-11, AC-16, AC-21, AC-23).
- **Verification:** Run form, selector and relationship tests with linked and unlinked fixtures. In a browser, create, edit, search and cancel on both screens; check errors, empty results and contact deletion guards.
- **Status:** Complete (human acceptance on 2026-12-28) following code review and independent QA. Independent QA verified the M04 acceptance criteria and CR-01–CR-05 with no remaining blockers. The production build passed (401.67 kB initial, 102.43 kB estimated transfer), Vitest/TestBed passed 72/72 across ten files, and Playwright Chromium passed 16/16, including [record workflows](../e2e/records.spec.ts) and layouts at 1440, 800 and 390 px. Axe found no violations across 12 scanned states, and sampled keyboard and contrast checks passed; this was not a full WCAG conformance audit. Related lead/opportunity navigation and creation and the live salesperson Pipeline shortcut remain deferred to M05.

## M05 — Leads and Pipeline

- **Objective and requirements:** Deliver lead qualification, single conversion and opportunity management (FR-LEAD-01–FR-LEAD-03; FR-PIPE-01–FR-PIPE-05; FR-CON-02, FR-TEAM-02, FR-SET-01; BR-01–BR-09, BR-14–BR-18; VAL-04, VAL-05, VAL-08; WF-01–WF-03).
- **Dependencies and scope:** M04. Build Leads and the five-lane board and sortable list, with direct creation, conversion, details, stage history and CDK moves. Wire contact links and salesperson shortcuts. Use the stored automatic probability preference in tests before Settings exposes its control. Use linked activity/communication fixtures; wire live dialogs and counts in M06–M07.
- **Deliverables and acceptance:** Archived leads must be restored before qualification. Conversion creates one linked Qualified opportunity at 45% and leaves the lead read-only. Drag, details and edit use the same loss/reopening rules; cancellation leaves the stage unchanged. Linked records block deletion. The team shortcut excludes Won and Lost. Lead, conversion and opportunity forms use the shared parser, currency labels, bounds and precision; Pipeline formats values and forecast in the dataset currency (AC-05–AC-09, AC-24; applicable portions of AC-02, AC-03, AC-11, AC-21, AC-25–AC-26).
- **Verification:** Run conversion, stage, guard and validation tests. Exercise board/list filtering and creation, contact-prefilled forms, salesperson shortcut, conversion and all three reopening paths in a browser.
- **Status:** Complete (human acceptance on 2026-12-28). The [M05 Playwright suite](../e2e/sales-pipeline.spec.ts) passed 9/9 in Chromium. Independent keyboard checks at 1440 px and 390 px confirmed that Escape returned visible focus to the converted opportunity and Tab moved to the next Pipeline control. With the record filtered out, Escape focused Search opportunities and Tab moved to Stage filter. Scoped axe scans of Pipeline after dialog dismissal found no violations; this was not a full WCAG audit. No blocker was found in the focus fix. Live activity and communication workflows remain deferred to M06–M07.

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
- **Deliverables and acceptance:** Seed metrics match AC-01; Overview lists respect limits and ordering. Reports honor owner filters, include Unassigned and show a dash for undefined win rate. CSV follows FR-REP-03 with currency-coded headers, exact two-decimal amounts and blank Won/Lost weights. The per-open-row rounding example reconciles to `0.02` in the dataset currency across applicable views, monthly and salesperson totals, and CSV (AC-01, AC-12, AC-25; reporting portions of AC-03, AC-21).
- **Verification:** Run fixed-date calculation and CSV tests for PHP and USD. In a browser, switch owner filters, follow related-record links and check exported rows against the UI for seeded and rounding-boundary datasets, including `0.00` for an open zero weight and blank weights for selected closed rows.
- **Status:** Not started; no verification run.

## M09 — Settings and local data controls

- **Objective and requirements:** Expose probability preference, persistence status and safe data controls (FR-SET-01, FR-SET-02; BR-06, BR-08; NFR-06–NFR-08; WF-09).
- **Dependencies and scope:** M03, M05. Build Settings, probability control, audit view, JSON export and confirmed reset. Connect recovery status and session-only feedback. Use M03 currency semantics for backup and reset; no currency toggle, restore, import or prototype migration.
- **Deliverables and acceptance:** The preference survives refresh and governs open-stage transitions without overriding the reopening rule. Backup contains the complete current snapshot; cancel preserves data; confirmed reset restores the fictional baseline. Settings displays the latest ten audit entries. Invalid raw data remains untouched unless reset is confirmed (AC-18; Settings portions of AC-07, AC-17, AC-22).
- **Verification:** Run settings, export, retention and recovery tests. In a browser, toggle the preference and check Pipeline behavior, inspect JSON, reload, cancel and confirm reset, and check unavailable versus invalid storage.
- **Status:** Not started; no verification run.

## M10 — Simulated Assistant and handoffs

- **Objective and requirements:** Connect deterministic local assistance to existing CRM actions (FR-AI-01–FR-AI-05, FR-IN-02; BR-03, BR-12, BR-13, BR-15; VAL-07, VAL-08; NFR-08, NFR-09; WF-06, WF-07).
- **Dependencies and scope:** M02, M05, M06, M07, M08. Implement AI Assist, Guided and Human modes, local intents and templates, opportunity disambiguation, reviewable drafts and handoff creation. Reuse existing forms, metrics, dataset-currency formatting and validation. No network-backed AI or messages.
- **Deliverables and acceptance:** Generic follow-up omits closed opportunities, ambiguous matches require a choice, and cancellations never write CRM records. Confirmed handoffs open in Inbox with salesperson ID and historical name; no external contact. Chat mode/history persist according to the approved cap (AC-14, AC-15; assistant portions of AC-17, AC-19, AC-22 and AC-25).
- **Verification:** Run intent, selection, draft and retention tests. In a browser, exercise keyboard submission, cancel and confirm across modes, resolve a handoff after renaming its salesperson, and check that the workflows make no external service calls.
- **Status:** Not started; no verification run.

## M11 — MVP verification and handoff

- **Objective and requirements:** Verify the assembled frontend against all approved behavior (AC-01–AC-26; WF-01–WF-09; SCP-01–SCP-05; NFR-01–NFR-10).
- **Dependencies and scope:** M01–M10. Run cross-module regression and prototype parity checks; fix only in-scope gaps through the project workflow. Record findings without adding deferred features or changing ADRs.
- **Deliverables and acceptance:** Release candidate and verification record with outcomes for all 26 scenarios. Required workflows pass; any unresolved failures are reported, not marked complete. No backend or external AI dependency. Original references remain unchanged.
- **Verification:** In the approved Windows environment, reproduce installation from the npm lockfile, run the production build, Vitest/TestBed suite and Playwright workflows. Compare the UI to the [HTML prototype](./references/relay-crm.html) and the [functional reference](./references/relay-crm-documentation.pdf). Exercise conversion, closing and reopening, activity counts, export consistency, persistence recovery, reset and handoff end to end. Verify default PHP and configured USD, including an explicit current-format USD fixture under a PHP default, and reconcile AC-25 across Pipeline, Overview, Reports, assistant summaries and CSV. Check responsive breakpoints and keyboard behavior manually where browser automation does not establish parity.
- **Status:** Not started; no verification run.

## Completion record

For each milestone, record the changed files, acceptance IDs covered, commands and actual results, manual checks, and any failures, assumptions or follow-up. Mark it **Complete** only when its listed exit criteria have been verified. Keep partial cross-milestone scenarios open for M11. Do not count planned checks or a successful build alone as evidence of functional acceptance.

### QA-01 — ADR-18 Chromium baseline (2026-12-27)

- **Scope:** M01 test tooling (foundation portion of AC-20) and M02 shell smoke coverage (portions of AC-02 and AC-19). No milestone status changed; the evidence is ready for QA review.
- **Changed files:** [`package.json`](../package.json), [`package-lock.json`](../package-lock.json), [`.gitignore`](../.gitignore), [`README.md`](../README.md), [`playwright.config.ts`](../playwright.config.ts), [`e2e/workspace.spec.ts`](../e2e/workspace.spec.ts), and this completion record. Application code, ADR-13 and the original references were not changed by QA-01.
- **Environment:** Windows x64; Node 26.14.0; host npm 11.21.3, project npm 12.2.3 (as reported by Angular CLI); Angular CLI 22.3.2; Angular 22.3.4; Vitest 5.1.2; Playwright 1.66.1; Chromium 161.0.8219.4 (Playwright revision 1260).

| Check | Command | Actual result |
|---|---|---|
| Clean install | `npm.cmd ci` | Passed in a fresh verification copy: 298 packages installed, 299 audited, 0 vulnerabilities reported. npm warned that four existing dependency install scripts were not covered by `allowScripts`; the policy was not changed. |
| Production build | `npm.cmd run build -- --configuration production` | Passed; 322.92 kB initial output, 82.25 kB estimated transfer size. |
| Non-watch Vitest | `npm.cmd test -- --watch=false` | Passed: 12 tests across 3 files. |
| Chromium E2E | `npm.cmd run test:e2e` | Passed: 3 tests. Covers Pipeline on first visit, Leads navigation and reload with active-page indication, phone drawer keyboard opening and Escape/focus restoration, and assistant toggle and focus restoration. |

`npm.cmd exec -- playwright install chromium` also passed. The working checkout's `npm ci` and a subsequent `npm install` hit Windows `EBUSY` on the existing Sass directory. No running process was stopped. All four checks above ran in the fresh copy, with source, test, configuration and manifest files verified against the checkout by file hash. To run from the working checkout, release the Sass file lock before reinstalling, or reproduce the checks in another clean copy.

No separate manual visual parity, keyboard or axe audit was run; keyboard assertions above were automated in Chromium. Full AC-02 and AC-19, including record workflows and remaining responsive/parity checks, and full MVP verification remain open.

### QA-02 — M01 and M02 exit verification (2026-12-27)

**Scope:** Verified M01 and the implemented M02 shell against the [approved requirements](./requirements.md), [ADRs](./decisions.md) and [HTML prototype](./references/relay-crm.html). This review changed only the completion record and M01/M02 status in this plan; application code, tests and reference files were not changed.

**Milestone implementation reviewed:** M01 — [Angular workspace](../angular.json), [TypeScript configuration](../tsconfig.json), [bootstrap](../src/main.ts), [npm manifest](../package.json), [lockfile](../package-lock.json), [.gitignore](../.gitignore), [Playwright config](../playwright.config.ts). M02 — [shell](../src/app/app.html), [shell styles](../src/app/app.scss), [routes](../src/app/app.routes.ts), [sidebar](../src/app/layout/workspace-sidebar.html), [Relay tokens](../src/styles/_tokens.scss), [Material theme](../src/styles/_material-theme.scss), [confirmation](../src/app/core/confirmation.ts), [feedback](../src/app/core/feedback.ts), and [existing browser tests](../e2e/workspace.spec.ts).

| Check | Acceptance coverage | Actual result |
|---|---|---|
| Workspace and dependency baseline | M01: SCP-01, NFR-01, NFR-02, NFR-10; ADR-01–ADR-05, ADR-17–ADR-18; foundation portion of AC-20 | **Pass.** One root browser-only Angular application, standalone bootstrap and Router, SCSS, and no SSR, Docker or backend artifacts. TypeScript 6.0.3 applies strict defaults; inspected effective null, implicit-any and function type checks. Windows x64, Node 26.14.0, host npm 11.21.3, project npm 12.2.3, project-local CLI 22.3.2, Angular 22.3.4 and Playwright 1.66.1. Reused QA-01's successful clean lockfile install; no dependencies were reinstalled in this review. |
| Production build and local serve | M01: AC-20 foundation; M02: route loading, ADR-04 | **Pass.** `npm.cmd run build -- --configuration production` exited 0 (322.92 kB initial, 82.25 kB estimated transfer); output includes a separate lazy placeholder chunk. Project-local `ng serve` loaded the shell in Chromium; the browser check observed no uncaught errors or external HTTP requests. Source and build output confirm eager Pipeline and lazy secondary routes. |
| Router and component tests | M01: NFR-10; M02: FR-NAV-01, FR-NAV-02, FR-NAV-05, NFR-05; shell portions of AC-02 and AC-19 | **Pass.** `npm.cmd test -- --watch=false`: 12/12 passed across 3 files. Includes route/default/unknown-route handling and active state; the shared confirmation dialog has a name and description, initial Cancel focus, confirm/cancel/Escape results and trigger focus restoration. The shared feedback tests verify polite timed success and assertive dismissible errors at the service boundary. |
| Chromium navigation and keyboard | M02: FR-NAV-01, FR-NAV-02, NFR-05; shell portions of AC-02 and AC-19 | **Pass.** `npm.cmd run test:e2e`: 3/3 passed (Chromium 161.0.8219.4). Additional browser checks verified all nine paths, individual reloads, active link and breadcrumb, header Activities navigation, and unknown-path fallback. Verified named icon navigation and visible 2 px keyboard focus at tablet width; on phone the drawer focused Close, contained keyboard focus, closed on Escape and backdrop click with focus restored, and closed when resized to desktop navigation. Assistant toggle and close restored focus in the existing browser test. |
| Prototype and responsive comparison | M02: NFR-03, NFR-04; ADR-05, ADR-14, ADR-16; shell portion of AC-19 | **Pass.** Visually compared shell screenshots at 1440, 768 and 390 px; compared computed layout in Chromium at 1440, 1351/1350, 1280/1279, 1181/1180, 801/800, 768, 521/520, 390 and 320 px. Segoe UI, plum/white surfaces, teal accents, sticky chrome, compact spacing, assistant default/open placement, icon labels at the breakpoint and the phone drawer/full-width overlay matched the approved shell behavior. No horizontal page overflow on the Pipeline placeholder at these widths. The configurable CRM wordmark and minor icon styling differences do not affect the shell exit criteria; this is not a whole-screen pixel-parity claim. |

**Execution note:** The working checkout lacked usable local Angular builders and Playwright, so the initial build, unit and E2E commands there could not start. Reran in QA-01's clean-install verification copy after SHA-256 comparison found zero differences across 34 source, public, E2E, manifest and configuration inputs. This is a checkout setup issue, not a milestone implementation failure. No milestone-specific blocking defect was found.

**Not tested / deferred:** No installed axe runner was found; the keyboard and accessibility checks above are not a full WCAG audit. Shared confirmation and feedback were exercised only at their existing automated test boundaries, not through record UI. Full AC-02 (lanes, filters, record dialogs), AC-19 (two-column KPIs, single-column record forms, board/table scrolling and switching, linked dialogs and assistant input), AC-20 (fictional CRM data and full local-only workflows), live Activity/Inbox badges and record save/validation/unsaved-edit flows remain open for their feature milestones and M11 as applicable. No missing later feature was counted as an M01 or M02 failure.

**Exit decision:** M01 and M02 are **Complete**. M03 depends on M01 and can proceed under the normal implementation approval workflow. No M03 work was started in this verification.

### QA-03 — Open AC-02, AC-19 and AC-20 verification (2026-12-27)

**Scope and environment:** Compared the current Angular production build with the unchanged [HTML prototype](./references/relay-crm.html) and [approved acceptance criteria](./requirements.md#7-acceptance-criteria). Used a fresh browser context on Windows x64 with Chromium 161.0.8219.4 and a loopback-only static server. Matched 35 source, test, configuration, manifest and reference inputs to QA-01's verification checkout (normalizing checkout line endings where needed). Used only fictional prototype data in isolated browser storage. Only this completion record changed; no milestone status, project dependency, application code, test or reference changed.

| Criterion | Passed / observed | Still open |
|---|---|---|
| AC-02 — Pipeline and Leads | A fresh Angular visit landed on `/pipeline`. Navigating to Leads set the current-page indication; reload retained `/leads` and the Leads heading. In the prototype, filtering Leads to Qualified reduced four rows to one, and that record opened and closed in a dialog. The prototype defaults to four active Pipeline lanes and resets to Pipeline on reload; its **All stages** option shows five lanes. The approved criteria supersede those prototype defaults: show all five lanes on first visit, retain the Leads route, and clear temporary filters on refresh. | **Blocked by planned M05 functionality.** Angular Pipeline and Leads render only headings: zero lanes and no Leads filters, rows or record dialogs. The five-lane default, filtering, dialog workflow and filter reset cannot pass on this build. |
| AC-19 — Responsive workflow and accessibility | Shell breakpoint behavior and keyboard checks passed as detailed below. On the prototype at 390 px, the five-lane board and opportunity list both scrolled horizontally (370/1023 px and 368/842 px viewport/content widths). The Board → List switch and a linked activity dialog opened correctly. The prototype rendered two KPI columns at 768 px and one activity form column at 390 px. In its assistant composer, Shift+Enter inserted a newline, and Enter added a message and cleared the input. | **Blocked by planned feature work.** Angular has no KPIs, forms, board/list controls, wide tables or lanes, linked record dialogs, or assistant composer. Verify these behaviors and their keyboard/accessibility coverage when M05–M10 supply the applicable features. |
| AC-20 — Standalone MVP | QA-01's clean lockfile install remains verified. Re-ran `npm.cmd run build -- --configuration production` (322.92 kB initial, 82.25 kB estimated transfer), `npm.cmd test -- --watch=false` (12/12 across 3 files), and `npm.cmd run test:e2e` (3/3); all exited 0. All nine routes loaded. With off-origin requests blocked, Chromium observed only same-origin document, script and stylesheet requests; no off-origin attempts or uncaught page errors in the tested shell flows. | **Foundation only.** The route placeholders and assistant shell do not exercise seeded records, local persistence, CRM workflows or simulated assistant processing. Full fictional-data operation, no backend/external assistant dependency for actual workflows, and the remaining MVP technical constraints require integrated M11 verification. |

**Viewport and visual evidence (AC-19):** Inspected paired screenshots at 1440 × 900, 768 × 900 and 390 × 900. Both shells use Segoe UI/system typography, plum navigation, white header/panel surfaces and teal accents. Measured matching shell behavior at 1440, 1351/1350, 1280/1279, 1181/1180, 801/800, 768, 521/520, 390 and 320 px: compact spacing at 1350; assistant initially open at 1280 but not 1279; sticky column at 1181 versus fixed overlay at 1180; 65 px icon rail and 62 px header at 800; drawer trigger and full-width assistant at 520 and below. No page-level horizontal overflow was observed in Angular at these widths. This confirms shell layout only, not parity for record views, badges, KPI cards or the assistant body.

**Manual keyboard and axe evidence (AC-19):** In the browser, Tab focused the named Overview link at desktop/tablet widths; the tablet link showed a 2 px outline with an additional white focus ring. At 390 px, Tab reached Open navigation; Enter opened the drawer and moved focus to Close navigation; Tab/Shift+Tab moved between Close and Overview; Enter on Close restored focus to the opener. The assistant opened by keyboard; Tab reached Close assistant, and Enter closed it and restored focus to the toggle. Escape was not observed in the integrated preview, but independent Chromium runs closed the drawer and restored opener focus both from Close and after tabbing to Overview (3/3); the existing phone E2E also passed. No application Escape defect was reproduced in that runner. Ran standalone axe-core 4.11.1, without changing project dependencies, with WCAG 2/2.1 A/AA and 2.2 AA rule tags: **0 violations across seven Angular states** (Pipeline with assistant open and Leads after reload at 1440, 768 and 390 px; drawer open at 390 px). Axe left color contrast incomplete on the non-text brand and assistant glyphs; inspection confirmed those glyphs are decorative and `aria-hidden`. No record or assistant-input state was available to audit. This is not full WCAG verification.

**Reproducible finding:** **QA-ENV-01 — Medium, local development environment only.** Open the existing shared `http://localhost:4200/leads` tab. Expected: the styled Leads shell loads without a compilation overlay. Actual: Angular shows “Can't find stylesheet to import” for `@use '@angular/material' as mat` in [the Material theme](../src/styles/_material-theme.scss). The same app inputs built and loaded successfully in the verification checkout. The cause of the live server error was not diagnosed; it is not a confirmed application regression. No application defect was confirmed in the delivered shell; the missing items above are approved later-milestone scope, not regressions in M01/M02.

**Decision:** Keep AC-02, AC-19 and AC-20 open. Do not recommend MVP advancement on this evidence. The existing QA-02 M01/M02 exit decision and milestone statuses are unchanged. Re-run the open scenarios after the corresponding features are available.

### QA-04 — Integrated retest blocked (2026-12-27)

**Build availability:** No integrated MVP build was available. The working checkout and remote `main` were still at `a1efec9`; the other local worktree was at the earlier M02 commit `c392acb` with documentation changes only. The remote design-system branch and sole pull-request head predate the shell. The shared development page still showed the QA-ENV-01 Sass import overlay. The available production build is the same shell covered by QA-03; 35 current source, test, configuration, manifest and reference inputs matched the verification copy. Used an isolated Chromium 161.0.8219.4 session and the unchanged [HTML prototype](./references/relay-crm.html) for the retest below.

| Evidence | Actual rerun result | Integrated coverage still blocked |
|---|---|---|
| **AC-02 workflow** | Fresh Angular navigation landed on Pipeline; Leads remained at `/leads` after reload at desktop, tablet and phone widths. Pipeline still had **0 lanes**; the Leads main region had **0 interactive controls**. The prototype again showed five lanes with All stages and supported filtering and opening a lead dialog. | Five lanes by default, Leads filtering, record-dialog open/close and filter reset after refresh. Prototype behavior is comparator evidence, not an Angular pass. |
| **AC-19 viewport and keyboard** | Compared shell screenshots at 1440, 768 and 390 px and measured 14 viewport widths around the approved breakpoints. The shell switched from desktop column to tablet overlay to full-width phone assistant; no page-level horizontal overflow. At 390 px, keyboard input entered the drawer and Escape closed it and restored opener focus on 3/3 runs, including after tabbing to Overview. The prototype again supported board/list scrolling, a linked activity dialog, two-column tablet KPIs, a single-column phone form, and Enter/Shift+Enter in the assistant. | Angular record layout and accessibility, board/list and table scrolling, linked dialogs, and assistant composer behavior: those controls are absent. |
| **AC-19 axe** | axe-core 4.11.1 reported **0 violations across 7 shell states**. It again left decorative, aria-hidden glyph contrast incomplete. | Feature screens, record dialogs, and assistant input could not be scanned. This was not a full accessibility audit. |
| **AC-20 network** | All nine shell routes loaded. With off-origin requests blocked, the responsive runs recorded no off-origin attempts or uncaught page errors; only same-origin documents, scripts and stylesheets were observed. | Fictional-record operation and persistence, plus local-only behavior during actual CRM and assistant workflows. Build and test totals remain as recorded in QA-03; those commands were not repeated in QA-04. |

**Decision:** No new application regression was reproduced. Keep AC-02, AC-19 and AC-20 open and **do not recommend MVP advancement**. Integrated retest requires a build URL or source ref containing the implemented workflows. No milestone statuses were changed.

### QA-05 — M01 and M02 exit re-verification (2026-12-27)

**Scope:** Used the current local Angular workspace as the source. Verified M01 and M02 only; no staging or integrated build is required for these exits. Reused a temporary verification copy after matching 37 current source, configuration, test, lockfile and reference inputs (normalizing checkout line endings where needed), then ran a fresh lockfile install there. Left the working checkout's dependency tree and running development server untouched.

| Exit | Actual result |
|---|---|
| **M01 — Pass.** Workspace, lockfile, build, local serve and smoke tests. | Inspected the [Angular workspace](../angular.json), [TypeScript configuration](../tsconfig.json), [bootstrap](../src/main.ts), [manifest](../package.json), [lockfile](../package-lock.json) and [ignore rules](../.gitignore). One root, standalone client-rendered Angular SPA with Router and SCSS; no Docker, SSR or backend artifacts. The compiler API confirmed effective `noImplicitAny`, `strictNullChecks` and `strictFunctionTypes`. Windows x64, Node 26.14.0, host npm 11.21.3, project npm 12.2.3, Angular CLI 22.3.2 and Angular 22.3.4. `npm.cmd ci` installed 298 packages (299 audited, 0 vulnerabilities reported); four existing `allowScripts` warnings did not block the install. `npm.cmd run build -- --configuration production` passed (322.92 kB initial, 82.25 kB estimated transfer). `npm.cmd test -- --watch=false` passed 12/12 across 3 files. The Playwright suite started the project-local Angular development server and passed 3/3 in Chromium 161.0.8219.4. |
| **M02 — Pass.** Routing, responsive shell, shared UI and keyboard behavior. | The [routes](../src/app/app.routes.ts) and build confirm eager Pipeline and lazy secondary routes; router tests cover all nine destinations, breadcrumbs, active links and fallback. Chromium verified the root redirect, Leads reload and active-page indication, phone drawer keyboard opening and Escape/focus restoration, and assistant toggle/close and focus restoration. Component tests passed for shared confirmation dialog labeling, description, initial Cancel focus, confirm/cancel/Escape outcomes and focus restoration, and for polite timed success and assertive dismissible feedback. Compared the styled shell with the [HTML prototype](./references/relay-crm.html) at desktop, tablet and phone widths and at 14 widths from 320 to 1440 px. The compact, assistant-open, overlay, icon-rail and drawer boundaries matched the approved behavior; no page-level horizontal overflow. Axe-core 4.11.1 again found zero violations across seven shell states; color contrast was incomplete for decorative glyphs, not a full WCAG audit. |

**Blockers:** No M01 or M02 source or exit blocker found. **QA-ENV-01 remains a local setup issue:** the existing development tab reports the Sass import error, and the original checkout lacks the Angular Material stylesheet/package, Angular builder manifest and Playwright package manifest. A clean lockfile install of the same source built and served correctly. This can block running the existing checkout as-is, but does not block the milestone exits or M03 in a clean dependency environment.

**Deferred, not failed:** CRM lanes, filters, record dialogs, live badges, assistant input, seed data and persistence, and their workflow and accessibility checks belong to later milestones. Full AC-02, AC-19 and AC-20 remain open for their applicable phases; none is an M03 entry gate. QA-04 did not evaluate these milestone exits.

**Decision:** M01 and M02 remain **Complete**. **M03 may proceed after normal human implementation approval** because its approved dependency is M01, which passed. No implementation was started and no milestone status was changed. Only this completion record was updated.
