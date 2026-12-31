import { Service, computed, inject, signal } from '@angular/core';
import { LocalDateProvider } from '../core/local-date-provider';
import { retainHistory, validPreferences } from '../data-access/crm-snapshot';
import { LocalCrmRepository } from '../data-access/local-crm-repository';
import {
  ACTIVITY_TYPES,
  LOGGABLE_TYPES,
  PRIORITIES,
  SOURCES,
  type AssistantMessage,
  type Activity,
  type AssistantMode,
  type AuditEntry,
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
import {
  DEFAULT_DEMO_GRANTS,
  DEMO_PERSONAS,
  DEMO_TEAM,
  REPRESENTATIVE_OWNER_ID,
  scopeCrmData,
} from '../domain/demo-persona';
import { DemoSession } from './demo-session';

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

type AuditChange = Pick<Required<AuditEntry>, 'action' | 'record' | 'text'>;

/** Shared reactive snapshot; feature actions submit changes here rather than writing storage. */
@Service()
export class CrmStore {
  readonly session = inject(DemoSession);
  private readonly repository = inject(LocalCrmRepository);
  private readonly dates = inject(LocalDateProvider);
  private readonly state = signal(this.repository.load());

  readonly status = computed(() => this.state().status);
  private readonly fullData = computed(() => this.state().data);
  readonly data = computed(() => {
    const data = this.fullData();
    return data && scopeCrmData(data, this.session.id(), this.session.temporaryContacts());
  });
  readonly currency = computed(() => this.data()?.currency ?? null);
  readonly preferences = computed(() => this.fullData()?.preferences ?? null);
  readonly assistantAvailable = computed(
    () => this.session.id() === null && (this.preferences()?.assistantEnabled ?? true),
  );
  readonly demoGrants = computed(() => this.fullData()?.demoGrants ?? DEFAULT_DEMO_GRANTS);
  readonly enabledPersonas = computed(() =>
    DEMO_PERSONAS.filter(({ id }) => id === 'administrator' || this.demoGrants()[id]),
  );

  enabledPersona(value: unknown) {
    return this.enabledPersonas().find(({ id }) => id === value);
  }
  readonly salesOwners = computed(() => {
    const people = this.data()?.salespeople ?? [];
    return this.session.id() === 'relationship'
      ? people.filter(({ id }) => id === REPRESENTATIVE_OWNER_ID)
      : people;
  });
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
    const data = this.fullData();
    if (!data) return 'invalid-data';
    if (this.session.administrator()) return 'invalid-record';
    const visible = this.data();
    const { opportunityId, type } = draft;
    const opportunity = visible?.opportunities.find(({ id }) => id === opportunityId);
    if (opportunityId !== null && !opportunity) return 'invalid-record';
    // Capture the current contact so existing messages keep their link after reassignment.
    const contactId = opportunity?.contactId ?? draft.contactId;
    if (contactId !== null && !visible?.contacts.some(({ id }) => id === contactId))
      return 'invalid-record';
    if (contactId === null && this.session.restrictedCrm()) return 'invalid-record';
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
      {
        action: 'Log communication',
        record: message.id,
        text: `Communication logged: ${message.subject}`,
      },
    );
  }

  createHandoff(draft: HandoffDraft): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    if (!this.assistantAvailable()) return 'invalid-record';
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
      { action: 'Create handoff', record: message.id, text: `Handoff created: ${message.subject}` },
    );
  }

  markInquiryRead(id: string): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    const message = this.data()?.communications.find((record) => record.id === id);
    if (message?.type !== 'Inquiry') return 'invalid-record';
    if (message.status !== 'Unread') return 'unchanged';
    const updated: Communication = { ...message, status: 'Read' };
    return this.commit({ ...data, communications: upsert(data.communications, updated) });
  }

  /** Close the local handoff without changing its historical assignment. */
  resolveHandoff(id: string): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    const message = this.data()?.communications.find((record) => record.id === id);
    if (message?.type !== 'Handoff') return 'invalid-record';
    if (message.status !== 'Open') return 'unchanged';
    const updated: Communication = { ...message, status: 'Resolved' };
    return this.commit(
      { ...data, communications: upsert(data.communications, updated) },
      {
        action: 'Resolve handoff',
        record: message.id,
        text: `Handoff resolved: ${message.subject}`,
      },
    );
  }

  deleteCommunication(id: string, confirmed: boolean): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    const message = this.data()?.communications.find((record) => record.id === id);
    if (!message) return 'unchanged';
    if (!confirmed) return 'confirmation-required';
    return this.commit(
      { ...data, communications: data.communications.filter((record) => record.id !== id) },
      {
        action: 'Delete communication',
        record: message.id,
        text: `Communication deleted: ${message.subject}`,
      },
    );
  }

  saveActivity(draft: ActivityDraft, id: string | null): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    if (this.session.administrator()) return 'invalid-record';
    const previous = this.data()?.activities.find((record) => record.id === id);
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
      (activity.opportunityId === null
        ? this.session.requiresActivityLink()
        : !this.data()?.opportunities.some(({ id }) => id === activity.opportunityId)) ||
      !this.validActivityAssignee(activity, previous)
    )
      return 'invalid-record';
    return this.commit(
      { ...data, activities: upsert(data.activities, activity) },
      {
        action: previous ? 'Update activity' : 'Schedule activity',
        record: activity.id,
        text: `Activity ${previous ? 'updated' : 'scheduled'}: ${activity.title}`,
      },
    );
  }

  setActivityStatus(id: string, status: Activity['status']): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    const activity = this.data()?.activities.find((record) => record.id === id);
    if (!activity) return 'invalid-record';
    if (activity.status === status) return 'unchanged';
    const updated: Activity = {
      ...activity,
      status,
      completedDate: status === 'Done' ? this.dates.today() : null,
    };
    return this.commit(
      { ...data, activities: upsert(data.activities, updated) },
      {
        action: status === 'Done' ? 'Complete activity' : 'Reopen activity',
        record: activity.id,
        text: `Activity ${status === 'Done' ? 'completed' : 'reopened'}: ${activity.title}`,
      },
    );
  }

  deleteActivity(id: string, confirmed: boolean): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    const activity = this.data()?.activities.find((record) => record.id === id);
    if (!activity) return 'unchanged';
    if (!confirmed) return 'confirmation-required';
    return this.commit(
      { ...data, activities: data.activities.filter((record) => record.id !== id) },
      {
        action: 'Delete activity',
        record: activity.id,
        text: `Activity deleted: ${activity.title}`,
      },
    );
  }

  saveContact(input: Contact): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    const previous = data.contacts.find(({ id }) => id === input.id);
    if (
      this.session.administrator() ||
      (previous && !this.data()?.contacts.some(({ id }) => id === previous.id))
    )
      return 'invalid-record';
    const contact: Contact = {
      id: input.id,
      name: input.name.trim(),
      company: input.company.trim(),
      industry: input.industry.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      notes: input.notes.trim(),
      createdDate: previous?.createdDate ?? input.createdDate,
    };
    if (!contact.id.trim() || !validContact(contact)) return 'invalid-record';
    if (hasDuplicateEmail(contact, data.contacts)) return 'duplicate-email';
    const result = this.commit(
      { ...data, contacts: upsert(data.contacts, contact) },
      { action: 'Save contact', record: contact.id, text: `Contact saved: ${contact.name}` },
    );
    if (!previous) this.session.rememberCreatedContact(contact.id);
    return result;
  }

  deleteContact(id: string, confirmed: boolean): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    const contact = this.data()?.contacts.find((record) => record.id === id);
    if (!contact) return 'unchanged';
    if (contactHasLinks(data, id)) return 'linked-record';
    if (!confirmed) return 'confirmation-required';
    this.session.forgetCreatedContact(id);
    return this.commit(
      { ...data, contacts: data.contacts.filter((record) => record.id !== id) },
      { action: 'Delete contact', record: contact.id, text: `Contact deleted: ${contact.name}` },
    );
  }

  saveSalesperson(input: Salesperson): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    if (!this.session.canManageSalespeople()) return 'invalid-record';
    const previous = data.salespeople.find(({ id }) => id === input.id);
    if (
      this.session.id() === 'team-lead' &&
      (input.team.trim() !== DEMO_TEAM || (previous && previous.team !== DEMO_TEAM))
    )
      return 'invalid-record';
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
      { action: 'Save salesperson', record: person.id, text: `Salesperson saved: ${person.name}` },
    );
  }

  saveLead(draft: LeadDraft): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    if (!this.canSaveSale('leads', draft)) return 'invalid-record';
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
    return this.commit(
      { ...data, leads: upsert(data.leads, lead) },
      { action: 'Save lead', record: lead.id, text: `Lead saved: ${lead.title}` },
    );
  }

  changeLeadStatus(
    id: string,
    action: 'qualify' | 'archive' | 'restore',
    confirmed = false,
  ): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    if (!this.session.canEditSales()) return 'invalid-record';
    const lead = this.data()?.leads.find((record) => record.id === id);
    if (!lead || (action === 'restore' ? lead.status !== 'Archived' : !isActiveLead(lead))) {
      return 'invalid-record';
    }
    if (action === 'archive' && !confirmed) return 'confirmation-required';
    const status = { qualify: 'Qualified', archive: 'Archived', restore: 'New' } as const;
    const nextStatus = status[action];
    if (lead.status === nextStatus) return 'unchanged';
    return this.commit(
      { ...data, leads: upsert(data.leads, { ...lead, status: nextStatus }) },
      {
        action: 'Change lead status',
        record: lead.id,
        text: `Lead moved to ${nextStatus}: ${lead.title}`,
      },
    );
  }

  /** Save the Qualified opportunity and link the source lead in the same snapshot. */
  convertLead(id: string, opportunityId: string, draft: ConversionDraft): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    const lead = this.data()?.leads.find((record) => record.id === id);
    if (
      !lead ||
      !this.canSaveSale('opportunities', {
        id: opportunityId,
        contactId: lead.contactId,
        ownerId: draft.ownerId,
      }) ||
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
      { action: 'Convert lead', record: lead.id, text: `Lead converted: ${lead.title}` },
    );
  }

  saveOpportunity(draft: OpportunityDraft): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    if (!this.canSaveSale('opportunities', draft)) return 'invalid-record';
    const previous = data.opportunities.find(({ id }) => id === draft.id);
    const opportunity = buildOpportunity(
      draft,
      previous,
      this.dates.today(),
      data.preferences.autoProbability,
    );
    if (!opportunity || !validSalesReferences(data, opportunity)) return 'invalid-record';
    const stageChanged = previous && previous.stage !== opportunity.stage;
    return this.commit(
      { ...data, opportunities: upsert(data.opportunities, opportunity) },
      {
        action: stageChanged ? 'Change opportunity stage' : 'Save opportunity',
        record: opportunity.id,
        text: stageChanged
          ? `Opportunity moved to ${opportunity.stage}: ${opportunity.title}`
          : `Opportunity saved: ${opportunity.title}`,
      },
    );
  }

  moveOpportunity(id: string, stage: Stage, lossReason: string | null = null): ChangeResult {
    if (!this.session.canEditSales()) return 'invalid-record';
    const current = this.data()?.opportunities.find((record) => record.id === id);
    if (!current) return 'invalid-record';
    if (current.stage === stage) return 'unchanged';
    return this.saveOpportunity({ ...current, stage, lossReason });
  }

  deleteOpportunity(id: string, confirmed: boolean): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    if (!this.session.canEditSales()) return 'invalid-record';
    const opportunity = this.data()?.opportunities.find((record) => record.id === id);
    if (!opportunity) return 'unchanged';
    if (opportunityHasLinks(data, id)) return 'linked-record';
    if (!confirmed) return 'confirmation-required';
    return this.commit(
      { ...data, opportunities: data.opportunities.filter((record) => record.id !== id) },
      {
        action: 'Delete opportunity',
        record: opportunity.id,
        text: `Opportunity deleted: ${opportunity.title}`,
      },
    );
  }

  savePreferences(preferences: unknown): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    if (!this.session.canManageSettings() || !validPreferences(preferences))
      return 'invalid-record';
    const { pipelineView, autoProbability, assistantEnabled } = preferences;
    if (
      data.preferences.pipelineView === pipelineView &&
      data.preferences.autoProbability === autoProbability &&
      data.preferences.assistantEnabled === assistantEnabled
    )
      return 'unchanged';
    return this.commit(
      { ...data, preferences: { pipelineView, autoProbability, assistantEnabled } },
      {
        action: 'Save preferences',
        record: 'Settings',
        text: `Pipeline: ${pipelineView === 'board' ? 'Board' : 'List'}. Automatic stage probability: ${autoProbability ? 'enabled' : 'disabled'}. Assistant: ${assistantEnabled ? 'enabled' : 'disabled'}.`,
      },
    );
  }

  setDemoGrant(value: unknown, enabled: boolean, confirmed: boolean): ChangeResult {
    const data = this.fullData();
    if (!data) return 'invalid-data';
    const persona = DEMO_PERSONAS.find(({ id }) => id === value);
    if (
      !this.session.administrator() ||
      !persona ||
      persona.id === 'administrator' ||
      typeof enabled !== 'boolean'
    ) {
      return 'invalid-record';
    }
    if (data.demoGrants[persona.id] === enabled) return 'unchanged';
    if (confirmed !== true) return 'confirmation-required';
    return this.commit(
      { ...data, demoGrants: { ...data.demoGrants, [persona.id]: enabled } },
      {
        action: enabled ? 'Enable persona' : 'Revoke persona',
        record: persona.id,
        text: `${persona.name} — ${enabled ? 'Enabled' : 'Revoked'}.`,
      },
    );
  }

  setAssistantMode(mode: AssistantMode): ChangeResult {
    if (!this.assistantAvailable()) return 'invalid-record';
    const data = this.data();
    if (!data) return 'invalid-data';
    if (data.assistant.mode === mode) return 'unchanged';
    return this.commit({ ...data, assistant: { ...data.assistant, mode } });
  }

  appendAssistantMessages(messages: readonly AssistantMessage[]): ChangeResult {
    if (!this.assistantAvailable()) return 'invalid-record';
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
    if (!this.session.canManageSettings()) return null;
    const data = this.fullData();
    return data ? this.repository.backup(data) : null;
  }

  reset(confirmed: boolean): void {
    if (!this.session.canManageSettings()) return;
    this.state.set(this.repository.reset(confirmed, this.state()));
  }

  private canSaveSale(
    collection: 'leads' | 'opportunities',
    { id, ownerId, contactId }: { id: string; ownerId: string | null; contactId: string },
  ): boolean {
    if (!this.session.canEditSales()) return false;
    if (!this.session.requiresScopedAssignee()) return true;
    const visible = this.data();
    return (
      !!visible &&
      visible.contacts.some((contact) => contact.id === contactId) &&
      visible.salespeople.some((person) => person.id === ownerId) &&
      (!this.fullData()?.[collection].some((record) => record.id === id) ||
        visible[collection].some((record) => record.id === id))
    );
  }

  private validActivityAssignee(activity: Activity, previous: Activity | undefined): boolean {
    const { ownerId, opportunityId } = activity;
    if (
      this.session.requiresScopedAssignee() &&
      opportunityId !== null &&
      ownerId === previous?.ownerId
    )
      return true;
    return ownerId === null
      ? !this.session.requiresScopedAssignee()
      : !!this.data()?.salespeople.some(({ id }) => id === ownerId);
  }

  private commit(data: CrmData, change?: AuditChange): ChangeResult {
    const audit = change
      ? [
          {
            time: this.dates.now().toISOString(),
            actor: this.session.persona()?.name ?? 'Signed-out workspace',
            ...change,
          },
          ...data.audit,
        ]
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
