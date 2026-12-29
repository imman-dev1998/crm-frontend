import { Service, computed, inject, signal } from '@angular/core';
import { LocalDateProvider } from '../core/local-date-provider';
import { retainHistory } from '../data-access/crm-snapshot';
import { LocalCrmRepository } from '../data-access/local-crm-repository';
import {
  ACTIVITY_TYPES,
  LOGGABLE_TYPES,
  PRIORITIES,
  SOURCES,
  type AssistantMessage,
  type Activity,
  type AssistantMode,
  type Communication,
  type Contact,
  type CrmData,
  type Lead,
  type Opportunity,
  type Salesperson,
  type Stage,
} from '../domain/crm';
import {
  contactHasLinks,
  dueActivities,
  isActiveLead,
  opportunityHasLinks,
  opportunityMetrics,
  STAGE_PROBABILITIES,
  sumAmounts,
} from '../domain/crm-rules';
import {
  buildOpportunity,
  type ConversionDraft,
  type LeadDraft,
  type OpportunityDraft,
} from '../domain/sales-record-rules';
import {
  hasDuplicateEmail,
  validActivity,
  validCommunication,
  validContact,
  validLead,
  validSalesperson,
} from '../domain/validation';

export type ActivityDraft = Omit<Activity, 'id' | 'status' | 'completedDate'>;
export type HandoffDraft = Pick<
  Extract<Communication, { type: 'Handoff' }>,
  'subject' | 'body' | 'ownerId'
>;
export type CommunicationDraft = Pick<
  Communication,
  'subject' | 'body' | 'opportunityId' | 'contactId'
> & {
  type: (typeof LOGGABLE_TYPES)[number];
};

export type ChangeResult =
  | 'saved'
  | 'unchanged'
  | 'invalid-data'
  | 'invalid-record'
  | 'duplicate-email'
  | 'linked-record'
  | 'confirmation-required';

/** Shared reactive snapshot; feature actions submit changes here rather than writing storage. */
@Service()
export class CrmStore {
  private readonly repository = inject(LocalCrmRepository);
  private readonly dates = inject(LocalDateProvider);
  private readonly state = signal(this.repository.load());

  readonly status = computed(() => this.state().status);
  readonly data = computed(() => this.state().data);
  readonly currency = computed(() => this.data()?.currency ?? null);
  readonly recentAudit = computed(() => this.data()?.audit.slice(0, 10) ?? []);
  readonly metrics = computed(() => {
    const data = this.data();
    return data
      ? {
          ...opportunityMetrics(data.opportunities),
          activeLeadValueMinor: sumAmounts(data.leads.filter(isActiveLead)),
        }
      : null;
  });
  // Global due work includes general activities; Pipeline narrows this list separately.
  readonly due = computed(() => dueActivities(this.data()?.activities ?? [], this.dates.today()));
  readonly pendingActivityCount = computed(
    () => this.data()?.activities.filter(({ status }) => status === 'Pending').length ?? 0,
  );

  readonly inboxCount = computed(
    () =>
      this.data()?.communications.filter(({ status }) => status === 'Open' || status === 'Unread')
        .length ?? 0,
  );

  logCommunication(draft: CommunicationDraft): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const { opportunityId, type } = draft;
    const opportunity = data.opportunities.find(({ id }) => id === opportunityId);
    if (opportunityId !== null && !opportunity) return 'invalid-record';
    // Capture the current contact so existing messages keep their link after reassignment.
    const contactId = opportunity?.contactId ?? draft.contactId;
    if (contactId !== null && !data.contacts.some(({ id }) => id === contactId))
      return 'invalid-record';
    if (!LOGGABLE_TYPES.includes(type)) return 'invalid-record';
    const record = {
      id: crypto.randomUUID(),
      date: this.dates.today(),
      subject: draft.subject.trim(),
      body: draft.body.trim(),
      contactId,
      opportunityId,
    };
    const message: Communication =
      type === 'Email'
        ? { ...record, type, status: 'Simulated sent' }
        : { ...record, type, status: 'Logged' };
    if (!validCommunication(message)) return 'invalid-record';
    return this.commit(
      { ...data, communications: [message, ...data.communications] },
      `Communication logged: ${message.subject}`,
    );
  }

  createHandoff(draft: HandoffDraft): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const owner = data.salespeople.find(({ id }) => id === draft.ownerId);
    if (!owner) return 'invalid-record';
    const message: Communication = {
      id: crypto.randomUUID(),
      subject: draft.subject.trim(),
      body: draft.body.trim(),
      date: this.dates.today(),
      type: 'Handoff',
      status: 'Open',
      contactId: null,
      opportunityId: null,
      ownerId: owner.id,
      ownerName: owner.name,
    };
    if (!validCommunication(message)) return 'invalid-record';
    return this.commit(
      { ...data, communications: [message, ...data.communications] },
      `Handoff created: ${message.subject}`,
    );
  }

  markInquiryRead(id: string): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const message = data.communications.find((record) => record.id === id);
    if (message?.type !== 'Inquiry') return 'invalid-record';
    if (message.status !== 'Unread') return 'unchanged';
    const updated: Communication = { ...message, status: 'Read' };
    return this.commit({ ...data, communications: upsert(data.communications, updated) });
  }

  /** Close the local handoff without changing its historical assignment. */
  resolveHandoff(id: string): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const message = data.communications.find((record) => record.id === id);
    if (message?.type !== 'Handoff') return 'invalid-record';
    if (message.status !== 'Open') return 'unchanged';
    const updated: Communication = { ...message, status: 'Resolved' };
    return this.commit(
      { ...data, communications: upsert(data.communications, updated) },
      `Handoff resolved: ${message.subject}`,
    );
  }

  deleteCommunication(id: string, confirmed: boolean): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const message = data.communications.find((record) => record.id === id);
    if (!message) return 'unchanged';
    if (!confirmed) return 'confirmation-required';
    return this.commit(
      { ...data, communications: data.communications.filter((record) => record.id !== id) },
      `Communication deleted: ${message.subject}`,
    );
  }

  saveActivity(draft: ActivityDraft, id: string | null): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const previous = data.activities.find((record) => record.id === id);
    if (id !== null && !previous) return 'invalid-record';
    const activity: Activity = {
      ...draft,
      id: id ?? crypto.randomUUID(),
      title: draft.title.trim(),
      notes: draft.notes.trim(),
      status: previous?.status ?? 'Pending',
      completedDate: previous?.completedDate ?? null,
    };
    if (
      !ACTIVITY_TYPES.includes(activity.type) ||
      !validActivity(activity) ||
      (activity.ownerId !== null && !data.salespeople.some(({ id }) => id === activity.ownerId)) ||
      (activity.opportunityId !== null &&
        !data.opportunities.some(({ id }) => id === activity.opportunityId))
    )
      return 'invalid-record';
    return this.commit(
      { ...data, activities: upsert(data.activities, activity) },
      `Activity ${previous ? 'updated' : 'scheduled'}: ${activity.title}`,
    );
  }

  setActivityStatus(id: string, status: Activity['status']): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const activity = data.activities.find((record) => record.id === id);
    if (!activity) return 'invalid-record';
    if (activity.status === status) return 'unchanged';
    const updated: Activity = {
      ...activity,
      status,
      completedDate: status === 'Done' ? this.dates.today() : null,
    };
    return this.commit(
      { ...data, activities: upsert(data.activities, updated) },
      `Activity ${status === 'Done' ? 'completed' : 'reopened'}: ${activity.title}`,
    );
  }

  deleteActivity(id: string, confirmed: boolean): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const activity = data.activities.find((record) => record.id === id);
    if (!activity) return 'unchanged';
    if (!confirmed) return 'confirmation-required';
    return this.commit(
      { ...data, activities: data.activities.filter((record) => record.id !== id) },
      `Activity deleted: ${activity.title}`,
    );
  }

  saveContact(input: Contact): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const contact: Contact = {
      id: input.id,
      name: input.name.trim(),
      company: input.company.trim(),
      industry: input.industry.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      notes: input.notes.trim(),
      createdDate:
        data.contacts.find(({ id }) => id === input.id)?.createdDate ?? input.createdDate,
    };
    if (!contact.id.trim() || !validContact(contact)) return 'invalid-record';
    if (hasDuplicateEmail(contact, data.contacts)) return 'duplicate-email';
    return this.commit(
      { ...data, contacts: upsert(data.contacts, contact) },
      `Contact saved: ${contact.name}`,
    );
  }

  deleteContact(id: string, confirmed: boolean): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const contact = data.contacts.find((record) => record.id === id);
    if (!contact) return 'unchanged';
    if (contactHasLinks(data, id)) return 'linked-record';
    if (!confirmed) return 'confirmation-required';
    return this.commit(
      { ...data, contacts: data.contacts.filter((record) => record.id !== id) },
      `Contact deleted: ${contact.name}`,
    );
  }

  saveSalesperson(input: Salesperson): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const person: Salesperson = {
      id: input.id,
      name: input.name.trim(),
      email: input.email.trim(),
      team: input.team.trim(),
      role: input.role,
    };
    if (!person.id.trim() || !validSalesperson(person)) return 'invalid-record';
    if (hasDuplicateEmail(person, data.salespeople)) return 'duplicate-email';
    return this.commit(
      { ...data, salespeople: upsert(data.salespeople, person) },
      `Salesperson saved: ${person.name}`,
    );
  }

  saveLead(draft: LeadDraft): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const previous = data.leads.find(({ id }) => id === draft.id);
    if (
      previous?.status === 'Converted' ||
      (previous?.status === 'Archived'
        ? draft.status !== 'Archived'
        : !['New', 'Contacted', 'Qualified'].includes(draft.status))
    ) {
      return 'invalid-record';
    }
    const lead: Lead = {
      ...draft,
      title: draft.title.trim(),
      notes: draft.notes.trim(),
      createdDate: previous?.createdDate ?? this.dates.today(),
      convertedOpportunityId: null,
    };
    if (!validSalesReferences(data, lead) || !validLead(lead)) return 'invalid-record';
    return this.commit({ ...data, leads: upsert(data.leads, lead) }, `Lead saved: ${lead.title}`);
  }

  changeLeadStatus(
    id: string,
    action: 'qualify' | 'archive' | 'restore',
    confirmed = false,
  ): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const lead = data.leads.find((record) => record.id === id);
    if (!lead || (action === 'restore' ? lead.status !== 'Archived' : !isActiveLead(lead))) {
      return 'invalid-record';
    }
    if (action === 'archive' && !confirmed) return 'confirmation-required';
    const status = { qualify: 'Qualified', archive: 'Archived', restore: 'New' } as const;
    const nextStatus = status[action];
    if (lead.status === nextStatus) return 'unchanged';
    return this.commit(
      { ...data, leads: upsert(data.leads, { ...lead, status: nextStatus }) },
      `Lead moved to ${nextStatus}: ${lead.title}`,
    );
  }

  /** Save the Qualified opportunity and link the source lead in the same snapshot. */
  convertLead(id: string, opportunityId: string, draft: ConversionDraft): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const lead = data.leads.find((record) => record.id === id);
    if (
      !lead ||
      lead.status !== 'Qualified' ||
      data.opportunities.some((record) => record.id === opportunityId)
    ) {
      return 'invalid-record';
    }
    const opportunity = buildOpportunity(
      {
        ...draft,
        id: opportunityId,
        contactId: lead.contactId,
        source: lead.source,
        priority: lead.priority,
        notes: lead.notes,
        stage: 'Qualified',
        probability: STAGE_PROBABILITIES.Qualified,
        lossReason: null,
      },
      undefined,
      this.dates.today(),
      false,
      `Converted from lead ${lead.title}`,
    );
    if (!opportunity || !validSalesReferences(data, opportunity)) return 'invalid-record';
    return this.commit(
      {
        ...data,
        leads: upsert(data.leads, {
          ...lead,
          status: 'Converted',
          convertedOpportunityId: opportunity.id,
        }),
        opportunities: [...data.opportunities, opportunity],
      },
      `Lead converted: ${lead.title}`,
    );
  }

  saveOpportunity(draft: OpportunityDraft): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const previous = data.opportunities.find(({ id }) => id === draft.id);
    const opportunity = buildOpportunity(
      draft,
      previous,
      this.dates.today(),
      data.preferences.autoProbability,
    );
    if (!opportunity || !validSalesReferences(data, opportunity)) return 'invalid-record';
    return this.commit(
      { ...data, opportunities: upsert(data.opportunities, opportunity) },
      previous && previous.stage !== opportunity.stage
        ? `Opportunity moved to ${opportunity.stage}: ${opportunity.title}`
        : `Opportunity saved: ${opportunity.title}`,
    );
  }

  moveOpportunity(id: string, stage: Stage, lossReason: string | null = null): ChangeResult {
    const current = this.data()?.opportunities.find((record) => record.id === id);
    if (!current) return 'invalid-record';
    if (current.stage === stage) return 'unchanged';
    return this.saveOpportunity({ ...current, stage, lossReason });
  }

  deleteOpportunity(id: string, confirmed: boolean): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    const opportunity = data.opportunities.find((record) => record.id === id);
    if (!opportunity) return 'unchanged';
    if (opportunityHasLinks(data, id)) return 'linked-record';
    if (!confirmed) return 'confirmation-required';
    return this.commit(
      { ...data, opportunities: data.opportunities.filter((record) => record.id !== id) },
      `Opportunity deleted: ${opportunity.title}`,
    );
  }

  setAutoProbability(autoProbability: boolean): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    if (data.preferences.autoProbability === autoProbability) return 'unchanged';
    return this.commit(
      { ...data, preferences: { autoProbability } },
      'Automatic probability updated.',
    );
  }

  setAssistantMode(mode: AssistantMode): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    if (data.assistant.mode === mode) return 'unchanged';
    return this.commit({ ...data, assistant: { ...data.assistant, mode } });
  }

  appendAssistantMessages(messages: readonly AssistantMessage[]): ChangeResult {
    const data = this.data();
    if (!data) return 'invalid-data';
    if (!messages.length) return 'unchanged';
    if (
      messages.some(
        ({ text, actions }) => !text.trim() || actions?.some((action) => !action.trim()),
      )
    ) {
      return 'invalid-record';
    }
    const added = messages.map(({ role, text, actions }): AssistantMessage => ({
      role,
      text: text.trim(),
      ...(actions ? { actions: [...actions] } : {}),
    }));
    return this.commit({
      ...data,
      assistant: { ...data.assistant, messages: [...data.assistant.messages, ...added] },
    });
  }

  /** Export the live dataset, including unsaved session-only changes, or null if unavailable. */
  exportBackup(): string | null {
    const data = this.data();
    return data ? this.repository.backup(data) : null;
  }

  reset(confirmed: boolean): void {
    this.state.set(this.repository.reset(confirmed, this.state()));
  }

  private commit(data: CrmData, auditText?: string): ChangeResult {
    const audit = auditText
      ? [{ time: this.dates.now().toISOString(), text: auditText }, ...data.audit]
      : data.audit;
    const next = retainHistory({ ...data, audit });
    // Publish the change even when persistence fails; the status then indicates session-only use.
    this.state.set({ data: next, status: this.repository.save(next) });
    return 'saved';
  }
}

function validSalesReferences(data: CrmData, record: Lead | Opportunity): boolean {
  return (
    !!record.id.trim() &&
    SOURCES.includes(record.source) &&
    PRIORITIES.includes(record.priority) &&
    data.contacts.some(({ id }) => id === record.contactId) &&
    (record.ownerId === null || data.salespeople.some(({ id }) => id === record.ownerId))
  );
}

function upsert<T extends { readonly id: string }>(
  records: readonly T[],
  updated: T,
): readonly T[] {
  return records.some(({ id }) => id === updated.id)
    ? records.map((record) => (record.id === updated.id ? updated : record))
    : [...records, updated];
}
