import { Service, computed, inject, signal } from '@angular/core';
import { LocalDateProvider } from '../core/local-date-provider';
import { retainHistory } from '../data-access/crm-snapshot';
import { LocalCrmRepository } from '../data-access/local-crm-repository';
import type { AssistantMessage, AssistantMode, Contact, CrmData, Salesperson } from '../domain/crm';
import {
  contactHasLinks,
  dueActivities,
  isActiveLead,
  opportunityMetrics,
  sumAmounts,
} from '../domain/crm-rules';
import { hasDuplicateEmail, validContact, validSalesperson } from '../domain/validation';

export type ChangeResult =
  | 'saved'
  | 'unchanged'
  | 'invalid-data'
  | 'invalid-record'
  | 'duplicate-email'
  | 'linked-record'
  | 'confirmation-required';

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
  readonly due = computed(() => dueActivities(this.data()?.activities ?? [], this.dates.today()));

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
    this.state.set({ data: next, status: this.repository.save(next) });
    return 'saved';
  }
}

function upsert<T extends { readonly id: string }>(
  records: readonly T[],
  updated: T,
): readonly T[] {
  return records.some(({ id }) => id === updated.id)
    ? records.map((record) => (record.id === updated.id ? updated : record))
    : [...records, updated];
}
