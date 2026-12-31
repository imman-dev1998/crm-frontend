# Relay CRM — Angular SPA architecture

**Approved:** ADR-01 through ADR-20, including Angular Material with a custom SCSS theme and CDK drag and drop. See the [decision register and rationale](./decisions.md). This is the design baseline, not a record of completed implementation.

[Project instructions](../AGENTS.md) · [MVP requirements](./requirements.md) · [Decision register](./requirements-analysis.md#9-original-findings-and-approved-mvp-decisions) · [HTML prototype](./references/old/relay-crm.html) · [Workflow documentation](./references/old/relay-crm-documentation.pdf)

## 1. Approved architecture at a glance

The approved MVP rules take precedence over the prototype. The architecture determines how to deliver those rules without expanding product scope.

| ID | Decision | Direction |
|---|---|---|
| ADR-01 | Angular version | Angular 22.x. |
| ADR-02 | Workspace | Single Angular application at the repository root. |
| ADR-03 | Organization | Feature-based with shared domain, state and data-access boundaries. |
| ADR-04 | Routing | Nine module routes, default Overview, dialog-based record details, and a Casey-only child route under Settings. |
| ADR-05 | Loading | Eager Pipeline, lazy secondary routes. |
| ADR-06 | State management | Angular Signals and injectable services. |
| ADR-07 | Shared state | Single application-scoped CRM store with focused feature actions. Derive the filtered Pipeline activity count separately from global notifications. |
| ADR-08 | Domain models | Typed interfaces, stable IDs and nullable optional relationships. |
| ADR-09 | Monetary values | One currency per dataset (PHP by default; USD configurable). Integer minor units, two-decimal display and per-open-row half-up forecast rounding. No FX. |
| ADR-10 | Date handling | Local calendar dates and an injectable date provider. |
| ADR-11 | Data access | Local CRM repository and storage adapter. The repository validates the stored currency and uses configuration to seed new datasets. |
| ADR-12 | Storage key and schema | `relay-crm-angular-v1`, separate from the prototype. Read both original and extended version-1 snapshots with an explicit dataset currency. |
| ADR-13 | Forms | Typed Reactive Forms using the approved C24 limits alongside existing validation. |
| ADR-14 | Styling and UI components | Apply the approved [SALES palette, typography and compact component styling](./references/old/sales-design-system.md#approved-crm-baseline) through CRM tokens, a custom SCSS theme and supported Angular Material APIs. |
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
| `/overview` | KPIs, stage distribution, due work and top open opportunities. |
| `/pipeline` | Board, lanes, cards, list, opportunity details, editing and stage changes. |
| `/leads` | Lead list, details, status actions and conversion. |
| `/contacts` | Contact list, forms and related CRM records. |
| `/activities` | Follow-up scheduling, due categories, completion and reopening. |
| `/sales-teams` | Salesperson cards, editing and open-pipeline shortcuts. |
| `/reports` | Filtered forecasts, performance, outcomes and CSV export. |
| `/inbox` | Communication history, logging, reading and handoff resolution. |
| `/settings` | Preferences, persistence status, backup, reset and audit. The lazy `/settings/role-grants` child is available only to Casey. |
| `/demo-sign-in` | Optional, simulated sign-in on a lazy standalone page; not a CRM module. |

Redirect the root and unknown routes to Overview. The assistant remains mounted across navigation, not on its own route. Keep record details in dialogs. Pass team shortcuts, notification filters and post-conversion context in memory; refresh retains only the module. Lazy secondary routes reduce initial loading at the cost of first-navigation loading. Avoid importing whole feature pages to reuse a dialog.

The signed-out avatar opens the optional, credential-free persona selector. The Relay sign-in layout places the introduction beside the form above 760 px, and below it otherwise. Cancel, Escape and Continue without signing in return to the originating workspace URL, or Overview for direct entry or reload. Confirming a CRM persona opens Overview; Administrator opens Settings.

The [demo session](../src/app/state/demo-session.ts) keeps the active persona and temporary contact visibility in memory. The non-modal account disclosure shows the fictional name and role, and requires explicit confirmation to switch. Switching keeps the current module if available; otherwise it uses Settings for Administrator or Overview for a CRM persona. Escape closes the disclosure and restores avatar focus. Tabbing out and clicking outside dismiss it without moving focus. Logout and refresh clear persona visibility but retain the current module, and logout restores focus to Demo sign-in. Record drafts use the existing discard confirmation.

### Persona preview (PS-01-PS-05)

The [persona policy](../src/app/domain/demo-persona.ts) projects the existing CRM dataset before filtering, counters, aggregation and report export. Mutation actions confirm the same scope and validate links and duplicates against the complete dataset. This is a fictional preview, not authentication or an authorization boundary.

Four enabled flags control which non-admin previews appear in both selectors. Casey is always enabled and is the only persona allowed to change grants, with confirmation. The flags never change CRM scope, ownership or access to the signed-out workspace. Navigating to Role grants without Casey redirects to Settings. Switching or logging out from Role grants replaces the child URL with Settings before applying the new session.

- Nina sees all operational CRM records. Jamie uses salesperson ID `u1`; Rina uses the current members of Enterprise. Alex sees `u1` sales records read-only and the contacts related to them, without seeing other owners' sales records at those contacts. Casey sees Settings only. Full backup, audit, preference changes and reset are available to Casey and the signed-out workspace.
- Activity and communication visibility follows the opportunity first, then any supported contact link. Jamie and Rina can see general activities and existing unlinked handoffs assigned to their owner or team. Alex must link activities to a visible opportunity. Jamie, Rina and Alex must link new communications to a visible opportunity or contact. Missing ownership or sharing metadata grants nothing.
- An explicitly saved standalone contact is visible to its scoped creator for the active preview only, or via a qualifying relationship thereafter. Switching, logout and refresh clear the temporary exception; the contact remains saved and accessible signed out.
- All active personas hide the Assistant. Signed-out users resume the existing shared mode and history unchanged. Persona transitions do not persist identity, touch prototype storage or write the existing Angular CRM snapshot.

When the desktop assistant is docked and open, the disclosure opens beside it so the assistant controls remain unobstructed. Outside that state, the disclosure remains aligned with the avatar.

When the assistant overlays the workspace, the routed workspace content is inert so keyboard focus cannot move behind the panel. Demo sign-in hides the Assistant and remains interactive; returning to the workspace restores the overlay if it was open. A docked assistant leaves the routed content interactive. Escape from the assistant or its toggle closes it and returns focus to the toggle.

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
| Individual monetary inputs | `0.00`–`999,999,999.99` in the dataset currency; up to two decimal places |

Reject over-limit values rather than truncating text or rounding invalid input. Retain required-field, trimming, email format and uniqueness, permissive international phone, relationship, date, loss-reason and discard-warning rules. Probability remains an integer from 0 to 100 inclusive. Limits do not make optional fields mandatory.

### Dataset currency, monetary precision and forecast (ADR-09; C13, C16, C24; BR-15, BR-18; AC-12, AC-24, AC-25)

Application configuration defaults to PHP and may select USD. The repository uses this default only for a new dataset or a confirmed reset. The snapshot has one authoritative currency code, exposed read-only through the shared store. There is no Settings toggle, per-record currency, mixed-currency arithmetic, exchange-rate integration or conversion. Fictional fixtures keep their numeric magnitudes and are created directly in the configured currency.

Parse submitted decimal text directly into integer minor units, without passing through a floating-point major-unit value. Persist record amounts as safe JSON integers; the individual maximum is 99,999,999,999 minor units. Accumulate derived totals with exact integer arithmetic (for example, `bigint` for aggregate values) and format without converting back to floating point. Do not apply the individual limit to totals. Use shared two-decimal formatting with the dataset currency for Leads and Pipeline forms and details, Overview and Pipeline metrics, Sales Teams, Reports and simulated assistant summaries.

For each matching **open** opportunity, multiply the integer minor units by the integer probability percentage. Divide by 100 using an integer quotient and remainder; add one minor unit when the remainder is at least 50. Sum only those rounded row amounts, not the unrounded products.

Use one domain calculation for Overview, Pipeline, monthly and salesperson reports, assistant summaries and CSV weighted rows. Reports keep their owner filters, Unassigned row and win-rate rules. CSV uses the FR-REP-03 column order and dataset-coded monetary headers (`Value PHP` / `Weighted PHP` or `Value USD` / `Weighted USD`). Serialize monetary cells as exact two-decimal strings without a symbol or grouping. Keep selected Won and Lost rows with blank weighted cells; an open row rounded to zero uses `0.00`.

### Pipeline activity scope (ADR-07, ADR-10; C10, C12; BR-10, BR-17; AC-10, AC-26)

Derive the global due list from Pending activities due today or earlier. Recalculate at local midnight and when focus returns. Derive two independent views:

- **Pipeline KPI:** Count due activities whose opportunity ID belongs to the current search, stage and owner results. Use the same opportunity selection for board and list. Count activities, not distinct opportunities. Exclude general activities even with no filters. Do not apply a second open-only condition or filter by activity assignee.
- **Global notification:** Use the complete due list for both the badge and its destination, including general activities and activities outside the Pipeline selection. The sidebar’s pending count also includes upcoming pending work.

This keeps the notification independent of page state while sharing the date classification rule.

## 5. Persistence and future integration

Load through the local repository and validate version 1, its explicit `PHP` or `USD` currency, and its payload before publishing it to the store. A valid load does not write to storage or change currency, amounts or retained history. Only absent Pipeline and Assistant defaults or the absent grant map receive defaults (Board, enabled, all enabled). Accept original timestamp/text audit rows alongside complete structured rows. Unknown schemas and malformed values—including missing or unsupported currency and incomplete grants—remain untouched until confirmed reset. Seed fictional records with relative dates and configured currency only when the key is absent or reset is confirmed.

Save once per successful logical operation rather than on keystrokes. A preference or grant change and its audit entry use one write based on the full dataset. If storage is unavailable or writing fails, keep both in memory and indicate session-only operation. Retain the latest 100 audit entries and 60 chat messages; show ten audits with time, actor, action, record and details in Settings. Export includes currency, effective preferences and grants. The previous strict reader cannot reopen an extended snapshot after a save or reset. No migration of the original prototype, JSON import or multi-tab synchronization.

LocalStorage is synchronous and quota-limited, but adequate for a single-tab fictional dataset. Keep storage and transport types out of views. A future API can introduce asynchronous operations, DTO mapping, server validation and transactional workflows behind data access when the backend contract exists. Do not assume a snapshot maps directly to remote CRUD operations or add endpoints, interceptors, authentication or synchronization now.

## 6. UI, dependencies and verification

Use matching Angular, Material and CDK 22.x releases with typed Reactive Forms. Import Material components selectively: navigation, toolbar, tables and sorting, cards, chips, form fields, inputs, native-adapter datepicker, selects, buttons, dialogs and snackbars where practical. Convert datepicker values to local calendar dates without UTC shifts. Material components must not define domain or storage types.

**Visual baseline (ADR-14).** On December 29, 2026, the project owner approved the [CRM mapping of SALES styling](./references/old/sales-design-system.md#approved-crm-baseline). Use [CRM tokens](../src/styles/_tokens.scss) for custom components and the [light Material theme](../src/styles/_material-theme.scss). The [raw SALES tokens](./references/old/sales-tokens.css) are reference data, not a stylesheet to import. Use documented theme and component override APIs, not private DOM selectors or deep overrides.

**Button roles.** Use filled Material buttons for the primary action, outlined for supporting actions, and text for tertiary actions such as Cancel. Keep named icon-only utility controls compact and preserve link semantics for navigation. Use `crm-button-selection` with the existing `aria-pressed` state: the selected style uses a teal surface and an underline. Use `crm-button-danger` on outlined destructive triggers and filled confirmation buttons. Keep Cancel first in the confirmation focus order and retain the existing focus restoration.

**CRM constraints.** Preserve functionality, interactions, layouts, shell dimensions, [responsive breakpoints](../src/styles/_breakpoints.scss) and Pipeline stage colors (NFR-03–NFR-05). WCAG 2.2 AA takes precedence over source values. Keep decorative borders light, use `#706a70` for required control boundaries and future assistant-note text, and use a two-tone `#10635e`/white focus indicator with a forced-colors outline.

Keep Relay-specific KPI cards, avatars, charts, SVG icons, Kanban lanes and assistant messages. Use CDK for dragging, not for business decisions. Prefer direct Material use to generic wrappers.

Use CLI-managed build and test tools, Vitest, jsdom, Angular TestBed and Material harnesses. Use Playwright for real-browser workflows, keyboard navigation, dialogs, drag and drop and responsive comparisons. No additional state, chart, UI or mock-server framework is needed. Dependency installation requires separate approval.

Trace tests to [AC-01–AC-26](./requirements.md#7-acceptance-criteria). Prioritize pure rule tests, controlled-date seed calculations, storage failure and recovery, form boundaries, conversion integrity and cross-view consistency. These are planned checks, not execution results.
