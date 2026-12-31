import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { COMMUNICATION_TYPES } from '../../domain/crm';
import { canCloseRecordDraft } from '../../shared/record-form';
import { matches } from '../../shared/record-list';
import { CrmStore } from '../../state/crm-store';
import { injectCommunicationActions } from './communication-actions';

@Component({
  imports: [DatePipe, MatButton],
  templateUrl: './inbox-page.html',
  styleUrls: [
    '../../shared/record-list.scss',
    '../../shared/sales-record-page.scss',
    './communication-badges.scss',
  ],
})
export class InboxPage {
  private readonly dialog = inject(MatDialog);
  protected readonly store = inject(CrmStore);
  protected readonly actions = injectCommunicationActions();
  protected readonly types = COMMUNICATION_TYPES;
  protected readonly query = signal('');
  protected readonly type = signal('');
  protected readonly canClear = computed(() => this.query() !== '' || this.type() !== '');

  protected clearFilters(search: HTMLInputElement): void {
    this.query.set('');
    this.type.set('');
    search.focus();
  }

  protected readonly rows = computed(() => {
    const data = this.store.data();
    if (!data) return [];
    const companies = new Map(data.contacts.map(({ id, company }) => [id, company]));
    const opportunities = new Map(data.opportunities.map(({ id, title }) => [id, title]));
    const type = this.type();
    const query = this.query();
    return data.communications
      .filter((message) => !type || message.type === type)
      .map((message) => ({
        message,
        company: companies.get(message.contactId ?? '') ?? '',
        opportunity: opportunities.get(message.opportunityId ?? ''),
      }))
      .filter(({ message, company }) =>
        matches(query, message.subject, message.body, company, message.type, message.status),
      )
      .sort((a, b) => b.message.date.localeCompare(a.message.date));
  });

  canLeave() {
    return canCloseRecordDraft(this.dialog);
  }
}
