import {
  ACTIVITY_TYPES,
  ASSISTANT_MODES,
  CURRENCIES,
  DEFAULT_PREFERENCES,
  LEAD_STATUSES,
  PIPELINE_VIEWS,
  PRIORITIES,
  SALES_ROLES,
  SOURCES,
  STAGES,
  type Activity,
  type AssistantHistory,
  type AssistantMessage,
  type AuditEntry,
  type Communication,
  type Contact,
  type CrmData,
  type Lead,
  type Opportunity,
  type Preferences,
  type Salesperson,
  type StageHistoryEntry,
} from '../domain/crm';
import { DEFAULT_DEMO_GRANTS, type DemoGrants } from '../domain/demo-persona';
import { isLocalDate } from '../domain/local-date';
import {
  validActivity,
  validCommunication,
  validContact,
  validLead,
  validOpportunity,
  validSalesperson,
} from '../domain/validation';

const VERSION = 1;
const AUDIT_LIMIT = 100;
const CHAT_LIMIT = 60;

type Check = (value: unknown) => boolean;
type Validator<T> = (value: unknown) => value is T;

function shape<T>(fields: { [K in keyof T]-?: Check }): Validator<T> {
  const entries = Object.entries<Check>(fields);
  return (value): value is T => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
    const record: Record<string, unknown> = { ...value };
    return (
      Object.keys(record).every((key) => Object.hasOwn(fields, key)) &&
      entries.every(([key, check]) => check(record[key]))
    );
  };
}

const string: Validator<string> = (value): value is string => typeof value === 'string';
const boolean: Validator<boolean> = (value): value is boolean => typeof value === 'boolean';
const nonblank = (value: unknown) => string(value) && value.trim().length > 0;
const number = (value: unknown) => typeof value === 'number';
const oneOf =
  (values: readonly unknown[]): Check =>
  (value) =>
    values.includes(value);
const nullable =
  (check: Check): Check =>
  (value) =>
    value === null || check(value);
const arrayOf =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) && value.every(check);

const contact = shape<Contact>({
  id: nonblank,
  company: string,
  name: string,
  industry: string,
  email: string,
  phone: string,
  notes: string,
  createdDate: isLocalDate,
});
const salesperson = shape<Salesperson>({
  id: nonblank,
  name: string,
  email: string,
  team: string,
  role: oneOf(SALES_ROLES),
});
const salesRecord = {
  id: nonblank,
  title: string,
  contactId: nonblank,
  ownerId: nullable(nonblank),
  source: oneOf(SOURCES),
  priority: oneOf(PRIORITIES),
  valueMinor: number,
  notes: string,
  createdDate: isLocalDate,
};
const lead = shape<Lead>({
  ...salesRecord,
  status: oneOf(LEAD_STATUSES),
  convertedOpportunityId: nullable(nonblank),
});
const historyEntry = shape<StageHistoryEntry>({ date: isLocalDate, text: nonblank });
const opportunity = shape<Opportunity>({
  ...salesRecord,
  stage: oneOf(STAGES),
  probability: number,
  expectedCloseDate: isLocalDate,
  closedDate: nullable(isLocalDate),
  lossReason: nullable(string),
  history: arrayOf(historyEntry),
});
const activity = shape<Activity>({
  id: nonblank,
  title: string,
  type: oneOf(ACTIVITY_TYPES),
  opportunityId: nullable(nonblank),
  ownerId: nullable(nonblank),
  dueDate: isLocalDate,
  status: oneOf(['Pending', 'Done']),
  notes: string,
  completedDate: nullable(isLocalDate),
});
const communicationRecord = {
  id: nonblank,
  subject: string,
  body: string,
  date: isLocalDate,
  contactId: nullable(nonblank),
  opportunityId: nullable(nonblank),
};
const email = shape<Extract<Communication, { type: 'Email' }>>({
  ...communicationRecord,
  type: oneOf(['Email']),
  status: oneOf(['Simulated sent']),
});
const noteOrCall = shape<Extract<Communication, { type: 'Note' | 'Call' }>>({
  ...communicationRecord,
  type: oneOf(['Note', 'Call']),
  status: oneOf(['Logged']),
});
const inquiry = shape<Extract<Communication, { type: 'Inquiry' }>>({
  ...communicationRecord,
  type: oneOf(['Inquiry']),
  status: oneOf(['Logged', 'Unread', 'Read']),
});
const handoff = shape<Extract<Communication, { type: 'Handoff' }>>({
  ...communicationRecord,
  type: oneOf(['Handoff']),
  status: oneOf(['Open', 'Resolved']),
  ownerId: nonblank,
  ownerName: nonblank,
});
const communication = (value: unknown): value is Communication =>
  email(value) || noteOrCall(value) || inquiry(value) || handoff(value);
const legacyAuditFields = {
  time: (value) => {
    if (!string(value)) return false;
    const date = new Date(value);
    return !Number.isNaN(date.getTime()) && date.toISOString() === value;
  },
  text: nonblank,
} satisfies Record<'time' | 'text', Check>;
const legacyAudit = shape<Pick<AuditEntry, 'time' | 'text'>>(legacyAuditFields);
const structuredAudit = shape<Required<AuditEntry>>({
  ...legacyAuditFields,
  actor: nonblank,
  action: nonblank,
  record: nonblank,
});
const auditEntry = (value: unknown) => legacyAudit(value) || structuredAudit(value);

type StoredPreferences = Pick<Preferences, 'autoProbability'> & Partial<Preferences>;
const preferenceFields = {
  autoProbability: boolean,
  pipelineView: oneOf(PIPELINE_VIEWS),
  assistantEnabled: boolean,
};
export const validPreferences = shape<Preferences>(preferenceFields);
const preferences = shape<StoredPreferences>({
  ...preferenceFields,
  pipelineView: (value) => value === undefined || preferenceFields.pipelineView(value),
  assistantEnabled: (value) => value === undefined || boolean(value),
});
const demoGrants = shape<DemoGrants>({
  manager: boolean,
  representative: boolean,
  'team-lead': boolean,
  relationship: boolean,
});
const assistantMessage = shape<AssistantMessage>({
  role: oneOf(['bot', 'user']),
  text: nonblank,
  actions: (value) => value === undefined || arrayOf(nonblank)(value),
});
const assistant = shape<AssistantHistory>({
  mode: oneOf(ASSISTANT_MODES),
  messages: arrayOf(assistantMessage),
});

function validRecords<T extends { readonly id: string }>(
  shapeCheck: Validator<T>,
  rules: (record: T) => boolean,
): Check {
  return (value) => {
    if (!Array.isArray(value)) return false;
    const ids = new Set<string>();
    for (const record of value) {
      if (!shapeCheck(record) || !rules(record) || ids.has(record.id)) return false;
      ids.add(record.id);
    }
    return true;
  };
}

type StoredCrmData = Omit<CrmData, 'preferences' | 'demoGrants'> & {
  readonly preferences: StoredPreferences;
  readonly demoGrants?: DemoGrants;
};

const snapshot = shape<StoredCrmData & { readonly version: typeof VERSION }>({
  version: oneOf([VERSION]),
  currency: oneOf(CURRENCIES),
  contacts: validRecords(contact, (record) => validContact(record, 'stored-v1')),
  salespeople: validRecords(salesperson, (record) => validSalesperson(record, 'stored-v1')),
  leads: validRecords(lead, validLead),
  opportunities: validRecords(opportunity, validOpportunity),
  activities: validRecords(activity, validActivity),
  communications: validRecords(communication, validCommunication),
  preferences,
  demoGrants: (value) => value === undefined || demoGrants(value),
  audit: arrayOf(auditEntry),
  assistant,
});

function validRelationships(data: StoredCrmData): boolean {
  const contacts = new Set(data.contacts.map(({ id }) => id));
  const owners = new Set(data.salespeople.map(({ id }) => id));
  const opportunities = new Set(data.opportunities.map(({ id }) => id));
  const has = (ids: ReadonlySet<string>, id: string | null) => id === null || ids.has(id);
  const conversions = data.leads.flatMap(({ convertedOpportunityId }) =>
    convertedOpportunityId === null ? [] : [convertedOpportunityId],
  );
  return (
    data.leads.every(
      ({ contactId, ownerId, convertedOpportunityId }) =>
        contacts.has(contactId) &&
        has(owners, ownerId) &&
        has(opportunities, convertedOpportunityId),
    ) &&
    new Set(conversions).size === conversions.length &&
    data.opportunities.every(
      ({ contactId, ownerId }) => contacts.has(contactId) && has(owners, ownerId),
    ) &&
    data.activities.every(
      ({ ownerId, opportunityId }) => has(owners, ownerId) && has(opportunities, opportunityId),
    ) &&
    data.communications.every(
      (message) =>
        has(contacts, message.contactId) &&
        has(opportunities, message.opportunityId) &&
        (message.type !== 'Handoff' || owners.has(message.ownerId)),
    )
  );
}

function uniqueEmails(records: readonly { readonly email: string }[]): boolean {
  const emails = records.map(({ email }) => email.trim().toLowerCase()).filter(Boolean);
  return new Set(emails).size === emails.length;
}

/** Normalize valid version-1 snapshots in memory without rewriting stored data. */
export function deserializeSnapshot(raw: string): CrmData | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (
    !snapshot(parsed) ||
    !validRelationships(parsed) ||
    !uniqueEmails(parsed.contacts) ||
    !uniqueEmails(parsed.salespeople)
  )
    return null;

  const data: StoredCrmData & { version?: typeof VERSION } = { ...parsed };
  delete data.version;
  return retainHistory({
    ...data,
    preferences: {
      autoProbability: data.preferences.autoProbability,
      pipelineView: data.preferences.pipelineView ?? DEFAULT_PREFERENCES.pipelineView,
      assistantEnabled: data.preferences.assistantEnabled ?? DEFAULT_PREFERENCES.assistantEnabled,
    },
    demoGrants: data.demoGrants ?? DEFAULT_DEMO_GRANTS,
  });
}

export function retainHistory(data: CrmData): CrmData {
  return {
    ...data,
    // Audit entries are newest-first, while chat messages are appended in chronological order.
    audit: data.audit.slice(0, AUDIT_LIMIT),
    assistant: { ...data.assistant, messages: data.assistant.messages.slice(-CHAT_LIMIT) },
  };
}

export function serializeSnapshot(data: CrmData): string {
  return JSON.stringify({ version: VERSION, ...data });
}
