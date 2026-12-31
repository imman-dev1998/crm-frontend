export const CURRENCIES = ['PHP', 'USD'] as const;
export const STAGES = ['New', 'Qualified', 'Proposal', 'Won', 'Lost'] as const;
export const LEAD_STATUSES = ['New', 'Contacted', 'Qualified', 'Converted', 'Archived'] as const;
export const SOURCES = ['Website', 'Email', 'Referral', 'Chat', 'Manual', 'Phone'] as const;
export const PRIORITIES = ['Low', 'Medium', 'High'] as const;
export const SALES_ROLES = ['Sales Representative', 'Sales Manager'] as const;
export const ACTIVITY_TYPES = ['Call', 'Email', 'Meeting', 'Task'] as const;
export const COMMUNICATION_TYPES = ['Email', 'Note', 'Call', 'Inquiry', 'Handoff'] as const;
export const LOGGABLE_TYPES = COMMUNICATION_TYPES.filter((type) => type !== 'Handoff');
export const ASSISTANT_MODES = ['ai', 'guided', 'human'] as const;

export type Currency = (typeof CURRENCIES)[number];
export type Stage = (typeof STAGES)[number];
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export type Source = (typeof SOURCES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type SalesRole = (typeof SALES_ROLES)[number];
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
export type AssistantMode = (typeof ASSISTANT_MODES)[number];

/** A local calendar date in YYYY-MM-DD form, not a UTC timestamp. */
export type LocalDate = string;

export interface Contact {
  readonly id: string;
  readonly company: string;
  readonly name: string;
  readonly industry: string;
  readonly email: string;
  readonly phone: string;
  readonly notes: string;
  readonly createdDate: LocalDate;
}

export interface Salesperson {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly team: string;
  readonly role: SalesRole;
}

interface SalesRecord {
  readonly id: string;
  readonly title: string;
  readonly contactId: string;
  readonly ownerId: string | null;
  readonly source: Source;
  readonly priority: Priority;
  readonly valueMinor: number;
  readonly notes: string;
  readonly createdDate: LocalDate;
}

export interface Lead extends SalesRecord {
  readonly status: LeadStatus;
  readonly convertedOpportunityId: string | null;
}

export interface StageHistoryEntry {
  readonly date: LocalDate;
  readonly text: string;
}

export interface Opportunity extends SalesRecord {
  readonly stage: Stage;
  readonly probability: number;
  readonly expectedCloseDate: LocalDate;
  readonly closedDate: LocalDate | null;
  readonly lossReason: string | null;
  readonly history: readonly StageHistoryEntry[];
}

export interface Activity {
  readonly id: string;
  readonly title: string;
  readonly type: ActivityType;
  readonly opportunityId: string | null;
  readonly ownerId: string | null;
  readonly dueDate: LocalDate;
  readonly status: 'Pending' | 'Done';
  readonly notes: string;
  readonly completedDate: LocalDate | null;
}

interface CommunicationRecord {
  readonly id: string;
  readonly subject: string;
  readonly body: string;
  readonly date: LocalDate;
  readonly contactId: string | null;
  readonly opportunityId: string | null;
}

export type Communication = CommunicationRecord &
  (
    | { readonly type: 'Email'; readonly status: 'Simulated sent' }
    | { readonly type: 'Note' | 'Call'; readonly status: 'Logged' }
    | { readonly type: 'Inquiry'; readonly status: 'Logged' | 'Unread' | 'Read' }
    | {
        readonly type: 'Handoff';
        readonly status: 'Open' | 'Resolved';
        readonly ownerId: string;
        readonly ownerName: string;
      }
  );

export const PIPELINE_VIEWS = ['board', 'list'] as const;
export type PipelineView = (typeof PIPELINE_VIEWS)[number];

export interface Preferences {
  readonly autoProbability: boolean;
  readonly pipelineView: PipelineView;
  readonly assistantEnabled: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  autoProbability: true,
  pipelineView: 'board',
  assistantEnabled: true,
};

export interface AuditEntry {
  readonly time: string;
  readonly text: string;
  readonly actor?: string;
  readonly action?: string;
  readonly record?: string;
}

export interface AssistantMessage {
  readonly role: 'bot' | 'user';
  readonly text: string;
  readonly actions?: readonly string[];
}

export interface AssistantHistory {
  readonly mode: AssistantMode;
  readonly messages: readonly AssistantMessage[];
}

export interface CrmData {
  readonly currency: Currency;
  readonly contacts: readonly Contact[];
  readonly salespeople: readonly Salesperson[];
  readonly leads: readonly Lead[];
  readonly opportunities: readonly Opportunity[];
  readonly activities: readonly Activity[];
  readonly communications: readonly Communication[];
  readonly preferences: Preferences;
  readonly demoGrants: import('./demo-persona').DemoGrants;
  /** Newest first. */
  readonly audit: readonly AuditEntry[];
  readonly assistant: AssistantHistory;
}
