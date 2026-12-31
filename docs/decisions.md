# Relay CRM — Frontend architecture decisions

**Status: Approved.** The project owner approved ADR-01 through ADR-20, including the revised ADR-14. This register explains why each decision was made. The [architecture](./architecture.md) describes how the parts fit together; the [requirements](./requirements.md) and [MVP decision register](./requirements-analysis.md#9-original-findings-and-approved-mvp-decisions) define observable behavior.

Approval covers the design, not dependency installation, implementation or Git operations. Follow the [project workflow](../AGENTS.md) for those actions and for changes to approved decisions.

## Application and navigation

| ID | Approved decision | Rationale and trade-off |
|---|---|---|
| ADR-01 | Angular 22.x, standalone components, strict TypeScript and client-side rendering. | One compatible Angular, CLI, Material and CDK release line supports the native Node.js/npm environment. A local CRM does not need a rendering server. Pin resolved dependencies through the lockfile. |
| ADR-02 | One Angular workspace at the frontend repository root. | One application needs one build and dependency tree. Keep documentation and the original references outside application sources. No nested workspace, monorepo tooling, Docker or backend. |
| ADR-03 | Organize by feature with separate shared UI, domain, state and data-access responsibilities. | Keep related screens, forms and tests together. Shared operations such as conversion belong outside page components. Avoid empty layers and dependencies between feature pages. |
| ADR-04 | Nine module routes, Overview first in navigation and the default for root, unknown URLs and successful CRM persona sign-in (Administrator opens Settings), Pipeline second, record details and forms in dialogs, assistant in the persistent shell. Role grants is a guarded Settings child, not a tenth module. | Refresh preserves the active module without persisting temporary filters. Role grants returns to Settings when Casey switches, logs out, or the preview is cleared by refresh. Individual record URLs are deferred. |
| ADR-05 | Load Pipeline eagerly and secondary pages lazily. | Pipeline remains immediately available; Overview loads on demand even when it is the landing page. Secondary pages may take longer on first access; reuse dialogs without importing entire pages. |

## State and domain

| ID | Approved decision | Rationale and trade-off |
|---|---|---|
| ADR-06 | Angular Signals and injectable services, with RxJS selectively for asynchronous operations. | Computed views update from their inputs without a second state framework. Keep filters and draft edits local to prevent unrelated screens from sharing temporary state. |
| ADR-07 | One application-scoped CRM store with focused feature actions and read-only derived views. | Conversion must update the lead and opportunity together. Keep domain rules outside the store to limit its size. Derive the Pipeline due KPI from matching opportunity IDs, not the global notification count (BR-17, AC-26). |
| ADR-08 | Typed interfaces, stable string IDs and nullable optional relationships. | Avoid copying customer and owner records into every relationship. Preserve historical contact links and the handoff display name where required, even when current data changes (BR-05, BR-12). |
| ADR-09 | One currency per dataset: PHP by default, with USD as the supported application-configuration alternative. Store integer minor units and display two decimals. Round each open opportunity’s weighted value half-up to a whole minor unit before summing. | The dataset currency controls display and export; changing the default never relabels existing amounts. Parse and format at the boundaries, sum exactly, and share the forecast calculation across views and CSV. No FX, per-record currency or mixed-currency totals (BR-15, BR-18, AC-25). |
| ADR-10 | Local calendar dates and an injectable date provider; ISO timestamps for audit entries. | Avoid date shifts during conversion and make relative seed dates testable. Refresh classifications at local midnight and on focus return (BR-10, AC-10). |

## Data, forms and presentation

| ID | Approved decision | Rationale and trade-off |
|---|---|---|
| ADR-11 | Local CRM repository, fictional seed factory and browser storage adapter. The repository validates the snapshot currency and uses the application default only to seed a new dataset or perform a confirmed reset. | Isolate storage from the UI; keep the currency in the snapshot and JSON backup, not in editable preferences. Distinguish session-only failures from invalid stored data, which must not be overwritten automatically (NFR-06–NFR-08). |
| ADR-12 | Keep `relay-crm-angular-v1` and extend version 1 with workspace preferences, demo grants and structured audit metadata. Keep the explicit `PHP` or `USD` dataset currency authoritative. | Validate present values and default only approved absent fields in memory; initial load does not write. An older strict reader will reject the extended format after save or reset. Never infer currency or overwrite invalid data without confirmed reset. Leave the prototype key untouched; no JSON restore or multi-tab synchronization (AC-17, AC-18, DATA-01). |
| ADR-13 | Typed Reactive Forms with common validation rules. | Support conditional loss reasons, dirty-form warnings and the same C24 constraints across entry points. Recheck business invariants at confirmation rather than relying on controls alone (VAL-01–VAL-08). |
| ADR-14 | On December 29, 2026, the project owner approved the [SALES palette, typography and compact component styling](./references/old/sales-design-system.md#approved-crm-baseline) as the new CRM visual baseline, replacing the original prototype styling in those areas only. Prefer prebuilt Angular Material components with a custom SCSS theme, CRM tokens and supported theming APIs. | Mapping SALES values to CRM tokens keeps Material and custom components consistent without importing the source CSS or adopting its layouts. Preserve CRM functionality, layouts, responsive breakpoints, Pipeline stage colors and WCAG 2.2 AA requirements (NFR-03–NFR-05). Avoid private selectors and unnecessary wrappers. |
| ADR-15 | Angular CDK Drag and Drop for Kanban moves. | Reuse interaction handling without giving the board its own stage rules. Drag, dialog and edit actions share validation; cancelling a loss leaves the card in its original stage (FR-PIPE-04, AC-09). |
| ADR-16 | Native CSS charts and existing Relay SVG icons. | The prototype’s simple bars and icons need no charting or external icon dependency. Material controls can host the existing artwork. |

## Verification and integration

| ID | Approved decision | Rationale and trade-off |
|---|---|---|
| ADR-17 | Vitest and Angular TestBed for unit and integration tests, with Material harnesses where appropriate. | Exercise rules independently, then test forms, services and routing through supported interfaces. DOM simulation does not establish real browser layout or interaction fidelity. |
| ADR-18 | Playwright for browser end-to-end testing. | Verify cross-screen workflows, keyboard interaction, drag and drop, responsive layouts and persistence in a browser. Browser setup is an additional development dependency. |
| ADR-19 | Deterministic local assistant using existing CRM selectors, dialogs and actions. | Local matching and templates support insights, guided tasks and simulated handoffs without external services. Require review before CRM writes and selection when matches are ambiguous (FR-AI-01–FR-AI-05). |
| ADR-20 | Isolate data access for a future API; do not implement backend infrastructure now. | Keep storage formats out of presentation and domain rules. A future contract may require asynchronous operations, transport mapping and server-side validation. A local snapshot is not a presumed API contract. |
