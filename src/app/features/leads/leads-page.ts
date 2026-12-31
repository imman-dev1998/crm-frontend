import {
  Component,
  computed,
  linkedSignal,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatSort, MatSortHeader, type Sort } from '@angular/material/sort';
import type { Observable } from 'rxjs';
import { LEAD_STATUSES, type Lead } from '../../domain/crm';
import { isActiveLead, leadScore, sumAmounts } from '../../domain/crm-rules';
import { formatAmount } from '../../domain/money';
import { canCloseRecordDraft, openScopedDialog, recordDialog } from '../../shared/record-form';
import { matches } from '../../shared/record-list';
import { salesRecordPeople, sortSalesRows } from '../../shared/sales-record-list';
import { CrmStore } from '../../state/crm-store';
import { SalesRecordActions } from '../sales-records/sales-record-actions';
import { LeadDetailDialog } from './lead-detail-dialog';

@Component({
  imports: [MatButton, MatSort, MatSortHeader],
  templateUrl: './leads-page.html',
  styleUrls: ['../../shared/record-list.scss', '../../shared/sales-record-page.scss'],
})
export class LeadsPage {
  protected readonly store = inject(CrmStore);
  private readonly dialog = inject(MatDialog);
  private readonly salesRecords = inject(SalesRecordActions);
  private readonly scope = inject(DestroyRef);
  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');
  protected readonly statuses = LEAD_STATUSES;
  protected readonly query = signal('');
  protected readonly status = signal('all');
  protected readonly owner = linkedSignal({
    source: this.store.session.id,
    computation: () => 'all',
  });
  protected readonly canClear = computed(
    () => this.query() !== '' || this.status() !== 'all' || this.owner() !== 'all',
  );

  protected clearFilters(search: HTMLInputElement): void {
    this.query.set('');
    this.status.set('all');
    this.owner.set('all');
    search.focus();
  }

  protected readonly sort = signal<Sort>({ active: '', direction: '' });

  protected readonly rows = computed(() => {
    const data = this.store.data();
    if (!data) return [];
    const query = this.query();
    const status = this.status();
    const owner = this.owner();
    const contacts = new Map(data.contacts.map((contact) => [contact.id, contact]));
    const rows = data.leads.flatMap((lead) => {
      const contact = contacts.get(lead.contactId);
      if (
        !contact ||
        (status !== 'all' && status !== lead.status) ||
        (owner !== 'all' && owner !== (lead.ownerId ?? ''))
      )
        return [];
      const people = salesRecordPeople(data, lead);
      if (!matches(query, lead.title, people.company, people.contact, lead.source, people.owner))
        return [];
      return [
        {
          lead,
          ...people,
          score: leadScore(lead, contact),
          amount: formatAmount(lead.valueMinor, data.currency),
        },
      ];
    });
    return sortSalesRows(rows, this.sort(), {
      title: ({ lead }) => lead.title,
      status: ({ lead }) => lead.status,
      score: ({ score }) => score,
      value: ({ lead }) => lead.valueMinor,
      source: ({ lead }) => lead.source,
      owner: ({ owner }) => owner,
    });
  });

  protected readonly kpis = computed(() => {
    const currency = this.store.currency();
    if (!currency) return [];
    const leads = this.rows().map(({ lead }) => lead);
    return [
      { label: 'New leads', value: leads.filter(({ status }) => status === 'New').length },
      { label: 'Qualified', value: leads.filter(({ status }) => status === 'Qualified').length },
      { label: 'Converted', value: leads.filter(({ status }) => status === 'Converted').length },
      {
        label: 'Lead value',
        value: formatAmount(sumAmounts(leads.filter(isActiveLead)), currency),
      },
    ];
  });

  canLeave() {
    return canCloseRecordDraft(this.dialog);
  }

  protected edit(record?: Lead) {
    const ref = openScopedDialog(this.scope, this.salesRecords.open({ kind: 'lead', record }));
    if (record) this.focusIfHidden(ref.afterClosed(), record.id);
  }

  protected convert(record: Lead) {
    openScopedDialog(this.scope, this.salesRecords.open({ kind: 'conversion', record }));
  }

  protected details(id: string) {
    const ref = openScopedDialog(
      this.scope,
      this.dialog.open(LeadDetailDialog, { ...recordDialog, data: id }),
    );
    this.focusIfHidden(ref.afterClosed(), id);
  }

  private focusIfHidden(closed: Observable<unknown>, id: string) {
    closed.pipe(takeUntilDestroyed(this.scope)).subscribe(() => {
      if (!this.rows().some(({ lead }) => lead.id === id)) this.search()?.nativeElement.focus();
    });
  }
}
