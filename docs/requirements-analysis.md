# Relay CRM — Functional and Requirements Analysis

**Status:** Requirements analysis approved; [MVP decisions](#9-original-findings-and-approved-mvp-decisions) recorded. Validation limits, forecast rounding and Pipeline activity scope are resolved.

**Target:** Independent Angular Single Page Application (SPA)  
**Scope:** CRM frontend with fictional mock data and simulated assistance  
**Implementation:** Not started

## 1. Reference inspection

All three requested files were successfully inspected.

| Reference | Inspection result |
|---|---|
| [AGENTS.md](../AGENTS.md) | Reviewed development instructions, architecture constraints, scope and approval requirements. |
| [relay-crm.html](./references/old/relay-crm.html) | Inspected HTML structure, CSS, JavaScript, mock data, event handlers, validations, calculations and persistence logic. |
| [relay-crm-documentation.pdf](./references/old/relay-crm-documentation.pdf) | Extracted and reviewed all five pages, including module documentation, business rules and both workflow diagrams' textual content. |

The analysis is based on source inspection and PDF content extraction. Browser-based interaction testing and visual comparison of rendered PDF pages were not performed.

The PDF explicitly identifies the HTML prototype as its implementation reference. It describes Relay CRM, not the complete Odoo application.

### Classification used throughout this report

- **Documented:** Explicitly specified in the PDF or project instructions.
- **Observed:** Behavior implemented in the HTML prototype.
- **Undefined:** A requirement that needs clarification or has inconsistent behavior.
- **Recommended:** A proposed improvement or implementation consideration, not an approved requirement.

---

## 2. Executive summary

Relay CRM is a standalone customer relationship management application focused on the customer acquisition and sales opportunity lifecycle.

Its main purpose is to:

1. Maintain customer information.
2. Capture and qualify leads.
3. Convert qualified leads into opportunities.
4. Manage opportunities through sales stages.
5. Schedule and track follow-up activities.
6. Record customer communications.
7. Assign work to salespeople.
8. Monitor estimated sales performance.
9. Provide simulated contextual assistance.

The application contains:

| Category | Count |
|---|---:|
| Functional modules | 10 |
| Main navigable screens | 9 |
| Assistant operating modes | 3 |
| Opportunity stages | 5 |
| Lead statuses | 5 |
| Primary CRM record types | 6 |
| External service integrations | 0 |

**The existing prototype provides sufficient functional material for an independent Angular SPA.** It does not require a backend to reproduce its current demonstrated behavior.

Section 9 records the agreed changes to prototype behavior and the remaining validation question.

---

## 3. Functional modules and screens

The PDF defines ten functional areas across pages 2–3. All ten are represented in the HTML prototype.

### 3.1 Complete module inventory

| # | Module | Main presentation | Responsibilities |
|---|---|---|---|
| 1 | Overview | Dashboard | CRM performance and work requiring attention |
| 2 | Leads | Data table | Lead management, qualification and conversion |
| 3 | Pipeline | Kanban board / list | Opportunity lifecycle management |
| 4 | Contacts | Data table | Customer and company information |
| 5 | Activities | Data table | Scheduling and follow-up management |
| 6 | Sales teams | Card grid | Salesperson management and assignments |
| 7 | Reports | Dashboard / table | Forecasting and performance analysis |
| 8 | Inbox | Data table | Communication history and handoffs |
| 9 | Settings | Settings panels | Preferences, backup, reset and audit history |
| 10 | AI Assistant | Global side panel | Simulated insights, guided actions and human handoffs |

The original prototype starts on **Pipeline**. The approved application starts on **Overview** (FR-NAV-01).

Source: [Navigation and initial application state](./references/old/relay-crm.html#L44).

### 3.2 Overview

**Documented purpose:** Provide a consolidated view of current CRM work and performance.

#### Screen contents

- Open pipeline value
- Weighted forecast
- Open opportunity count
- Activities due
- Pipeline value by stage
- Activities requiring attention
- Closing performance
- Won opportunity value
- Win rate
- Top open opportunities

#### User interactions

- Open Pipeline.
- Open Reports.
- View pending activities.
- Edit a due activity.
- Open an opportunity's details.

#### Observed behavior

- Displays up to five activities requiring attention.
- Displays the four highest-value open opportunities.
- Stage distribution includes New, Qualified, Proposal and Won, but excludes Lost.

Source: [Overview implementation](./references/old/relay-crm.html#L85).

### 3.3 Leads

**Documented purpose:** Manage potential customers before creating formal opportunities.

#### Screens and dialogs

- Leads list
- New lead
- Edit lead
- Lead details
- Convert to opportunity
- Archive confirmation

#### Functional requirements

- Create and edit leads.
- Associate leads with contacts.
- Assign salespeople.
- Record source, priority, prospective value and notes.
- Search, filter and sort leads.
- Calculate rule-based lead scores.
- Qualify leads.
- Archive and restore leads.
- Convert eligible leads into opportunities.
- Navigate from a converted lead to its opportunity.

#### Lead statuses

| Status | Meaning |
|---|---|
| New | Newly captured lead |
| Contacted | Initial contact established |
| Qualified | Eligible for conversion |
| Converted | Linked opportunity created |
| Archived | Removed from active prospecting |

#### Dashboard indicators

- New leads
- Qualified leads
- Converted leads
- Active lead value

Lead deletion is not implemented.

Source: [Lead forms and conversion](./references/old/relay-crm.html#L110).

### 3.4 Pipeline

**Documented purpose:** Manage sales opportunities, estimated values, probabilities, assignments and outcomes.

This is the application's central operational module.

#### Screens and dialogs

- Pipeline Kanban board
- Pipeline list
- New opportunity
- Edit opportunity
- Opportunity details
- Mark opportunity lost
- Delete opportunity confirmation

#### Opportunity stages

| Stage | Default probability | Classification |
|---|---:|---|
| New | 15% | Open |
| Qualified | 45% | Open |
| Proposal | 75% | Open |
| Won | 100% | Closed |
| Lost | 0% | Closed |

#### Kanban functionality

- Drag opportunities between visible stages.
- Create opportunities from stage columns, except Lost.
- Display opportunity counts and totals per stage.
- Open opportunity details.
- Show the earliest pending linked activity.
- Highlight overdue activities.
- Switch between board and list views.

#### Opportunity card contents

- Opportunity title
- Company
- Expected value
- Probability and progress indicator
- Salesperson avatar
- Expected closing date
- Priority
- Next activity

#### Opportunity detail functionality

- Edit opportunity information.
- Change stage.
- Schedule an activity.
- Log a communication.
- Review notes.
- Review linked activities.
- Complete linked activities.
- Review communications.
- Review stage history.
- Delete eligible opportunities.

#### Filters

- Search
- Board stages
- All stages
- Individual stage
- Salesperson

The default board displays New, Qualified, Proposal and Won. Lost is available through the All stages or Lost filter.

Source: [Pipeline rendering](./references/old/relay-crm.html#L75) and [opportunity lifecycle logic](./references/old/relay-crm.html#L113).

### 3.5 Contacts

**Documented purpose:** Maintain customer and company information shared by CRM records.

#### Screens and dialogs

- Contacts list
- New contact
- Edit contact
- Contact details
- Delete confirmation

#### Functional requirements

- Create, edit, search, sort and view contacts.
- Maintain contact and company information.
- Display the number of associated opportunities.
- Review related leads and opportunities.
- Create a lead directly from a contact.
- Create an opportunity directly from a contact.
- Delete contacts that have no protected relationships.

The prototype stores company information directly inside the contact record. It does not implement a separate company-management module.

### 3.6 Activities

**Documented purpose:** Organize follow-up work and responsible salespeople.

#### Screens and dialogs

- Activities list
- Schedule activity
- Edit activity
- Delete confirmation

#### Activity types

- Call
- Email
- Meeting
- Task

#### Functional requirements

- Schedule and edit activities.
- Assign a salesperson.
- Optionally associate an opportunity.
- Specify a due date.
- Record notes.
- Search, filter and sort.
- Mark activities as completed.
- Reopen completed activities.
- Delete activities.
- Navigate to linked opportunities.

#### Status indicators

- Pending
- Overdue
- Due today
- Upcoming
- Done

The default view displays pending activities, ordered by due date.

There is no calendar screen or actual reminder-delivery service.

### 3.7 Sales teams

**Documented purpose:** Maintain CRM salespeople and provide assignment visibility.

#### Screens and dialogs

- Salesperson card grid
- Add salesperson
- Edit salesperson

#### Functional requirements

- Add and edit salespeople.
- Record name, email, team and role.
- Search by salesperson or team information.
- Display individual open opportunity counts.
- Display individual open pipeline values.
- Open Pipeline filtered by salesperson.

#### Available roles

- Sales Representative
- Sales Manager

Roles are descriptive labels only. They do not grant or restrict access.

The prototype does not provide separate team creation, salesperson deletion or authenticated user management.

### 3.8 Reports

**Documented purpose:** Analyze opportunity estimates and salesperson performance.

#### Screen contents

- Open pipeline value
- Weighted forecast
- Won value
- Win rate
- Weighted forecast by expected closing month
- Opportunity outcomes by stage
- Salesperson performance table

#### Functional requirements

- Filter by salesperson.
- Recalculate indicators based on the selected salesperson.
- Group weighted opportunity values by closing month.
- Compare salesperson performance.
- Export opportunity records to CSV.

#### CSV columns

- Opportunity
- Company
- Owner
- Stage
- Value USD
- Probability
- Weighted USD
- Close date

The exported report is an opportunity-level dataset, not an export of the displayed dashboard layout.

### 3.9 Inbox

**Documented purpose:** Maintain communication history and simulated human-assistance requests.

#### Screens and dialogs

- Communication list
- Log communication
- Communication details
- Human handoff request
- Delete confirmation

#### Communication types and statuses

| Type | Observed status behavior |
|---|---|
| Email | Simulated sent |
| Note | Logged |
| Call | Logged |
| Inquiry | Logged, or Unread/Read in sample records |
| Handoff | Open → Resolved |

#### Functional requirements

- Log communications.
- Optionally link contacts and opportunities.
- Search and filter communications.
- View communication details.
- Automatically mark unread records as read when opened.
- Resolve open handoffs.
- Delete communication records.

No email, telephone call or employee notification is actually sent.

### 3.10 Settings

#### Screen contents

- Automatic stage probability preference
- Local persistence status
- JSON backup export
- Sample data reset
- Application scope information
- Assistant simulation information
- Recent audit history

#### Functional requirements

- Enable or disable automatic stage probability.
- Export the complete local database.
- Reset fictional records after confirmation.
- Display recent changes.
- Inform users when local persistence is unavailable.

JSON import and restoration are not implemented.

### 3.11 Hybrid AI Assistant

The assistant is a global interface available alongside the main application, not a separate navigation destination.

| Mode | Functionality |
|---|---|
| AI Assist | Local CRM insights, forecasts, prioritization and draft generation |
| Guided | Shortcuts to existing CRM forms |
| Human | Simulated assistance request recorded in Inbox |

#### AI Assist capabilities

- Identify overdue and due-today activities.
- Summarize pipeline performance.
- Calculate weighted forecasts.
- Rank active leads.
- Retrieve opportunity information using company-name matching.
- Prepare follow-up email drafts.

#### Guided capabilities

- Create contact.
- Create lead.
- Schedule activity.
- Navigate to activities and related CRM areas.

#### Human capabilities

- Enter assistance request details.
- Select a salesperson.
- Review and confirm a handoff.
- Create an Open Inbox record.
- Resolve the request through Inbox.

#### Interaction behavior

- Switch modes.
- Use suggested action buttons.
- Enter free-text messages.
- Press Enter to submit.
- Use Shift+Enter for multiline input.
- Open and close the assistant panel.
- Persist conversation history.

The assistant uses keyword matching, local data queries and predefined templates. It is not a generative AI integration.

Source: [Assistant implementation](./references/old/relay-crm.html#L121).

---

## 4. UI/UX patterns and reusable components

### 4.1 Application layout

The prototype uses a consistent application shell.

```text
┌──────────────┬──────────────────────────────────────────┐
│              │ Workspace / Current screen     AI  🔔 JL │
│ Relay CRM    ├─────────────────────────────┬────────────┤
│              │                             │            │
│ Overview     │ Page title and actions      │ Assistant  │
│ Leads        │                             │            │
│ Pipeline     │ KPI summary cards           │ Modes      │
│ Contacts     │                             │            │
│ Activities   │ Search and filters          │ Chat       │
│ Sales teams  │                             │            │
│ Reports      │ Main feature content        │ Actions    │
│ Inbox        │                             │            │
│              │                             │ Message    │
│ Settings     │                             │ input      │
└──────────────┴─────────────────────────────┴────────────┘
```

This is a structural representation, not a proposed redesign.

### 4.2 Visual design

**Observed in the HTML stylesheet:**

| Design property | Existing specification |
|---|---|
| Typeface | Segoe UI with system fallback |
| Base font size | 14px |
| Page background | `#f7f7fa` |
| Sidebar | `#45384f` |
| Primary plum | `#695472` |
| Teal accent | `#167e76` |
| Main text | `#2c2938` |
| Error / destructive | `#b23f53` |
| Warning | `#a57123` |
| Desktop sidebar width | 205px |
| Desktop assistant width | 320px |
| Desktop header height | 69px |

Other characteristics include:

- White content panels.
- Rounded corners.
- Subtle borders and shadows.
- Inline SVG icons.
- Colored status badges.
- Initial-based avatars.
- Compact forms and tables.
- Sticky navigation and header.
- Probability progress bars.

### 4.3 Responsive behavior

| Breakpoint | Existing behavior |
|---|---|
| Above 1350px | Full desktop layout |
| ≤1350px | Reduced sidebar, assistant and content spacing |
| ≤1180px | Assistant becomes an overlay |
| ≤800px | Icon-only sidebar, two-column KPI layout, stacked dashboard panels |
| ≤520px | Drawer navigation, single-column forms, full-width assistant |

The assistant initially opens automatically when the viewport width is at least 1280px.

Tables and Kanban boards support horizontal scrolling.

Source: [Responsive styles](./references/old/relay-crm.html#L8).

### 4.4 Reusable component candidates

The following are **recommendations derived from repeated prototype patterns**, not additional functional requirements or an approved component architecture.

| Component candidate | Reused by |
|---|---|
| Application shell | All screens |
| Sidebar navigation | All screens |
| Top bar | All screens |
| Page heading | All modules |
| KPI card | Overview, Leads, Pipeline, Activities, Reports |
| Content panel | Most modules |
| Search field | Record-list screens |
| Filter dropdown | Leads, Pipeline, Activities, Inbox, Reports |
| Data table | Leads, Contacts, Activities, Pipeline, Reports, Inbox |
| Status badge | Leads, Pipeline, Activities, Inbox |
| Priority badge | Leads, Pipeline |
| Avatar | Contacts, Pipeline, Sales teams |
| Form dialog | Record creation and editing |
| Detail dialog | Contacts, Leads, Opportunities, Inbox |
| Confirmation dialog | Destructive operations |
| Toast notification | Application-wide |
| Empty state | Tables, boards and dashboards |
| Horizontal bar chart | Overview, Reports |
| Salesperson selector | Assignment forms and filters |
| Contact selector | Leads, opportunities, communications |
| Opportunity selector | Activities and communications |

Feature-specific components would include Kanban lanes, opportunity cards, lead conversion forms and assistant messages.

### 4.5 Common interaction patterns

The Angular implementation should preserve these observed behaviors:

- Live, case-insensitive search.
- Immediate filtering.
- Ascending and descending sorting on supported columns.
- Modal-based record creation and editing.
- Required-field indicators.
- Inline validation errors.
- Success and error toasts.
- Empty-result messages.
- Confirmation before supported destructive operations.
- Cross-module navigation through linked records.
- Visible keyboard focus indicators.
- Accessible labels and live notification regions.

The prototype does not implement pagination.

---

## 5. User workflows and functional requirements

### 5.1 Primary CRM lifecycle

Documented on page 4 of the PDF.

```text
Create or select contact
          │
          ├── Create lead
          │      │
          │      ├── Contact / defer / archive
          │      │                 │
          │      │              Restore
          │      │                 │
          │      └── Qualify lead ◄┘
          │              │
          │           Convert
          │              │
          └── Direct opportunity
                         │
                         ▼
                 Manage opportunity
                         │
                 Assign salesperson
                         │
                 Manage sales stages
                         │
             Schedule follow-up activities
                         │
                Log communications
                         │
              ┌──────────┼──────────┐
              ▼          ▼          ▼
             Won       Pending     Lost
              │          │          │
              │      Continue       │
              │      pipeline       │
              └──────────┬──────────┘
                         ▼
                Overview and Reports
                         │
                  Local persistence
```

Lead qualification is optional because opportunities can be created directly.

### 5.2 Lead qualification and conversion

1. Select an existing contact.
2. Create a lead.
3. Record source, salesperson, value, priority and notes.
4. Qualify the lead.
5. Open the conversion dialog.
6. Review opportunity title, salesperson, value and expected closing date.
7. Confirm conversion.
8. Create a Qualified opportunity.
9. Mark the original lead Converted.
10. Store the opportunity reference on the lead.
11. Navigate to Pipeline and display the new opportunity.

The original lead remains available for reference.

### 5.3 Opportunity lifecycle

```text
New ──────► Qualified ──────► Proposal
                                  │
                           ┌──────┴──────┐
                           ▼             ▼
                          Won           Lost
                           │             │
                           └──────┬──────┘
                                  ▼
                              Reopen
```

This represents the typical documented progression.

**Observed:** The prototype permits direct changes between any stages. It does not enforce sequential progression.

### 5.4 Activity lifecycle

```text
Schedule activity
        │
        ▼
     Pending
        │
        ├── Upcoming
        ├── Due today
        └── Overdue
        │
        ▼
       Done
        │
        └── Reopen → Pending
```

Overdue, Due today and Upcoming are calculated states, not separately stored activity statuses.

### 5.5 Communication workflow

1. Open Inbox or an opportunity.
2. Select Log communication.
3. Choose communication type.
4. Optionally associate a contact or opportunity.
5. Enter subject and message.
6. Confirm.
7. Store the local communication.
8. Update relevant CRM views.

When an opportunity is selected, its associated contact takes precedence over the manually selected contact.

### 5.6 Assistant workflow

Documented on page 5 of the PDF.

```text
User message or suggested action
                │
        Local intent matching
                │
      ┌─────────┼─────────┐
      ▼         ▼         ▼
   AI Assist  Guided     Human
      │         │         │
   Insights   CRM form   Handoff form
   or draft     │         │
      │         └────┬────┘
      │              ▼
      │       User confirmation
      │              │
      │        Validate and save
      │              │
      └──────────────┴──────► Update local state
```

Read-only answers do not change CRM records. Drafts and guided actions require reviewable forms before records are saved.

---

## 6. Business rules and validations

### 6.1 Contact rules

| Rule | Requirement |
|---|---|
| Company | Required |
| Contact name | Required |
| Email | Optional; valid email format when provided |
| Duplicate email | Rejected when nonempty, case-insensitive |
| Phone | Optional |
| Industry | Optional |
| Notes | Optional |
| Deletion | Blocked when linked to leads, opportunities or communications |

### 6.2 Lead rules

| Rule | Requirement |
|---|---|
| Title | Required and nonblank |
| Contact | Required and must exist |
| Potential value | Required, numeric and nonnegative |
| Salesperson | May be unassigned |
| Priority | Low, Medium or High |
| Conversion | Qualified leads only |
| Duplicate conversion | Prohibited |
| Converted status | Cannot be selected manually for a normal lead |
| Archive | Available for non-converted active leads |
| Restore | Returns archived lead to New |
| Converted lead | Remains stored and linked to opportunity |

#### Lead sources

- Website
- Email
- Referral
- Chat
- Manual
- Phone

#### Lead scoring formula

The PDF documents the scoring factors. The HTML specifies their exact weights.

| Factor | Points |
|---|---:|
| Base score | 20 |
| Contact has email | +15 |
| Contact has phone | +10 |
| Potential value greater than zero | +15 |
| High priority | +15 |
| Medium priority | +8 |
| Low priority | +0 |
| Contacted status | +10 |
| Qualified or Converted status | +20 |
| New or Archived status | +0 |

The final result is capped at 99 and displayed as a score out of 100.

The maximum achievable score with the current weights is actually **95**.

Lead scoring is deterministic, not AI-generated.

Source: [Lead scoring calculation](./references/old/relay-crm.html#L48).

### 6.3 Lead conversion rules

| Property | Conversion behavior |
|---|---|
| Contact | Inherited |
| Opportunity title | Prefilled from lead, editable |
| Salesperson | Prefilled from lead, editable |
| Expected value | Prefilled from lead, editable |
| Priority | Inherited |
| Source | Inherited |
| Notes | Inherited |
| Stage | Qualified |
| Probability | 45% |
| Expected close date | Defaults to 30 days from today |
| Original lead status | Converted |

Conversion also initializes opportunity history.

### 6.4 Opportunity rules

| Rule | Requirement |
|---|---|
| Title | Required and nonblank |
| Contact | Required and must exist |
| Expected value | Required, finite and nonnegative |
| Probability | Integer between 0 and 100 |
| Expected close date | Required |
| Salesperson | May be unassigned |
| Lost reason | Required when stage is Lost |
| Won probability | Always 100% |
| Lost probability | Always 0% |
| Closure date | Recorded when Won or Lost |
| Reopening | Clears closure information |
| Stage changes | Recorded in history |

#### Automatic probability

When enabled, changing stage normally applies the corresponding default probability.

When disabled, open-stage changes normally preserve the existing probability.

Won and Lost override this preference.

There is an inconsistency in reopening behavior, discussed in Section 9.

#### Opportunity deletion

Deletion is blocked if the opportunity has:

- Linked activities, including completed activities.
- Linked communications.
- A converted lead referencing it.

Otherwise, deletion requires confirmation.

### 6.5 Activity rules

| Rule | Requirement |
|---|---|
| Title | Required and nonblank |
| Due date | Required |
| Related opportunity | Optional |
| Salesperson | Optional |
| New activity status | Pending |
| Default due date | Tomorrow |
| Completion | Sets status to Done and records completion date |
| Reopening | Restores Pending and clears completion date |
| Deletion | Requires confirmation |

#### Date classification

| Condition | Display status |
|---|---|
| Completed | Done |
| Pending and due date before today | Overdue |
| Pending and due date equals today | Due today |
| Pending and due date after today | Upcoming |

Due activities consist of overdue and due-today pending activities.

### 6.6 Salesperson rules

- Full name is required.
- Email is required.
- Email must be unique among salespeople, case-insensitively.
- Team is required.
- Role is selected from the available role labels.
- A salesperson is not an authenticated account.

### 6.7 Communication and handoff rules

- Subject is required.
- Message or request details are required.
- Email is always simulated.
- Opportunity selection determines the associated contact when saving.
- Opening an Unread record changes it to Read.
- New handoffs are Open.
- Resolving a handoff changes it to Resolved.
- Deleting a communication requires confirmation.

### 6.8 Financial and reporting calculations

#### Open pipeline value

$$
\text{Open pipeline}=\sum_{\text{open opportunities}}\text{Expected value}
$$

Won and Lost opportunities are excluded.

#### Weighted forecast

The formula below describes the original prototype. For the MVP, round each open opportunity’s weighted value half-up to a whole minor unit **before** summing (C13, C16).

$$
\text{Forecast}=
\sum_{\text{open opportunities}}
\left(\text{Value}\times\frac{\text{Probability}}{100}\right)
$$

#### Win rate

$$
\text{Win rate}=
\frac{\text{Won count}}{\text{Won count}+\text{Lost count}}
\times100
$$

If there are no closed opportunities, the displayed result is a dash rather than zero.

#### Other calculations

| Indicator | Calculation |
|---|---|
| Open deals | Count of opportunities excluding Won and Lost |
| Won value | Sum of Won opportunity values |
| Active lead value | Sum of leads excluding Converted and Archived |
| Activities due | Pending activities due today or earlier |
| Monthly forecast | Weighted open values grouped by expected close month |

The prototype uses USD, displays monetary values rounded to whole dollars and permits monetary inputs with two decimal places. The MVP instead uses one configured currency per dataset (PHP by default; USD supported), stores integer minor units and displays two decimal places (C16). The Pipeline due count uses only activities linked to matching opportunities; global notifications use all due work (C10, C12).

**Won value is an opportunity estimate, not recognized revenue, invoiced revenue or collected payment.**

---

## 7. Domain entities, relationships and dependencies

### 7.1 Domain entity inventory

The following model inventory is derived from the actual stored records, not a proposed backend schema.

| Entity | Main attributes |
|---|---|
| Contact | ID, company, name, email, phone, industry, notes, creation date |
| Lead | ID, title, contact ID, source, salesperson ID, status, priority, value, notes, creation date, converted opportunity ID |
| Opportunity | ID, title, contact ID, salesperson ID, stage, value, probability, expected close date, actual closure date, priority, source, notes, lost reason, history |
| Activity | ID, title, type, opportunity ID, salesperson ID, due date, status, notes, completion date |
| Salesperson | ID, name, email, team, role |
| Communication | ID, subject, type, body, contact ID, opportunity ID, date, status |
| Opportunity history entry | Date, description |
| Audit entry | Timestamp, description |
| Assistant message | Role, text, suggested actions, mode |
| Assistant state | Current mode, message history |
| Settings | Automatic probability preference |

### 7.2 Entity relationships

```text
CONTACT
   │
   ├── 0..* LEADS
   │           │
   │           └── 0..1 Converted OPPORTUNITY
   │
   ├── 0..* OPPORTUNITIES
   │              │
   │              ├── 0..* ACTIVITIES
   │              ├── 0..* COMMUNICATIONS
   │              └── 0..* HISTORY ENTRIES
   │
   └── 0..* COMMUNICATIONS


SALESPERSON
   │
   ├── 0..* LEADS
   ├── 0..* OPPORTUNITIES
   └── 0..* ACTIVITIES


ASSISTANT
   │
   ├── Reads CRM records
   ├── Opens existing CRM forms
   ├── Maintains chat history
   └── Creates confirmed handoff communications
```

#### Important relationship observations

- Each lead requires one contact.
- Each opportunity requires one contact.
- An opportunity does not require a lead.
- A lead may produce at most one opportunity through conversion.
- Activities can exist independently of opportunities.
- Communications can exist independently of contacts and opportunities.
- Salesperson assignments may be empty.
- Opportunity history is embedded within the opportunity.
- Team is a salesperson attribute, not a separate entity.
- Handoff assignment is currently embedded in message text rather than stored as a salesperson relationship.

### 7.3 Module dependency matrix

| Module | Depends on | Main data changes |
|---|---|---|
| Overview | Opportunities, activities, salespeople | None directly |
| Leads | Contacts, salespeople, opportunities | Leads and converted opportunities |
| Pipeline | Contacts, salespeople, activities, communications, leads, settings | Opportunities and stage history |
| Contacts | Leads, opportunities, communications | Contacts |
| Activities | Opportunities, salespeople | Activities |
| Sales teams | Opportunities | Salespeople |
| Reports | Opportunities, salespeople, contacts for CSV | None directly |
| Inbox | Contacts, opportunities | Communications and handoffs |
| Settings | Entire local dataset | Preferences and reset state |
| AI Assistant | CRM records, forms, Inbox | Chat and user-confirmed CRM actions |

#### Key dependency findings

1. Contacts are foundational customer data.
2. Salespeople are shared assignment data.
3. Opportunities are the central operational entity.
4. Activities and communications extend opportunity management.
5. Overview and Reports are derived views, not independent business datasets.
6. The assistant should reuse existing CRM operations rather than maintain separate business rules.

---

## 8. Existing data persistence behavior

### 8.1 Storage mechanism

**Documented and observed:** Browser LocalStorage.

The HTML prototype uses the storage key:

`relay-crm-v1`

The entire application database is serialized as one JSON object.

Source: [Storage initialization and loading](./references/old/relay-crm.html#L40).

### 8.2 Stored data

| Data | Persisted |
|---|---|
| Contacts | Yes |
| Leads | Yes |
| Opportunities | Yes |
| Opportunity history | Yes |
| Activities | Yes |
| Salespeople | Yes |
| Communications | Yes |
| Handoffs | Yes |
| Assistant mode | Yes |
| Assistant conversation | Yes |
| Automatic probability setting | Yes |
| Audit history | Yes |
| Current screen | No |
| Search input | No |
| Filters and sorting | No |
| Board/list preference | No |
| Assistant panel visibility | No |

### 8.3 Initialization behavior

```text
Application starts
        │
        ▼
Read LocalStorage
        │
        ├── Valid version-1 dataset → Load existing records
        │
        └── Missing or invalid dataset → Generate sample records
                                            │
                                            ▼
                                  Attempt local save
                                            │
                                            ▼
                                     Render Pipeline
```

If storage writes fail, the application continues using in-memory data and displays a session-only warning.

The validation performed when loading stored data checks the version and broad data structure, not every individual record or relationship.

### 8.4 Initial fictional dataset

The seed function defines:

| Entity | Initial count |
|---|---:|
| Salespeople | 4 |
| Contacts | 13 |
| Leads | 4 |
| Opportunities | 9 |
| Activities | 9 |
| Communications | 3 |
| Audit entries | 0 |
| Assistant welcome messages | 1 |

Dates are generated relative to the date on which the dataset is seeded.

#### Expected initial indicators

Calculated directly from the seed records:

| Indicator | Expected value |
|---|---:|
| Open opportunities | 6 |
| Won opportunities | 2 |
| Lost opportunities | 1 |
| Open pipeline | $111,400 |
| Weighted forecast | $52,700 |
| Won value | $49,000 |
| Win rate | 67% |
| Active lead value | $75,500 |
| Pending activities | 8 |
| Activities due | 3 |
| Completed activities | 1 |

These values provide useful baseline expectations for future automated tests.

Source: [Fictional seed data](./references/old/relay-crm.html#L32).

### 8.5 History retention

| History | Existing behavior |
|---|---|
| Audit history | Retains the latest 100 entries |
| Settings audit display | Shows the latest 10 entries |
| Assistant conversation | Retains the latest 60 messages |
| Opportunity stage history | No explicit retention limit |

Not every persisted action is audited. For example, marking a communication Read saves the database without adding a normal audit entry.

### 8.6 Export and reset

#### JSON backup

Exports the complete local database, including settings, record history and assistant messages.

#### CSV export

Exports opportunity records matching the Reports salesperson filter.

#### Reset

Requires confirmation and replaces the local database with newly generated fictional sample data.

It resets CRM records, settings, audit history and assistant history.

#### Existing limitations

- No JSON import.
- No server synchronization.
- No shared database.
- No multi-user consistency mechanism.
- No storage migration mechanism.
- No secure storage guarantee.
- No recovery of overwritten invalid data.
- No cross-device synchronization.

---

## 9. Original findings and approved MVP decisions

The findings describe the original prototype or questions raised during review. The **MVP decision** column takes precedence over conflicting prototype behavior and earlier descriptions. Deferred features are not part of the MVP. The approved clarifications are recorded under C10, C12, C13, C16 and C24.

### 9.1 High-priority business decisions

| ID | Finding | Existing behavior | MVP decision |
|---|---|---|---|
| C01 | Opportunity stage transitions | PDF describes progression; HTML allows movement between any stages. | Allow flexible transitions between any opportunity stages, as in the prototype. |
| C02 | Reopening probability | With automatic probability disabled, drag/detail reopening applies defaults, while editing can retain 100% or 0%. | On reopening by any method, reset probability to the destination stage default, even when automatic probability is off. Allow manual adjustment afterward. |
| C03 | Lead ownership during conversion | PDF describes retaining assignment; conversion dialog permits reassignment. | Default to the lead's salesperson and allow reassignment during conversion. |
| C04 | Converted lead editing | Converted leads remain editable except for status. Changes do not synchronize with the opportunity. | Make converted leads read-only historical records. Make subsequent changes on the opportunity. |
| C05 | Contact changes after conversion | A converted lead and its opportunity can subsequently reference different contacts. | Keep the original contact on the converted lead. Allow the opportunity's contact to change independently. |
| C06 | Opportunity deletion | Converted opportunities cannot be deleted, and no unlink operation exists. | Block deletion of opportunities linked to converted leads to preserve conversion history. |
| C07 | Salesperson assignment | Assignment is part of the documented workflow, but Unassigned is available. | Allow unassigned leads and opportunities. Ownership is optional for both. |
| C08 | Handoff ownership | Salesperson assignment is stored as message text, not an ID relationship. | Store handoff ownership by salesperson ID and retain the salesperson's display name in historical handoff messages. |

### 9.2 Reporting and data consistency issues

| ID | Finding | Existing behavior | MVP decision |
|---|---|---|---|
| C09 | Board versus open opportunities | Default board includes Won, while open totals exclude Won and Lost. | Show all five stages on the default board. Exclude Won and Lost from open-pipeline totals. |
| C10 | Filtered KPI behavior | Pipeline, Leads and Activities indicators remain global when their record lists are filtered. Reports indicators are filtered. | Make KPIs reflect active filters consistently. For the Pipeline due KPI, count only pending activities due today or earlier linked to opportunities matching the active Pipeline filters. Exclude general activities. |
| C11 | Team navigation | A salesperson's open-pipeline shortcut also displays Won opportunities. | Open the selected salesperson's pipeline with both Won and Lost excluded. |
| C12 | Due activity navigation | The notification count represents overdue and due-today activities, but clicking it displays all pending activities. | Show only pending activities that are overdue or due today when the user clicks the notification. The global notification count and destination list are independent of Pipeline filters and include due general activities. |
| C13 | CSV forecast interpretation | CSV includes closed opportunities and calculates their weighted amounts, while dashboard forecasts exclude closed opportunities. | Export the selected records in the existing column order, using the dataset currency code in the `Value` and `Weighted` headers. Write exact two-decimal amounts without symbols or grouping. Use the shared half-up rounded forecast for each open row, including `0.00` when applicable. Leave closed-row weights blank (FR-REP-03, C16). |
| C14 | Lead score scale | Scores are displayed out of 100, capped at 99, but currently cannot exceed 95. | Keep the existing scoring formula. Its achievable maximum is 95. |
| C15 | Unassigned performance | Unassigned opportunities contribute to global totals but have no corresponding salesperson performance row. | Include an Unassigned row in salesperson performance reporting. |
| C16 | Dataset currency and monetary precision | Monetary records accept cents, but displayed totals round to whole dollars. | Use one currency per dataset: application configuration defaults to PHP and can select USD for a new dataset or confirmed reset. The stored currency is authoritative. Store integer minor units, display two decimals, and round each open forecast row half-up to a whole minor unit before summing exactly. No exchange rates, FX conversion, per-record currency or mixed-currency totals (BR-15, BR-18, C33). |

### 9.3 Workflow and validation gaps

| ID | Undefined or inconsistent requirement | MVP decision |
|---|---|---|
| C17 | Whether leads must progress through Contacted before becoming Qualified. | Allow direct qualification without requiring Contacted first. |
| C18 | Whether archived leads can be requalified directly through editing instead of restoration. | Require restoration before requalifying an archived lead, including through editing. |
| C19 | Whether expected closing dates may be in the past. | Allow past expected closing dates and flag them as overdue. |
| C20 | Whether future-dated or past-dated activities have additional restrictions. | Allow past and future activity dates. Calculate overdue status from the due date. |
| C21 | Whether pending activities should remain open when an opportunity closes. | Keep pending activities open when an opportunity closes and warn the user. |
| C22 | Whether communications already linked to an opportunity should change when its contact is reassigned. | Preserve historical communications when the opportunity's contact changes. Do not rewrite them. |
| C23 | Whether phone numbers require format validation. | Use permissive international phone validation, not a country-specific format. |
| C24 | Whether opportunity values and text fields require maximum limits. | Maximum characters: names, company names and titles 150; email 254; phone 32; subjects 200; notes, descriptions and messages 5,000. Monetary inputs: `0.00`–`999,999,999.99` inclusive in the dataset currency, up to two decimal places; reject excess precision. Retain probability and all other validation rules. |
| C25 | Whether closing or cancelling a modified form requires an unsaved-changes warning. | Warn before discarding modified forms with unsaved changes. |
| C26 | Whether activity classifications should refresh automatically when the local date changes. | Recalculate activity classifications when the local date changes or the application regains focus. |

### 9.4 Assistant and Inbox gaps

| ID | Finding | MVP decision |
|---|---|---|
| C27 | AI Assist and Guided modes share much of the same intent-matching logic; their functional boundaries are not strict. | AI Assist accepts free-text requests. Guided mode offers predefined actions. Simulate both locally. |
| C28 | A generic follow-up draft may select an opportunity associated with the earliest due task, even if that opportunity is closed. | Exclude closed opportunities from generic follow-up suggestions unless explicitly selected. |
| C29 | Multiple opportunities belonging to the same company are not disambiguated by company-name matching. | When multiple opportunities match, ask the user to select the relevant one. |
| C30 | Newly logged inquiries receive Logged status; the Unread workflow is demonstrated primarily through sample data. | Start manually added inquiries as Logged. Reserve Unread for simulated incoming inquiries. |
| C31 | A Clear chat handler exists, but no reachable Clear chat action was identified in the generated interface. | Defer Clear chat unless explicitly required. |
| C32 | Handoff reassignment and reopening resolved handoffs are not implemented. | Keep the Open → Resolved handoff lifecycle. Defer reassignment and reopening. |

### 9.5 Persistence and technical decisions

| ID | Decision required | MVP decision |
|---|---|---|
| C33 | Whether Angular must remain compatible with the existing `relay-crm-v1` data structure and key. | Use a separate, versioned Angular storage key and never migrate the original prototype. No earlier Angular snapshot format existed. The current format requires an explicit supported currency; its stored currency takes precedence over configuration. Missing or unsupported currency and unknown schemas follow C34. |
| C34 | Whether invalid stored data should be replaced automatically or preserved for recovery. | Preserve invalid data for recovery, show an error and require confirmation before resetting. |
| C35 | Whether JSON backup restoration is required in the future. It is not part of the current documented functionality. | Defer JSON backup restoration. |
| C36 | Whether filters, board mode and navigation state should survive browser refresh. | Reset temporary filters on refresh. Preserve the active module through Angular Router. |
| C37 | Whether routing should support individual record URLs or keep details exclusively in dialogs. | Use routes for main modules and dialogs for record details. Defer individual record URLs. |
| C38 | Whether simultaneous browser tabs require synchronization or conflict handling. | Support single-tab operation initially. Defer multi-tab synchronization. |

---

## 10. Features outside project scope

### 10.1 Explicitly excluded CRM-adjacent and ERP functionality

The PDF and project instructions explicitly exclude:

- Quotations
- Sales orders
- Invoicing
- Payment processing
- POS Shop
- POS Restaurant
- Subscriptions
- Rental
- Other ERP workflows

An opportunity in Proposal is **not a quotation**.

An opportunity marked Won is **not a sales order, invoice, payment or fulfilled transaction**.

### 10.2 Backend and production functionality

Outside the current frontend project:

- Backend application development
- Production database implementation
- Authentication
- Authorization enforcement
- Real user-account management
- Multi-user synchronization
- Server-side processing
- Production audit infrastructure
- Secure shared storage

Frontend validation should not be interpreted as production authorization.

### 10.3 External integrations

Explicitly excluded or absent:

- External AI APIs
- Live language models
- Real email delivery
- SMS delivery
- Telephone integrations
- Live human-agent assignment
- External employee notifications

The assistant and communication workflows must remain simulated.

### 10.4 Features not established by the references

The following are neither implemented nor established as current requirements:

- Calendar view
- File attachments
- Custom sales stages
- Custom lead scoring configuration
- Custom fields
- Multiple currencies
- Advanced date-range reporting
- Bulk record operations
- Record imports
- Lead or opportunity merging
- Automated marketing campaigns
- Configurable permissions
- Dark mode

These should not be added without a separate requirement and approval.

---

## 11. Angular SPA implications

### 11.1 Already approved technical direction

The following requirements come directly from [AGENTS.md](../AGENTS.md):

| Area | Requirement |
|---|---|
| Framework | Angular |
| Application type | Independent SPA |
| Rendering | Client-side rendering |
| Language | TypeScript strict mode |
| Components | Standalone |
| Organization | Feature-based architecture |
| Navigation | Angular Router |
| Styling | SCSS |
| Forms | Typed forms |
| Data | Fictional mock data |
| Development environment | Native Windows, Node.js and npm |
| Angular CLI | Project-local |
| Dependencies | Approval required before installation |
| Backend | Separate repository |
| Containers | Not permitted |

### 11.2 Approved feature boundaries

C37, ADR-04 and ADR-05 establish the [approved routing model](./architecture.md#2-workspace-routes-and-components): routes for main modules and dialogs for record details.

| Feature | Route |
|---|---|
| Overview | `/overview` |
| Pipeline | `/pipeline` |
| Leads | `/leads` |
| Contacts | `/contacts` |
| Activities | `/activities` |
| Sales teams | `/sales-teams` |
| Reports | `/reports` |
| Inbox | `/inbox` |
| Settings | `/settings` |
| AI Assistant | Global panel, no dedicated route |

Redirect root, unknown routes and successful demo sign-in to `/overview` (ADR-04).

### 11.3 Approved separation of responsibilities

| Responsibility | Purpose |
|---|---|
| Presentation | Screens, dialogs, cards, tables and visual feedback |
| State | Current records, selections, filters and UI state |
| Business rules | Scoring, conversion, stage transitions, calculations and deletion guards |
| Data access | Access to mock records and browser persistence |
| Mock data | Fictional initial dataset |
| Assistant simulation | Intent matching, templates and existing CRM action coordination |

Business calculations should have one authoritative implementation shared across relevant features.

For example, Overview, Pipeline, Reports and AI Assistant should not independently implement different weighted forecast calculations.

The [approved decisions](./decisions.md) specify Signals and a shared CRM store, Angular Material with custom SCSS, CDK drag and drop, and a local repository with a storage adapter.

### 11.4 Recommended implementation sequence

For a future approved development plan:

| Phase | Focus |
|---|---|
| 1 | Resolve priority requirements and approve architecture |
| 2 | Angular foundation, application shell and navigation |
| 3 | Domain models, fictional data and local persistence |
| 4 | Contacts and Sales teams |
| 5 | Leads and Pipeline |
| 6 | Activities and Inbox |
| 7 | Overview and Reports |
| 8 | Settings and data-management controls |
| 9 | Simulated AI Assistant |
| 10 | Integration testing, responsive behavior and prototype parity |

This sequence follows domain dependencies. It is a recommendation only, not authorization to start development.

---

## 12. Recommended automated test coverage

The following tests should eventually protect the documented business behavior.

| Area | Important test cases |
|---|---|
| Contacts | Required fields, duplicate email, linked-record deletion |
| Leads | Score calculation, qualification, archive, restore, single conversion |
| Pipeline | Stage changes, default probabilities, loss reason, closure and reopening |
| Activities | Due-date classification, completion, reopening |
| Sales teams | Unique email and ownership calculations |
| Reports | Open totals, weighted forecast, win rate, monthly grouping |
| Inbox | Read status, simulated email, handoff resolution |
| Settings | Preference persistence, backup and confirmed reset |
| Assistant | Intent matching, guided forms, cancellation, confirmed actions |
| Persistence | Initial seed, reload, invalid data and unavailable storage |
| Integration | Contact → Lead → Opportunity → Activity → Outcome → Reports |
| UI parity | Navigation, dialogs, filters, board/list switching and responsive layouts |

The initial fictional dataset provides a reproducible starting point for calculation and integration tests.

---

## 13. Final assessment

Relay CRM is a well-defined CRM-only frontend prototype with a complete core opportunity-management workflow.

#### Confirmed findings

- All ten documented modules exist in the HTML prototype.
- Both the direct opportunity and lead-conversion workflows are supported.
- CRM records have identifiable relationships and deletion safeguards.
- Business calculations are deterministic.
- Browser persistence already supports independent operation.
- The assistant can be reproduced without external AI services.
- The existing interface can be preserved without introducing ERP functionality.

#### Approval boundary

- **MVP rules resolved:** See [requirements](./requirements.md) for the approved limits, per-opportunity rounding and Pipeline activity scope, with boundary scenarios AC-23–AC-26.
- **Architecture approved:** [ADR-01 through ADR-20](./decisions.md) establish the [frontend architecture](./architecture.md). The implementation sequence remains a recommendation.

---

## Verification and workspace status at the time of the original analysis

| Check | Result |
|---|---|
| Project instructions inspected | Completed |
| HTML reference inspected | Completed |
| PDF reference inspected | Completed — 5/5 pages |
| Unavailable references | None |
| Angular initialized | No |
| Application code generated | No |
| Dependencies installed | None |
| Files modified | None |
| Build or automated tests run | Not applicable |
| Git working tree | Clean |

**The original analysis left the repository unchanged. No implementation was started.**
