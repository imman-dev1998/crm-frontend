# M11 — MVP verification

**QA outcome: Pass (26/26 criteria). Human acceptance recorded on 2026-12-29.**

Tested on December 29, 2026, from clean local `main` at `c24e4e57a04c09e143c245ef8e81fec728def373`. Environment: Windows x64 (NT 10.0.26300), Node.js 26.14.0, host npm 11.21.3, Angular CLI 22.3.2, Angular 22.3.4, Vitest 5.1.2, Playwright 1.66.1, Chromium 161.0.8219.4, and axe-core 4.11.1. Browser sessions used isolated fictional data. Seed-date assertions used January 15, 2026. No application code, tests, dependency manifests, lockfile, or original references changed.

## Executed checks

| Check | Actual result |
|---|---|
| `npm.cmd ci --no-audit --no-fund` | Exit 0; 298 packages installed in an isolated archive of the exact revision. No dependency update. |
| `npm.cmd run build -- --configuration production` | Exit 0 in both the checkout and the clean-install copy; same main and stylesheet hashes, eight lazy secondary pages, and 687.10 kB initial (162.07 kB estimated transfer). One non-blocking initial-bundle warning (500 kB warning threshold; below the 1 MB error threshold). |
| `npm.cmd test -- --watch=false` | Exit 0; **127/127** passed across 14 Vitest/TestBed files. |
| `npm.cmd run test:e2e -- --workers=1 --retries=0 --reporter=list` | Exit 0; **85/85** Chromium workflows passed in 3.7 minutes. `CRM_AXE_PATH` was set to the local axe-core 4.11.1 bundle; no violations in the configured scans. This is not a full WCAG audit. |
| Supplemental Chromium checks on production assets | Passed: loopback-only static serving, all nine routes, CSV export, simulated assistant forecast and reload, Activity owner filtering, contact/communication text boundaries, PHP/USD form labels, phone form layout and keyboard checks. No off-origin HTTP(S) attempts, API fetch/XHR calls, or uncaught page errors in these probes; off-origin HTTP(S) was blocked. The assistant suite independently asserted zero outbound HTTP(S) requests during its workflow tests. |

The initial restricted-account install hit registry `EACCES`, and restricted Angular runs could not read ancestor directories. The successful runs above used the authorized Windows environment; these were runner issues, not application defects. A first custom network probe also counted Chromium's internal PDF viewer assets as off-origin; the corrected HTTP(S) check passed.

## Acceptance outcomes

Expected results are from the [approved criteria](./requirements.md#7-acceptance-criteria), with the [M11 plan](./development-plan.md#m11--mvp-verification-and-handoff) and [approved decisions](./decisions.md) controlling differences from the prototype.

| ID | Result | Evidence |
|---|---|---|
| AC-01 | Pass | [Fresh PHP and configured-USD TestBed runs](../src/app/features/overview/overview-page/overview-page.spec.ts) created 13 contacts, 4 salespeople, 4 leads, 9 opportunities, 9 activities, and 3 communications. Overview showed 6 open, 111,400.00 open, 52,700.00 forecast, 49,000.00 won, 67% win rate, and 3 due. [Fresh PHP Chromium](../e2e/reporting.spec.ts#L95) agreed. The production browser also showed 75,500.00 active Leads value with both PHP and an explicit USD snapshot, without FX conversion. |
| AC-02 | Pass | [Pipeline-to-Leads flow](../e2e/sales-pipeline.spec.ts#L36) started with five lanes, opened and closed the filtered Lead by keyboard, then retained Leads and cleared the filter on reload. |
| AC-03 | Pass | [Pipeline and Leads](../e2e/sales-pipeline.spec.ts#L36), [Contacts](../e2e/records.spec.ts#L3), and [Reports owner selection](../e2e/reporting.spec.ts#L117) covered search/sort/empty and applicable selection totals; the [team shortcut](../e2e/sales-pipeline.spec.ts#L427) applied Pipeline owner and open-stage filters. Production Activities filtered to Jamie Lee's two tasks: pending 2, overdue 1, today 0, completed 0. |
| AC-04 | Pass | [Contacts](../e2e/records.spec.ts) rejected blank name and case-variant duplicate email, accepted blank optional email and an international phone, blocked linked deletion, and required confirmation for unlinked removal. |
| AC-05 | Pass | [Lead lifecycle](../e2e/sales-pipeline.spec.ts#L150) blocked archived qualification, restored the lead for direct qualification, and showed 95/100 for the unassigned High-priority lead. |
| AC-06 | Pass | [Conversion](../e2e/sales-pipeline.spec.ts#L150) created one Qualified deal at 45%, with the chosen owner. The historical lead could not be edited or reconverted, kept its original contact after the deal contact changed, and blocked deal deletion. |
| AC-07 | Pass | [Direct opportunity and transitions](../e2e/sales-pipeline.spec.ts#L302) worked with no lead or owner, flagged the past date, and defaulted Proposal to 75%. [Auto-off move](../e2e/sales-pipeline.spec.ts#L366) preserved the manual probability; [Settings](../e2e/settings.spec.ts#L89) persisted the preference. |
| AC-08 | Pass | [Closure and linked work](../e2e/sales-pipeline.spec.ts#L302) rejected a blank loss reason, recorded Lost at 0% and Won at 100% with closure history, and warned without completing pending work. Outcomes remained CRM records; no ERP transaction. |
| AC-09 | Pass | [Auto-off reopening](../e2e/sales-pipeline.spec.ts#L366) covered Won and Lost across drag, details, and edit. Qualified reset to 45%, current loss/closure fields cleared, history remained, and later manual editing worked. |
| AC-10 | Pass | [Activities](../e2e/activities.spec.ts#L40) showed 3 pending and only 2 due in the notification; completion, reopening and date refresh behaved as specified. |
| AC-11 | Pass | [Sales teams](../e2e/records.spec.ts#L57) accepted a new salesperson and rejected duplicate email; [Pipeline shortcut](../e2e/sales-pipeline.spec.ts#L427) showed only that salesperson's open deals, matching the card totals. |
| AC-12 | Pass | [Reports/CSV](../e2e/reporting.spec.ts#L117) reconciled PHP and USD owner selection, Unassigned, currency-coded headers, 50.25 and 0.00 open weights, blank closed weights, and 50% or a dash for win rate as applicable. |
| AC-13 | Pass | [Inbox](../e2e/inbox.spec.ts) retained the note's original contact after an opportunity contact change, saved a manual inquiry as Logged, and marked the incoming inquiry Read with a badge update. |
| AC-14 | Pass | [Assistant](../e2e/assistant.spec.ts) excluded closed deals from generic draft suggestions, asked for a choice on ambiguity, wrote no communication on cancel, reopened existing Guided forms, and logged a confirmed email only locally. |
| AC-15 | Pass | [Handoff](../e2e/assistant.spec.ts#L278) moved from the assistant through Inbox to Resolved, retained original salesperson ID/name after rename, and offered neither reassignment nor reopening. No external notification or request was observed. |
| AC-16 | Pass | [Sales form](../src/app/shared/sales-record-form.spec.ts), [Pipeline](../e2e/sales-pipeline.spec.ts#L302), [Inbox](../e2e/inbox.spec.ts#L219), and [record draft](../e2e/records.spec.ts) checks verified invalid input did not save, zero was accepted, and discard/reload prompted before losing edits. |
| AC-17 | Pass | [Settings](../e2e/settings.spec.ts#L137) and [assistant persistence](../e2e/assistant.spec.ts#L329) verified a current-format USD snapshot under PHP default, preservation of amounts, history and edits, complete USD backup, no load/reload/export/cancel writes on the instrumented path, and confirmed PHP reset with initial chat and empty audit. Prototype storage was unchanged. |
| AC-18 | Pass | [Recovery cases](../e2e/settings.spec.ts#L198) covered unavailable reads and writes, session-only edits, and malformed JSON, missing currency, unsupported currency, and unknown schema. Invalid raw data stayed unchanged until successful confirmed reset; failed recovery did not overwrite it. |
| AC-19 | Pass | [Shell breakpoints](../e2e/workspace.spec.ts#L108), [mobile Board/List](../e2e/sales-pipeline.spec.ts#L444), [linked dialogs and KPI layouts](../e2e/reporting.spec.ts), and [assistant keyboard](../e2e/assistant.spec.ts#L372) passed. Independent production screenshots and keyboard checks are summarized below. |
| AC-20 | Pass | Clean lockfile install, production build, both suites and the production network check passed. Verified fictional data, separate browser storage, client-side routing, and no backend or live assistant dependency. |
| AC-21 | Pass | [Overview](../e2e/reporting.spec.ts#L241) limited and ordered both lists and opened related records. A [completed activity](../e2e/activities.spec.ts#L155) or a [communication alone](../e2e/inbox.spec.ts#L43) blocked opportunity deletion independently of any converted lead. |
| AC-22 | Pass | [Settings retention](../e2e/settings.spec.ts#L137) and [chat overflow](../e2e/assistant.spec.ts#L329) retained the newest 100 audit entries and 60 messages; Settings displayed the latest 10 audit entries. |
| AC-23 | Pass | [Shared rules](../src/app/domain/crm-rules.spec.ts#L78) passed 150/151, 254/255, 32/33, 200/201, and 5,000/5,001. Production dialogs saved the exact maxima and rejected the over-limit Contact fields without changing storage; [Inbox](../e2e/inbox.spec.ts#L219) rejected 201/5,001 with feedback and no communication saved. |
| AC-24 | Pass | [Lead, opportunity, and conversion forms](../src/app/shared/sales-record-form.spec.ts) passed the PHP/USD matrix: stored 0, 120, and 99,999,999,999 minor units, rejected negative, over-max, and third-decimal values without saving. Browser checks confirmed all six currency labels; [domain](../src/app/domain/crm-rules.spec.ts) and Pipeline checks covered two-decimal formatting and the integer probability constraint. |
| AC-25 | Pass | [PHP and USD reconciliation](../e2e/reporting.spec.ts#L196) agreed at 0.02 across Overview, Pipeline, Reports (including monthly and salesperson totals), and the assistant. CSV weights 0.01, 0.01 and 0.00 summed to 0.02. |
| AC-26 | Pass | [Filtered due counts](../e2e/activities.spec.ts#L124) were 2, 0, and 3; the global notification and its destination consistently counted 4, excluding completed and future activities. |

## Responsive, keyboard, and reference comparison

- Visually inspected paired [HTML prototype](./references/old/relay-crm.html) and production Pipeline screenshots at 1440, 768 and 390 px. Desktop assistant placement, tablet icon rail and two-column KPIs, phone drawer control and scrollable lanes matched the approved layout behavior; neither version had document-level horizontal overflow at these widths. The prototype was switched to **All stages** for this comparison because its default differs from the approved MVP. Compared the sales lifecycle, module responsibilities, and simulated hybrid assistant workflow with the [functional reference](./references/old/relay-crm-documentation.pdf). PHP currency labels, route retention, and the [approved SALES style](./references/old/sales-design-system.md#approved-crm-baseline) take precedence over the corresponding prototype behavior or presentation.
- Chromium exercised shell boundaries from 320 to 1920 px, including 520/521, 800/801, 1180/1181, 1279/1280 and 1350/1351. Independent production keyboard checks at 390 px covered Tab/Enter into the drawer, Escape focus restoration, keyboard view switching and Right Arrow scrolling in the list. The phone Activity form had one grid column. The suite also exercised visible focus and restoration in linked dialogs, a keyboard stage alternative, and Enter/Shift+Enter in the assistant.

## Readiness

- **Blocking defects:** None found. No failed, blocked or deferred acceptance criteria. Backend integration, live email and external AI were outside M11 scope, not omitted acceptance checks.
- **Optional follow-up:** Investigate the initial-bundle warning and broaden assistive-technology/browser coverage separately. The visual comparison was a responsive spot check, not pixel parity; decorative KPI icons and card detailing vary from the prototype.
- **Acceptance:** The project owner accepted M11 at `c24e4e5` on 2026-12-29. M11 is Complete.
