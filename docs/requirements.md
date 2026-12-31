# Relay CRM — Frontend MVP requirements

**Purpose:** Specify what the independent Angular frontend must do and how to verify it. This document describes required behavior, not completed implementation or test results.

## 1. Authority and traceability

The [approved requirements analysis](./requirements-analysis.md) is the baseline. Its [Section 9 decisions](./requirements-analysis.md#9-original-findings-and-approved-mvp-decisions) (C01–C38) take precedence where they change prototype behavior. The approved clarifications on validation, rounding and activity counts are recorded in Section 8. The [architecture](./architecture.md) and [ADR-01 through ADR-20](./decisions.md) define the approved technical direction.

| Source | How to read the references below |
|---|---|
| [HTML prototype](./references/old/relay-crm.html) | HTML links identify the original UI or behavior by starting line. They describe the baseline, not necessarily the approved change. |
| [Module documentation and system flow](./references/old/relay-crm-documentation.pdf) | PDF page 1: scope; 2–3: modules; 4: opportunity lifecycle; 5: assistant flow, safeguards and limitations. |
| [Project instructions](../AGENTS.md) | Frontend, development, security and scope constraints. |
| [Decision register](./requirements-analysis.md#9-original-findings-and-approved-mvp-decisions) | C identifiers identify explicit MVP decisions. Deferred items are not delivery requirements. |

Each ID identifies one requirement or scenario. Source notes apply to the rows immediately below them. **OBJ** defines objectives, **SCP** scope, **FR** functionality, **BR** business rules, **VAL** validation, **WF** workflows, **NFR** frontend constraints, **AC** acceptance checks and **OQ** open questions.

## 2. Objectives, scope and exclusions

Sources: [PDF pp. 1, 4–5](./references/old/relay-crm-documentation.pdf#page=1), [workspace](./references/old/relay-crm.html#L16), [settings](./references/old/relay-crm.html#L89), [analysis §10](./requirements-analysis.md#10-features-outside-project-scope), [project instructions](../AGENTS.md).

| ID | Objective or boundary |
|---|---|
| OBJ-01 | Track a customer's journey from inquiry to opportunity outcome, with optional lead qualification, salesperson assignment, follow-up and communication history. |
| OBJ-02 | Show current workload, estimated opportunity value, probability-weighted forecasts and closing performance from the same CRM records. |
| OBJ-03 | Provide local assistance while keeping the user responsible for confirming record changes. |
| SCP-01 | Deliver nine navigable CRM screens and a global assistant using fictional data. Operate independently of a backend. |
| SCP-02 | Keep Proposal and Won as CRM stages only. Exclude quotations, orders, invoicing, payments, fulfillment, POS Shop, POS Restaurant, subscriptions, rental and other ERP workflows. Do not treat estimated value as collected revenue. |
| SCP-03 | Exclude backend implementation, shared databases, authentication, enforced access roles, multi-user synchronization, external AI, real email, SMS, telephone calls and employee notifications. |
| SCP-04 | Defer Clear chat, handoff reassignment and reopening, JSON restoration, individual record URLs and multi-tab synchronization. Do not migrate the original prototype dataset or add Angular legacy migration (C31–C33, C35, C37–C38). |
| SCP-05 | Do not expand the baseline into calendars, attachments, bulk operations, imports, merging, custom fields/stages/scoring, multi-currency, advanced date-range reporting, marketing automation, custom roles or record permissions, or dark mode. Fixed demo preview grants are not authorization. |

## 3. Functional requirements

### Workspace and shared interaction

Sources: [HTML layout](./references/old/relay-crm.html#L15), [initial state](./references/old/relay-crm.html#L44), [search, sorting and navigation](./references/old/relay-crm.html#L65), [dialogs](./references/old/relay-crm.html#L101), [PDF p. 1](./references/old/relay-crm-documentation.pdf#page=1).

| ID | Required behavior |
|---|---|
| FR-NAV-01 | Open Overview on fresh entry and after CRM persona sign-in; open Settings after Administrator sign-in. See PS-01-PS-05 in [architecture](./architecture.md#persona-preview-ps-01-ps-05). List Overview first and Pipeline second. Provide sidebar navigation to the nine screens below, current-screen indication, workspace breadcrumb, demo avatar, activity notification and assistant toggle. |
| FR-NAV-02 | Route main screens with Angular Router. Open record details and forms in dialogs. On refresh retain the routed module, not temporary filters. Do not require record URLs (C36–C37). |
| FR-NAV-03 | Provide live case-insensitive search, immediate filters, ascending/descending sorting on supported columns, empty states and links to related records where shown in the prototype. |
| FR-NAV-04 | Show pending activity count in navigation, overdue plus due-today pending count on the notification, and Open plus Unread count for Inbox. The notification count and its destination list include all due pending activities, including general activities, regardless of Pipeline filters (C12). |
| FR-NAV-05 | Provide form save/cancel, inline validation feedback, success/error notifications and confirmation dialogs for destructive actions. Warn before discarding unsaved edits (C25). |

### Overview

Sources: [PDF p. 2](./references/old/relay-crm-documentation.pdf#page=2), [shared indicators](./references/old/relay-crm.html#L63), [Overview](./references/old/relay-crm.html#L85).

| ID | Required behavior |
|---|---|
| FR-OV-01 | Show open value, weighted forecast, open deal count, due activity count, stage values for New, Qualified, Proposal and Won, won value and win rate. |
| FR-OV-02 | Show up to five pending activities due today or earlier, earliest first, and up to four highest-value open opportunities. Allow activity editing, opportunity inspection and navigation to Pipeline, Activities and Reports. |

### Leads

Sources: [PDF pp. 2, 4](./references/old/relay-crm-documentation.pdf#page=2), [list and KPIs](./references/old/relay-crm.html#L80), [forms and conversion](./references/old/relay-crm.html#L110), [status actions](./references/old/relay-crm.html#L142).

| ID | Required behavior |
|---|---|
| FR-LEAD-01 | List, search, sort and filter by status and salesperson. Show New, Qualified and Converted counts, active lead value, individual scores and lead details. |
| FR-LEAD-02 | Create and edit eligible leads with title, contact, source, salesperson, status, priority, potential value in the dataset currency and qualification notes. Support qualification, confirmed archiving and restoration. |
| FR-LEAD-03 | Offer conversion only for Qualified leads. Review title, salesperson, expected value and expected closing date before confirming. Open the resulting opportunity in Pipeline and retain a link from the historical lead. |

### Pipeline

Sources: [PDF pp. 2, 4](./references/old/relay-crm-documentation.pdf#page=4), [board and list](./references/old/relay-crm.html#L75), [drag and drop](./references/old/relay-crm.html#L92), [forms, stages and details](./references/old/relay-crm.html#L113).

| ID | Required behavior |
|---|---|
| FR-PIPE-01 | Provide Kanban and sortable list views, search, stage and owner filters, and open value, weighted forecast, open count and a due activity count limited to activities linked to matching opportunities (BR-17). Show all five stages by default, including Lost. Display counts and value totals per visible lane (C09). |
| FR-PIPE-02 | Show title, company, expected value, probability bar and percentage, owner avatar, expected close, priority and earliest pending activity on each card. Indicate overdue work or no planned activity. |
| FR-PIPE-03 | Create opportunities directly, from a contact, through conversion or from a non-Lost lane. Edit title, contact, owner, stage, probability, value, expected close, priority, source, notes and applicable loss reason. |
| FR-PIPE-04 | Apply the same stage rules through drag and drop, detail actions and editing. Provide loss-reason entry, closing, reopening and guarded deletion. |
| FR-PIPE-05 | In details, show opportunity information, notes, linked tasks, communications and newest-first stage history. Allow scheduling, editing and completing activities, logging a note and opening communications. |

### Contacts

Sources: [PDF p. 2](./references/old/relay-crm-documentation.pdf#page=2), [contact list](./references/old/relay-crm.html#L81), [contact forms and links](./references/old/relay-crm.html#L108).

| ID | Required behavior |
|---|---|
| FR-CON-01 | Search, sort, create, view, edit and conditionally delete contacts. Maintain company, contact name, email, phone, industry, notes and creation date. Show opportunity counts. |
| FR-CON-02 | List and open related leads and opportunities. Start either creation form with the current contact selected. Company information belongs to the contact, not a separate company screen. |

### Activities

Sources: [PDF p. 2](./references/old/relay-crm-documentation.pdf#page=2), [activity list](./references/old/relay-crm.html#L82), [form](./references/old/relay-crm.html#L117), [completion and reopening](./references/old/relay-crm.html#L146).

| ID | Required behavior |
|---|---|
| FR-ACT-01 | Schedule and edit a Call, Email, Meeting or Task with title, due date, notes, optional salesperson and optional opportunity. Default new work to Pending and tomorrow. Support general activities and navigation to linked opportunities. |
| FR-ACT-02 | Default to pending work ordered by due date. Search, sort and filter by owner and status, including calculated date categories. Show pending, overdue, due-today and completed counts. |
| FR-ACT-03 | Mark Done, reopen or delete with deletion confirmation. Update linked opportunity views, workload indicators and notification counts. |

### Sales teams

Sources: [PDF p. 3](./references/old/relay-crm-documentation.pdf#page=3), [salesperson cards](./references/old/relay-crm.html#L86), [form](./references/old/relay-crm.html#L118), [pipeline shortcut](./references/old/relay-crm.html#L149).

| ID | Required behavior |
|---|---|
| FR-TEAM-01 | Search, add and edit salespeople. Show cards with name, email, team, role, open deal count and open value. Team is a label; salespeople are not login accounts. |
| FR-TEAM-02 | Open the selected salesperson's pipeline with both Won and Lost excluded (C11). |

### Reports

Sources: [PDF p. 3](./references/old/relay-crm-documentation.pdf#page=3), [reports](./references/old/relay-crm.html#L87), [CSV export](./references/old/relay-crm.html#L134).

| ID | Required behavior |
|---|---|
| FR-REP-01 | Filter by salesperson. Show open value, weighted forecast, won value, win rate, weighted forecast by expected closing month and counts for all five stages. |
| FR-REP-02 | Show salesperson, team, open count, open value, forecast, won value and win rate. Include an Unassigned row so unowned opportunities are represented (C15). |
| FR-REP-03 | Export selected opportunity records to CSV in this order: `Opportunity`, `Company`, `Owner`, `Stage`, `Value PHP`, `Probability`, `Weighted PHP`, `Close date`. For a USD dataset use `Value USD` and `Weighted USD` in the same positions. Write monetary cells as exact decimals with two digits after the decimal point, no currency symbol or grouping separators. Use BR-15 for open rows (including `0.00` when the rounded weight is zero); leave the weighted cell blank for selected Won and Lost rows (C13). |

### Inbox

Sources: [PDF pp. 3, 5](./references/old/relay-crm-documentation.pdf#page=3), [Inbox](./references/old/relay-crm.html#L88), [communication forms](./references/old/relay-crm.html#L119), [handoff](./references/old/relay-crm.html#L130).

| ID | Required behavior |
|---|---|
| FR-IN-01 | Show communications newest first. Search, filter by type, open details and delete with confirmation. Log Email, Note, Call or Inquiry with optional contact and opportunity links. |
| FR-IN-02 | Show Handoff records created through the assistant. Allow review and resolution of Open requests. Update read state and Inbox counts when applicable. |

### Settings

Sources: [PDF p. 3](./references/old/relay-crm-documentation.pdf#page=3), [settings panel](./references/old/relay-crm.html#L89), [export and reset](./references/old/relay-crm.html#L152).

| ID | Required behavior |
|---|---|
| FR-SET-01 | Save workspace preferences explicitly. Show local persistence status, CRM-only scope, simulation limitations and the ten most recent audit entries. See SET-01 and AUD-01 below. |
| FR-SET-02 | Export the full local dataset as JSON, including currency and demo grants. After explicit reset confirmation, replace records, preferences, grants, audit and assistant history with the fictional starting state in the configured default currency. Cancelling preserves existing data and currency. No currency switch, import or restore action (C16, C35). |

Approved Settings increment:

| ID | Acceptance criteria |
| --- | --- |
| SET-01 | Casey and the signed-out workspace can explicitly save Board/List, automatic stage probability and Assistant availability. Invalid and unchanged submissions do not write or add audit entries. Pipeline uses the saved default on entry and reload; its in-page view switch is temporary. The Assistant is available only when enabled and signed out. Disabling closes it without losing mode or conversation. |
| SET-02 | Show read-only dataset currency and persistence status. Keep backup and confirmed reset for Casey and the signed-out workspace. Other personas see read-only Settings without audit, backup or reset. No preference or grant change relabels or converts a dataset. |
| AUD-01 | Show up to ten recent entries with Time, Actor, Action, Record and Details. Preserve legacy details and mark missing metadata unavailable. Keep existing event coverage, capture current actor on new entries, and keep the latest 100. |
| GR-01 | Casey alone can open Role grants under Settings, and is always enabled and cannot be revoked. The table lists all five fixed personas, with name, role, unchanged scope, status and action. Return to Settings after direct or history entry without Casey, refresh, logout or a successful switch away. |
| GR-02 | Confirm changes for a named persona. Revoke and re-enable control both selectors, which reject stale selections. No-op, cancelled, unauthorized and invalid requests do not change grants, audit or records. |
| DATA-01 | Read valid legacy PHP and USD snapshots without writing. Default only absent fields, preserve saved records and history, and write each change with its audit row once. If a write fails, keep both in memory and in backup, with session-only feedback. Preserve the prototype key and the confirmed reset recovery workflow. |
| UX-01 | Provide accessible action names, visible focus and text status. Return focus to the grant row action after confirmation or cancellation and to User grants after Back to settings. Tables scroll locally at narrow widths. |

### Hybrid AI Assistant

Sources: [PDF pp. 3, 5](./references/old/relay-crm-documentation.pdf#page=5), [modes and conversation](./references/old/relay-crm.html#L121), [local responses and actions](./references/old/relay-crm.html#L126), [keyboard controls](./references/old/relay-crm.html#L164).

| ID | Required behavior |
|---|---|
| FR-AI-01 | Provide a global collapsible assistant with mode selection, conversation history, suggested actions, message input and a handoff shortcut. Enter submits; Shift+Enter inserts a line break. |
| FR-AI-02 | AI Assist accepts free text. Use local intent matching, data lookups and templates for pipeline summaries, forecasts, due work, ranked active leads, company-based opportunity details and editable follow-up drafts (C27). |
| FR-AI-03 | Guided mode offers predefined actions for creating contacts and leads, scheduling activities and navigating to related screens. Reuse the CRM forms and validation rules (C27). |
| FR-AI-04 | Human mode prepares a local handoff for review with subject, salesperson selection and details. On confirmation create an Open Inbox entry. Do not contact a person or external service. |
| FR-AI-05 | Ask the user to select an opportunity when several match. Exclude closed opportunities from generic follow-up suggestions unless explicitly selected. Review and edit drafts before logging simulated email (C28–C29). |

## 4. Business rules and validations

### Record integrity and lifecycle

Sources: [PDF pp. 2–4](./references/old/relay-crm-documentation.pdf#page=2), [enumerations and defaults](./references/old/relay-crm.html#L30), [derived status and score](./references/old/relay-crm.html#L46), [record operations](./references/old/relay-crm.html#L108), [deletion guards](./references/old/relay-crm.html#L136), [analysis §7](./requirements-analysis.md#7-domain-entities-relationships-and-dependencies).

| ID | Rule |
|---|---|
| BR-01 | Each lead and opportunity references one existing contact. A contact can have multiple leads and opportunities. Leads and opportunities may be unassigned (C07). Source choices: Website, Email, Referral, Chat, Manual, Phone. Priorities: Low, Medium, High. |
| BR-02 | Lead statuses are New, Contacted, Qualified, Converted and Archived. Allow New → Qualified without Contacted. Restore Archived to New before requalification; editing must not bypass restoration. Reserve Converted for conversion (C17–C18). |
| BR-03 | Start lead scoring at 20. Add 15 for contact email, 10 for phone, 15 for positive value, 15 for High or 8 for Medium priority, and 10 for Contacted or 20 for Qualified/Converted. Other contributions are zero. Retain the cap of 99 and display out of 100; the achievable maximum is 95 (C14). |
| BR-04 | Recheck Qualified status at confirmation. Create exactly one linked Qualified opportunity at 45%. Copy contact, priority, source and notes. Prefill editable title, value and salesperson from the lead; default expected close to 30 days from today. Allow reassignment during conversion (C03). |
| BR-05 | Mark the lead Converted, store the opportunity link and make the lead read-only. Preserve its original contact even if the opportunity changes contact. Do not rewrite historical communications on reassignment (C04–C05, C22). |
| BR-06 | Allow flexible movement between stages. Defaults: New 15%, Qualified 45%, Proposal 75%, Won 100%, Lost 0%. With automatic probability enabled, apply the destination default on stage changes. When disabled, retain probability for open-to-open moves unless manually adjusted (C01). |
| BR-07 | Won and Lost always force 100% and 0% respectively and record actual closure date separately from expected close. Require a reason for Lost. Record creation/conversion and stage changes in dated history. Warn if pending activities exist on closure and leave them pending (C21). |
| BR-08 | Reopening by any method clears closure date and current loss reason and sets the destination stage default regardless of automatic probability. Allow manual adjustment afterward (C02). |
| BR-09 | Block contact deletion if any lead, opportunity or communication references it. Block opportunity deletion if any activity, communication or converted lead references it, including completed work. Confirm eligible deletions; do not cascade (C06). |
| BR-10 | Classify Pending activities by local date: before today = Overdue, today = Due today, later = Upcoming. Done records have a completion date and do not count as pending or due. Reopening clears completion date. Recalculate on date change and focus return (C20, C26). |
| BR-11 | A selected opportunity supplies the contact when logging a communication. Email is Simulated sent; notes, calls and manually added inquiries are Logged. Simulated incoming inquiries may be Unread; opening one marks it Read (C22, C30). |
| BR-12 | Store handoff ownership by salesperson ID and keep the display name in the historical message. The only handoff transition is Open → Resolved (C08, C32). |
| BR-13 | Assistant insights are read-only. Save CRM records only after form confirmation and validation. Cancelling leaves CRM records unchanged; conversation history is separate. |

### Calculations and display

Sources: [PDF pp. 2–3](./references/old/relay-crm-documentation.pdf#page=3), [calculations](./references/old/relay-crm.html#L46), [lead totals](./references/old/relay-crm.html#L80), [dashboard and reports](./references/old/relay-crm.html#L85), [CSV](./references/old/relay-crm.html#L135).

| ID | Rule |
|---|---|
| BR-14 | Recalculate indicators from current records under the active filters. An open opportunity is New, Qualified or Proposal. Open count and value exclude Won and Lost even when both appear on the board (C09–C10). |
| BR-15 | For each matching open opportunity, multiply its expected value in integer minor units by its integer probability percentage, divide by 100 and round half-up to the nearest whole minor unit (a remainder of 50 or more rounds up). Sum the rounded amounts exactly, never the unrounded products. Reuse the same amounts for Overview, Pipeline, Reports, assistant summaries and CSV rows. Group monthly amounts by expected closing month (C13, C16). |
| BR-16 | Won value = sum of Won estimates. Win rate = Won count ÷ (Won count + Lost count) × 100, rounded to a whole percent. Show a dash when there are no closed opportunities. |
| BR-17 | Active lead value excludes Converted and Archived. Due work means Pending and due today or earlier. The Pipeline KPI counts each such activity linked to an opportunity matching the active search, stage and owner filters. Exclude unlinked activities even without filters. Do not impose an extra open-stage filter. Global notifications count all due work independently of Pipeline filters (C10, C12). |
| BR-18 | Use a single currency per dataset. Application configuration defaults to PHP and also supports USD for new datasets. The stored currency is authoritative for all monetary forms, values, estimates and totals. Store individual amounts as integer minor units; display two decimals and identify the dataset currency. VAL-04 limits individual inputs, not aggregate totals. No per-record currency, mixed-currency totals, exchange rates or conversion (C16, C24). |

### Form validation

Sources: [PDF pp. 2–3, 5](./references/old/relay-crm-documentation.pdf#page=5), [field constraints](./references/old/relay-crm.html#L94), [record forms](./references/old/relay-crm.html#L108), [handoff form](./references/old/relay-crm.html#L130), [submission](./references/old/relay-crm.html#L155).

| ID | Validation |
|---|---|
| VAL-01 | Trim submitted text. Reject blank required fields, show validation feedback and do not save invalid records. Warn before discarding modified, unsaved forms (C25). |
| VAL-02 | Require company and name for contacts. Email is optional; when present require valid format and case-insensitive uniqueness among other contacts. Phone is optional; validate permissively for international formats, not a single country (C23). |
| VAL-03 | Require salesperson full name, valid email unique among other salespeople ignoring case, and team. Roles: Sales Representative or Sales Manager. |
| VAL-04 | Require a lead or opportunity title, an existing contact and a finite decimal amount in the dataset currency. Conversion requires an opportunity title, value and expected close date. Parse decimal input directly to minor units; accept `0.00`–`999,999,999.99` inclusive, with up to two decimal places. Reject excess precision rather than rounding submitted amounts (C24). |
| VAL-05 | Require integer opportunity probability from 0 to 100 and an expected close date. Accept past expected dates and flag them as overdue. Reject Lost without a nonblank reason (C19). |
| VAL-06 | Require activity title and due date. Accept past, present and future dates (C20). |
| VAL-07 | Require a subject and nonblank message for communications, or subject and request details for handoffs. |
| VAL-08 | Maximum characters per field (C24): names, company names and titles **150**; email **254**; phone **32**; subjects **200**; notes, descriptions and messages **5,000**. Apply these limits alongside VAL-01–VAL-07, including existing format, uniqueness, required-field and probability rules. |

## 5. User workflows

Sources: [PDF p. 4: customer journey](./references/old/relay-crm-documentation.pdf#page=4), [PDF p. 5: assistant](./references/old/relay-crm-documentation.pdf#page=5), [HTML actions](./references/old/relay-crm.html#L138), [analysis §5](./requirements-analysis.md#5-user-workflows-and-functional-requirements).

| ID | User journey | Governing requirements |
|---|---|---|
| WF-01 | Create or select a contact → capture a lead → qualify directly or after contact → review conversion → confirm → inspect the linked Qualified opportunity. If deferred by archiving, restore before qualification. | FR-CON-02, FR-LEAD-02, FR-LEAD-03, BR-02, BR-04, BR-05 |
| WF-02 | Select a contact → create an opportunity without a lead → set value, probability, expected close and optional owner → manage stages → log communication and schedule follow-up. | FR-PIPE-03, FR-PIPE-05, BR-01, BR-06 |
| WF-03 | Continue work while open or choose Won/Lost → supply loss reason if applicable → review pending-work warning when applicable → inspect updated totals and history → optionally reopen. | FR-PIPE-04, BR-07, BR-08, BR-14–BR-16 |
| WF-04 | Schedule general or opportunity-linked work → review due notification → open the due list → complete an activity → optionally reopen and recalculate its date category. | FR-NAV-04, FR-ACT-01–FR-ACT-03, BR-10 |
| WF-05 | Open Inbox or opportunity → choose communication type and links → enter subject and body → confirm local logging → open the communication in history. | FR-IN-01, BR-11, VAL-07 |
| WF-06 | Ask for insights or a draft → select a match if needed → review the reply or draft. Alternatively select a Guided action → review the CRM form → cancel or validate and save. | FR-AI-02, FR-AI-03, FR-AI-05, BR-13 |
| WF-07 | Request human assistance → review salesperson, subject and details → confirm → open the local Inbox handoff → resolve it. | FR-AI-04, FR-IN-02, BR-12 |
| WF-08 | Review salesperson open work → open the filtered pipeline. In Reports, select a salesperson → inspect estimates and outcomes → export the selected opportunities. | FR-TEAM-02, FR-REP-01–FR-REP-03 |
| WF-09 | Review persistence status and recent changes → optionally export JSON → request reset → cancel to preserve changes or confirm to restore fictional starting data. | FR-SET-01, FR-SET-02, NFR-06–NFR-08 |

## 6. Frontend non-functional requirements

Sources: [project instructions](../AGENTS.md), [PDF pp. 3, 5](./references/old/relay-crm-documentation.pdf#page=5), [HTML styles and shell](./references/old/relay-crm.html#L7), [seed and persistence](./references/old/relay-crm.html#L32), [audit](./references/old/relay-crm.html#L51), [chat retention](./references/old/relay-crm.html#L124), [analysis §8](./requirements-analysis.md#8-existing-data-persistence-behavior).

| ID | Constraint |
|---|---|
| NFR-01 | Use a client-rendered Angular SPA, strict TypeScript, standalone components, feature-based organization, Angular Router and SCSS. Separate presentation, state, business rules and data access. Use typed domain models and forms; keep mock data outside presentation components. |
| NFR-02 | Support native Windows, VS Code, Node.js and npm development with the project-local Angular CLI and reproducible lockfile-based installations. Do not add Docker or unapproved dependencies or architecture. |
| NFR-03 | Preserve the prototype's Segoe UI/system typography, plum navigation, teal accents, white panels, icons, avatars, badges, progress bars, sticky header/sidebar and dialog-based interactions. Retain horizontal scrolling for tables and boards. |
| NFR-04 | Preserve responsive behavior: compact spacing at ≤1350 px, assistant overlay at ≤1180 px, icon navigation and two-column KPIs at ≤800 px, drawer navigation, single-column forms and full-width assistant at ≤520 px. Open the assistant initially at widths ≥1280 px. |
| NFR-05 | Preserve visible keyboard focus, labeled fields and icon controls, current-page indication, keyboard submission, accessible dialogs and live feedback for errors, notifications and chat. |
| NFR-06 | Persist an explicit `PHP` or `USD` dataset currency with CRM records, stage history, preferences, demo grants, audit entries, assistant mode and conversation under the separate versioned Angular LocalStorage key. A valid original or extended version-1 snapshot retains its stored currency, amounts and history regardless of the configured default. Unknown schemas and missing or unsupported currency follow NFR-07. Leave the prototype key untouched. Support one tab initially (C33, C38). |
| NFR-07 | Seed fictional records with relative dates in the configured default currency on first use. If storage is unavailable, continue in memory and show session-only status. If stored data is invalid, preserve it for recovery, show an error and require confirmation before resetting; do not silently overwrite it (C16, C34). |
| NFR-08 | Retain the latest 100 audit entries and 60 assistant messages. Keep opportunity history with the opportunity. Keep temporary search, filters, sort, in-page board/list changes, active persona and panel visibility out of the persisted CRM dataset (C36). |
| NFR-09 | Keep data and assistant processing local. Use fictional records only, never hardcode secrets, and label simulated behavior accurately. Frontend checks are not production authorization. |
| NFR-10 | Cover delivered functionality with relevant automated tests. Run applicable builds and tests and report actual outcomes. Do not treat the acceptance criteria below as executed results. |

## 7. Acceptance criteria

These are verification scenarios, not test results. Use a fresh fictional dataset on its seed date for AC-01, without active filters. Other scenarios may use controlled fictional records. See [initial data and expected indicators](./requirements-analysis.md#84-initial-fictional-dataset), [HTML seed](./references/old/relay-crm.html#L32) and [recommended coverage](./requirements-analysis.md#12-recommended-automated-test-coverage).

| ID | Given / when | Expected result | Requirements |
|---|---|---|---|
| AC-01 | With no Angular dataset, open Overview under the default PHP configuration, then repeat with no dataset under USD configuration. | Each run seeds 13 contacts, 4 salespeople, 4 leads, 9 opportunities, 9 activities and 3 communications. Show 6 open deals, `111,400.00` open value, `52,700.00` forecast, `49,000.00` won, 67% win rate and 3 due activities. Leads shows `75,500.00` active value. These are fictional amounts in the configured currency, not FX conversions. | OBJ-02, FR-OV-01, FR-LEAD-01, BR-14–BR-18, NFR-07 |
| AC-02 | Start a fresh visit, open Pipeline, navigate to Leads, filter, open and close details, then refresh. | Overview opens first. Pipeline opens in board view with all five lanes. Details use a dialog. Refresh returns to Leads with temporary filters cleared. | FR-NAV-01–FR-NAV-03, FR-PIPE-01 |
| AC-03 | Search and sort a supported table, then enter a search with no matches. Filter by salesperson on each applicable screen. | Case-insensitive results and sort direction update immediately. Empty results show an empty state. KPIs reflect the current selection, not unrelated records. | FR-NAV-03, BR-14, FR-REP-01 |
| AC-04 | Try a blank contact name, a duplicate nonempty email with different capitalization and an empty optional email. Try an international-format phone number. | Reject the first two; accept the latter two with otherwise valid fields. A linked contact cannot be deleted. An unlinked contact can be deleted only after confirmation. | FR-CON-01, BR-09, VAL-01, VAL-02 |
| AC-05 | Create an unassigned High-priority lead with positive value and a contact with email and phone. Archive it, attempt qualification, then restore and qualify directly. | Qualification is blocked while archived. Restoration produces New. Direct qualification succeeds and produces 95/100. | WF-01, BR-01–BR-03, FR-LEAD-02 |
| AC-06 | Convert a Qualified lead, changing the prefilled salesperson. Attempt a second conversion, edit the original lead, change the opportunity contact and try deleting the opportunity. | Exactly one Qualified opportunity at 45% is linked with the chosen owner. The historical lead is read-only, retains its contact and prevents opportunity deletion. | OBJ-01, WF-01, FR-LEAD-03, BR-04, BR-05, BR-09 |
| AC-07 | Create a direct unassigned opportunity with a past expected date. Move it from New to Proposal with automatic probability enabled. Repeat an open-stage move with it disabled. | No lead is needed. The date is flagged overdue. Proposal defaults to 75% when enabled; an open-to-open move preserves a manual probability when disabled. | WF-02, FR-PIPE-03, FR-SET-01, BR-06, VAL-05 |
| AC-08 | Attempt Lost with a blank reason. Then close with a reason and pending work. Separately mark an opportunity Won. | Reject the blank reason. Lost records 0%, Won 100%; both record a closure date and history. Pending work causes a warning and remains pending. Neither outcome creates an ERP transaction. | WF-03, BR-07, VAL-05, SCP-02 |
| AC-09 | Reopen Won and Lost to Qualified with automatic probability disabled, testing drag, details and edit separately. | Each path resets to 45%, removes current closure information, preserves history and allows a later manual adjustment. | FR-PIPE-04, FR-PIPE-05, BR-08 |
| AC-10 | Schedule pending activities yesterday, today and tomorrow. Click the notification, complete today's task, reopen it and cross a date boundary or return focus. | Initially the navigation count is 3 and the notification lists only the first 2. Completion removes today's task from pending and due; reopening restores it. Date categories refresh without a manual reload. | WF-04, FR-NAV-04, BR-10, BR-17, VAL-06 |
| AC-11 | Add a salesperson, attempt a duplicate email, then inspect a salesperson with open and closed deals and use their shortcut. | Reject the duplicate. The card totals and opened pipeline include only that person's open deals. | FR-TEAM-01, FR-TEAM-02, VAL-03 |
| AC-12 | In PHP, report on an open `100.50` deal at 50%, an open zero-value deal, one Won and one Lost. Include an unowned record in the all-owner view. Filter and export; repeat under USD. | Open forecast is `50.25` in the dataset currency and win rate is 50% before filtering. Unassigned is represented. CSV matches the selection and FR-REP-03 headers and amount format. The open weights are `50.25` and `0.00`; selected closed rows have blank weights. With no closed deals, win rate shows a dash. | WF-08, FR-REP-01–FR-REP-03, BR-14–BR-18 |
| AC-13 | Log a note against an opportunity, then change its contact. Log a manual inquiry and open an incoming Unread inquiry. | The note retains its original contact. Manual inquiry is Logged. Incoming inquiry becomes Read and the Inbox badge updates. | WF-05, FR-IN-01, BR-05, BR-11, VAL-07 |
| AC-14 | Request a generic draft with closed deals present, then ask about a company with multiple matches. Cancel the draft; try a Guided form. | Generic suggestions omit closed deals. Ambiguity prompts selection. Cancellation creates no communication. Guided actions open reviewable forms; confirmed email is logged locally only. | OBJ-03, WF-06, FR-AI-01–FR-AI-05, BR-13, SCP-03 |
| AC-15 | Confirm a human request, rename its salesperson and resolve the request in Inbox. | The handoff retains the salesperson ID and original displayed name. Open changes to Resolved. No person is notified; no reassignment or reopening is offered. | WF-07, FR-IN-02, BR-12, SCP-04 |
| AC-16 | Submit negative values, a fractional or out-of-range probability, missing required data or whitespace-only subjects. Try to discard unsaved edits. | Invalid submissions show feedback and save nothing. Discarding modified data triggers a warning. Zero monetary value is allowed. See AC-23 and AC-24 for the approved boundaries. | FR-NAV-05, VAL-01–VAL-08 |
| AC-17 | Load a fictional current-format snapshot with explicit `USD` while PHP is configured. Change records, preferences and chat; reload and export JSON. Cancel reset, then confirm reset. | Initial load does not write to storage. Reload preserves USD, existing amounts and history, and the saved edits. The full JSON backup identifies USD. Reload, export and reset cancellation do not write to storage. Confirmed reset seeds PHP fictional defaults with initial chat and empty audit history. The prototype key is unchanged. | BR-18, WF-09, FR-SET-01, FR-SET-02, NFR-06–NFR-08 |
| AC-18 | Test unavailable storage separately from invalid stored Angular data, including an unsupported currency, a snapshot with only its currency removed from a valid current fixture, and an unknown schema. Cancel reset, then confirm reset for invalid data. | Unavailable storage shows a session-only warning and permits in-memory use. Invalid data shows an error; do not infer currency, seed, or overwrite. The raw value remains unchanged and no storage mutation occurs before confirmed reset, including on ordinary save attempts or reset cancellation. Confirmed reset seeds the configured fictional defaults without touching the prototype key. | NFR-06, NFR-07, FR-SET-02 |
| AC-19 | Review desktop, tablet and phone widths, keyboard focus, board/list switching, linked dialogs and assistant input. | Layout follows the specified breakpoints. Wide tables and lanes remain scrollable. Focus and labels are available. Enter sends and Shift+Enter adds a line break. | FR-NAV-01, FR-PIPE-01, FR-PIPE-02, FR-AI-01, NFR-03–NFR-05 |
| AC-20 | Review the delivered frontend and run applicable build and test commands in the approved environment. | The SPA works with fictional data without backend or external assistant services. Technical constraints are met and actual verification outcomes are recorded. | SCP-01, SCP-03, SCP-05, NFR-01, NFR-02, NFR-09, NFR-10 |
| AC-21 | Inspect Overview with more than five due activities and four open deals. Open a related contact, opportunity and task. Try deleting an opportunity linked only to a completed activity or communication. | Overview limits and orders both lists as specified. Related records open correctly. Either link blocks deletion even without a converted lead. | FR-OV-02, FR-CON-02, FR-PIPE-05, BR-09 |
| AC-22 | Exceed 100 audit entries and 60 assistant messages, then reload with storage available. | The latest 100 audit entries and 60 messages remain. Settings shows the latest 10 audit entries. | FR-SET-01, NFR-08 |
| AC-23 | For each text category in VAL-08, submit otherwise valid values at its maximum and one character over: 150/151, 254/255, 32/33, 200/201 and 5,000/5,001 respectively. | Accept each maximum. Reject each over-limit value with feedback and no save. Optional fields remain optional and format checks still apply. | VAL-01–VAL-03, VAL-07, VAL-08 |
| AC-24 | In PHP and USD lead, opportunity and conversion forms, enter `0.00`, `1.2` and `999,999,999.99`. Try `-0.01`, `1,000,000,000.00` and `1.001`. | Label amounts with the dataset currency. Store valid inputs as 0, 120 and 99,999,999,999 minor units and display two decimals. Reject all three invalid inputs. Probability still requires an integer from 0 to 100 inclusive. | BR-18, VAL-04, VAL-05 |
| AC-25 | Use two open opportunities of `0.01` at 50% each and a third of `0.01` at 49%, all in one month. Compare the same records across views, assistant summaries and CSV. | Weighted rows are `0.01`, `0.01` and `0.00`. Overview, Pipeline, Reports (including monthly and salesperson totals), the assistant forecast and the sum of CSV weighted amounts agree at `0.02`, not `0.01`, in the dataset currency. | BR-15, BR-18, FR-REP-01–FR-REP-03, FR-AI-02 |
| AC-26 | Create two pending activities (overdue and due today) linked to a matching opportunity, one due today on another opportunity and one overdue general activity. Add a Done and a future activity to the first. Filter Pipeline to the first opportunity, then to no matches, then clear filters. | Pipeline counts 2, 0 and 3 respectively. The global notification and its destination consistently cover all 4 due pending activities. Neither the completed nor future activity contributes. | FR-NAV-04, FR-PIPE-01, BR-10, BR-14, BR-17 |

## 8. Resolved questions and approval boundary

All three MVP questions are resolved. The original question ID is retained for traceability.

| ID | Question | Approved resolution |
|---|---|---|
| OQ-01 | C24: monetary and text limits | Resolved in VAL-04 and VAL-08; covered by scenarios AC-23 and AC-24. |
| OQ-02 | When is weighted forecast rounded? | Round each open opportunity half-up to a whole minor unit before summing (BR-15, AC-25). |
| OQ-03 | Which activities contribute to the Pipeline KPI? | Only due pending activities linked to matching opportunities. Global notifications remain independent (BR-17, AC-26). |

C31, C32, C35, C37 and C38 are deliberate deferrals, not unresolved feature requests. Architecture approval does not authorize implementation.
