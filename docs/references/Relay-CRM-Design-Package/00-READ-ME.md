# Relay CRM - ERP-compatible design review package

This is a proposed design baseline for the recreated CRM module. No application code, deployed environment, current repository, real data, API or database was modified. The existing approved CRM frontend is a reference, not authorization for a replacement; transition, role and integration changes remain subject to owner approval.

## Reference reconciliation

| Reference | What was verified | Consequence for the proposed CRM |
|---|---|---|
| User's attached project context and design brief | Full A-F documentation, original visual identity matching Sales/Inventory, PHP/Philippines, CRM-only business scope. | Establish an independent CRM module using the shared compact UI; review before implementation. |
| Existing CRM frontend repository at b102535 (docs/requirements.md, requirements-analysis.md, architecture, ADRs and original five-page CRM prototype documentation) | Nine views and global assistant; qualified-only one-time conversion; lead archive/restore; five pipeline stages; probability defaults; separate actual close and expected close; due activity calculation; guarded deletes; simulated communications/handoffs; deterministic forecast and single dataset currency. | Preserve these approved behaviors. Existing role labels and local simulated sign-in do not establish production authorization. New role scopes and proposed request/synchronization features are separately reviewable. |
| Previously delivered Relay Sales A-F design package and standalone demo | CRM owns contact/opportunity references, Sales owns commercial customer mapping, commercial SKU/pricing, quotes/orders, customer acceptance, billing simulation. Sales and Inventory coordinate allocation only after order confirmation. | CRM can create a traceable, explicitly confirmed quote request (proposed), and read Sales outcomes. Sales performs commercial validation and creation; no automatic won/lost, order, payment or stock update. |
| Attached Inventory A-F package (files named Relay-A-Business(4).pdf through Relay-F-Review(4).pdf) | Inventory owns warehouse stock, reservations, physical movements and inspection. Full-line request after confirmed goods order; dispatch separate from customer receipt; returns not automatic financial reversals; replay-safe event contract. | CRM does not send direct inventory commands; quote/request and order status references are mediated by Sales. |
| Existing shared Sales design tokens and CRM SCSS, prior Sales and Inventory visual documents | Compact plum navigation (#5D4055), plum primary (#75546D), teal accent (#147B75), gray-white surfaces, Segoe UI, responsive tables/dialogs. | Keep a coherent ERP visual identity instead of copying Odoo (or introducing a separate theme). |
| Official Odoo CRM feature and documentation pages | Lead qualification, conversion, pipeline, work scheduling, filters, forecast/report capability; opportunity-to-quotation workflow in Odoo. | Functional inspiration only. Do not import Odoo-specific configurable statuses, marketing automation, merged records, predictive AI, automatic quotation flow, or unverified tax/regulatory requirements. |

Sources: https://www.odoo.com/app/crm (requested functional reference); indexed official feature page https://www.odoo.com/app/crm-features; https://www.odoo.com/documentation/18.0/applications/sales/crm/acquire_leads/convert.html ; https://www.odoo.com/documentation/19.0/applications/sales/crm/performance/win_loss.html ; https://www.odoo.com/documentation/18.0/applications/sales/crm/acquire_leads/send_quotes.html . Odoo official indexed search results checked; no claim of direct site operation. Existing CRM source: https://github.com/imman-dev1998/crm-frontend/blob/b102535fad574fe4e72058f7f5913792aed774a2/docs/requirements.md ; approved decisions and original prototype documentation are local project references. The earlier Sales and Inventory design proposals were approved for fictional local prototype simulations, not for live inter-module implementation.

## Review path

A - Business/system documentation: functional/nonfunctional requirements, role proposals, business rules and acceptance.
B - Technology-neutral architecture, data model, ownership, logical contracts and integration.
C - Workflows, state transitions, validations, approvals and exception recovery.
D - Interface design and design system, plus separate screen atlas with individual PNGs.
E - Optional hybrid assistant, deterministic boundaries, prompts/guardrails and refusal.
F - Traceability, risk and decisions for approval before interactive prototype work.

No live identity provider, schema migration, shared database, backend API, external AI, regulatory compliance or operational integration has been established.

## Shared fictional sample

CRM-C021 Harbor Retail (Jane Cruz), L-021 Qualified -> OP-021 Warehouse expansion, Jamie Lee, Qualified 45%, PHP 120,000 estimated, PHP 54,000 weighted.
CRM-C018 Northline Trading OP-018 Proposal 75%, PHP 80,000 estimated, PHP 60,000 weighted.
CRM-C033 Cedar Logistics OP-033 New 15%, PHP 40,000 estimated, PHP 6,000 weighted.
OP-040 Won PHP 50,000; OP-041 Lost PHP 20,000.
Thus open value PHP 240,000; forecast PHP 120,000; three open deals; Won estimate PHP 50,000; win rate 50%. Three due activities globally (two linked, one general); Pipeline due count uses matching linked opportunities only. Example date 31 Dec 2026, with date-controlled calculations in an eventual prototype.

Sales Q-1042/SO-2184 is a separate commercial transaction: one BX-100 Folding crate goods line, 32 x PHP 350 less 5% = PHP 10,640 before tax. Customer receipt of 12 is partial. CRM's estimated opportunity value remains PHP 120,000 even when Sales displays PHP 10,640. Closing CRM Won is a relationship outcome, not a Sales order, receipt, invoice, or cash transaction. No CRM action reserves stock or posts payments.

The new sample fixture is fictional and independent of the existing live CRM demo's actual dataset. Existing approved decisions remain intact unless the owner expressly accepts an updated baseline. All role scope proposals, quote-request contracts and read-only integration details must be reviewed before implementation.
## Design verification

Seven PDFs (102 pages total) and 37 screen PNGs (36 IDs plus loading variant) were generated and rendered. All final PDF pages open and have extracted text; all 37 PNGs passed image integrity checks. Reviewed document contact sheets and representative full-size pages, corrected Pipeline toolbar/glyph artifacts and conversion history, and inspected revised renders. The ZIP contains only final documents, individual PNGs and this README. Design review only, not runtime testing or accessibility certification.
