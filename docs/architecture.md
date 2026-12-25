# Relay CRM — Angular SPA architecture

**Approved:** ADR-01 through ADR-20, including Angular Material with a custom SCSS theme and CDK drag and drop. See the [decision register and rationale](./decisions.md). This is the design baseline, not a record of completed implementation.

[Project instructions](../AGENTS.md) · [MVP requirements](./requirements.md) · [Decision register](./requirements-analysis.md#9-original-findings-and-approved-mvp-decisions) · [HTML prototype](./references/relay-crm.html) · [Workflow documentation](./references/relay-crm-documentation.pdf)

## 1. Approved architecture at a glance

The approved MVP rules take precedence over the prototype. The architecture determines how to deliver those rules without expanding product scope.

| ID | Decision | Direction |
|---|---|---|
| ADR-01 | Angular version | Angular 22.x. |
| ADR-02 | Workspace | Single Angular application at the repository root. |
| ADR-03 | Organization | Feature-based with shared domain, state and data-access boundaries. |
| ADR-04 | Routing | Nine module routes, default Pipeline, dialog-based record details. |
| ADR-05 | Loading | Eager Pipeline, lazy secondary routes. |
| ADR-06 | State management | Angular Signals and injectable services. |
| ADR-07 | Shared state | Single application-scoped CRM store with focused feature actions. Derive the filtered Pipeline activity count separately from global notifications. |
| ADR-08 | Domain models | Typed interfaces, stable IDs and nullable optional relationships. |
| ADR-09 | Monetary values | Integer cents with two-decimal display. Round each open opportunity’s weighted forecast half-up to cents before summing. |
| ADR-10 | Date handling | Local calendar dates and an injectable date provider. |
| ADR-11 | Data access | Local CRM repository and storage adapter. |
| ADR-12 | Storage key | `relay-crm-angular-v1`, separate from the original prototype. |
| ADR-13 | Forms | Typed Reactive Forms using the approved C24 limits alongside existing validation. |
| ADR-14 | Styling and UI components | Angular Material with a customized SCSS theme, supported theming APIs and Relay CRM design tokens. |
| ADR-15 | Drag and drop | Angular CDK Drag and Drop. |
| ADR-16 | Charts and icons | Native CSS charts and prototype SVG icons. |
| ADR-17 | Unit and integration testing | Vitest and Angular TestBed. |
| ADR-18 | End-to-end testing | Playwright. |
| ADR-19 | Assistant | Deterministic local service using existing CRM workflows. |
| ADR-20 | Future API integration | Isolated data-access boundary without premature backend implementation. |

## 2. Workspace, routes and components

Use a standalone, client-rendered Angular application with strict TypeScript, SCSS and Angular Router. Keep documentation and references outside application sources. Develop natively on Windows with VS Code, Node.js, npm, the project-local CLI and a reproducible lockfile. No nested workspace, Docker, backend or global CLI requirement.

| Location | Responsibility |
|---|---|
| `src/app/layout/` | Persistent shell, sidebar, top bar, routed content and assistant placement. |
| `src/app/features/` | One area per module. Colocate pages, forms, detail dialogs, focused actions, styles and tests. |
| `src/app/shared/` | Reusable UI, form presentation and formatting, not CRM state. |
| `src/app/core/` | Notification and dialog coordination and the local-date provider. |
| `src/app/domain/` | Framework-independent models, rules, calculations and validation. |
| `src/app/state/` | Private writable CRM snapshot, read-only views and shared computed selectors. |
| `src/app/data-access/` | Local repository, storage adapter, snapshot validation and fictional seed factory. |
| `src/styles/` | Global tokens, Material theme and supported overrides, typography, layout and base styles. |
| `e2e/` | Browser workflows and responsive checks. |

Create only the boundaries needed by actual features. Pages coordinate user actions and temporary view state. Child components render typed inputs and emit intentions. Forms own drafts; confirmed actions, not components, update records.

| Route | Page responsibility |
|---|---|
| `/pipeline` | Board, lanes, cards, list, opportunity details, editing and stage changes. |
| `/overview` | KPIs, stage distribution, due work and top open opportunities. |
| `/leads` | Lead list, details, status actions and conversion. |
| `/contacts` | Contact list, forms and related CRM records. |
| `/activities` | Follow-up scheduling, due categories, completion and reopening. |
| `/sales-teams` | Salesperson cards, editing and open-pipeline shortcuts. |
| `/reports` | Filtered forecasts, performance, outcomes and CSV export. |
| `/inbox` | Communication history, logging, reading and handoff resolution. |
| `/settings` | Preferences, persistence status, backup, reset and audit. |

Redirect the root and unknown routes to Pipeline. The assistant remains mounted across navigation, not on its own route. Keep record details in dialogs. Pass team shortcuts, notification filters and post-conversion context in memory; refresh retains only the module. Lazy secondary routes reduce initial loading at the cost of first-navigation loading. Avoid importing whole feature pages to reuse a dialog.

## 3. State, relationships and workflows

Use Signals for shared data and computed values, and RxJS selectively for asynchronous work. A single store coordinates changes across modules without duplicating records. Keep it small: feature actions coordinate workflows, pure functions enforce rules, and the repository handles storage. Keep search, filters, sorting, board/list selection, panel visibility and unsaved form data out of the persisted snapshot.

- Contacts own company details. Leads and opportunities reference an existing contact and optionally a salesperson. A team is a label, not an access role.
- Conversion rechecks eligibility, creates one Qualified opportunity at 45%, links the read-only lead and records history in one logical update. Opportunity contact changes never rewrite the converted lead or past communications.
- Opportunity history belongs to the opportunity. Drag, detail and edit paths share stage-transition rules, including loss reasons, pending-work warnings and reopening defaults. Cancelled changes do not move cards.
- Activities may reference an opportunity and salesperson. Communications may reference contacts and opportunities. Handoffs retain both salesperson ID and historical display name. Enforce deletion guards before mutation.
- Assistant intents and templates read existing selectors. Guided actions, drafts and human handoffs open the same reviewable forms as other entry points. No live AI, communication or employee notification.

See [business rules and validations](./requirements.md#4-business-rules-and-validations) and [workflows](./requirements.md#5-user-workflows).

## 4. Approved MVP clarifications

### C24 — Input limits (ADR-13; VAL-01–VAL-08; AC-16, AC-23, AC-24)

Maintain one set of limits for typed form validators and domain checks. Apply the same constraints regardless of which screen or assistant workflow opens the form.

| Field category | Inclusive limit |
|---|---:|
| Names, company names and titles | 150 characters |
| Email | 254 characters |
| Phone | 32 characters |
| Subjects | 200 characters |
| Notes, descriptions and messages | 5,000 characters |
| Individual monetary inputs | $0.00–$999,999,999.99; up to two decimal places |

Reject over-limit values rather than truncating text or rounding invalid input. Retain required-field, trimming, email format and uniqueness, permissive international phone, relationship, date, loss-reason and discard-warning rules. Probability remains an integer from 0 to 100 inclusive. Limits do not make optional fields mandatory.

### Forecast rounding (ADR-09; C13, C16; BR-15, BR-18; AC-12, AC-25)

Convert valid monetary inputs to integer cents at the form boundary. Store cents in the snapshot; the maximum individual input is 99,999,999,999 cents. Format USD with two decimal places. Do not cap aggregated totals at the individual input limit.

For each matching **open** opportunity, multiply cents by the integer probability percentage and divide by 100. Round to the nearest cent, with exact half cents rounded up. Use integer arithmetic for the rounding decision: a remainder of 50 or more hundredths of a cent increases the whole-cent result by one. Sum only these rounded cents. Do not round the aggregate instead.

Use one domain calculation for dashboards, monthly and salesperson reports, assistant summaries and CSV weighted rows. Selected Won and Lost records can appear in CSV but never receive forecast weighting. Two one-cent deals at 50% contribute one cent each, so the total is two cents, not one.

### Pipeline activity scope (ADR-07, ADR-10; C10, C12; BR-10, BR-17; AC-10, AC-26)

Derive the global due list from Pending activities due today or earlier. Recalculate at local midnight and when focus returns. Derive two independent views:

- **Pipeline KPI:** Count due activities whose opportunity ID belongs to the current search, stage and owner results. Use the same opportunity selection for board and list. Count activities, not distinct opportunities. Exclude general activities even with no filters. Do not apply a second open-only condition or filter by activity assignee.
- **Global notification:** Use the complete due list for both the badge and its destination, including general activities and activities outside the Pipeline selection. The sidebar’s pending count also includes upcoming pending work.

This keeps the notification independent of page state while sharing the date classification rule.

## 5. Persistence and future integration

Load a versioned snapshot through the local repository. Seed fictional records with relative dates only when the key is absent or reset is confirmed. Validate stored data before use. Preserve invalid data, display an error and suspend overwrites until confirmed reset. If storage is unavailable or writing fails, retain in-memory changes and indicate session-only operation.

Save once per successful logical operation rather than on keystrokes. Persist records, history, settings, the latest 100 audit entries, assistant mode and latest 60 chat messages. Show ten audit entries in Settings. Export the complete snapshot as JSON. No import, legacy migration or multi-tab synchronization.

LocalStorage is synchronous and quota-limited, but adequate for a single-tab fictional dataset. Keep storage and transport types out of views. A future API can introduce asynchronous operations, DTO mapping, server validation and transactional workflows behind data access when the backend contract exists. Do not assume a snapshot maps directly to remote CRUD operations or add endpoints, interceptors, authentication or synchronization now.

## 6. UI, dependencies and verification

Use matching Angular, Material and CDK 22.x releases with typed Reactive Forms. Import Material components selectively: navigation, toolbar, tables and sorting, cards, chips, form fields, inputs, native-adapter datepicker, selects, buttons, dialogs and snackbars where practical. Convert datepicker values to local calendar dates without UTC shifts. Material components must not define domain or storage types.

Apply a custom light SCSS theme using documented Material theme and component override APIs. Preserve [prototype colors and spacing](./references/relay-crm.html#L7), Segoe UI, plum navigation, teal accents, compact density, stage colors, focus indicators and responsive breakpoints (NFR-03–NFR-05). Avoid private DOM selectors and deep overrides. Keep Relay-specific KPI cards, avatars, charts, SVG icons, Kanban lanes and assistant messages. Use CDK for dragging, not for business decisions. Prefer direct Material use to generic wrappers.

Use CLI-managed build and test tools, Vitest, jsdom, Angular TestBed and Material harnesses. Use Playwright for real-browser workflows, keyboard navigation, dialogs, drag and drop and responsive comparisons. No additional state, chart, UI or mock-server framework is needed. Dependency installation requires separate approval.

Trace tests to [AC-01–AC-26](./requirements.md#7-acceptance-criteria). Prioritize pure rule tests, controlled-date seed calculations, storage failure and recovery, form boundaries, conversion integrity and cross-view consistency. These are planned checks, not execution results.
