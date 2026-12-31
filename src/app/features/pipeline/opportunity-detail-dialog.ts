import { DatePipe } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { Confirmation } from '../../core/confirmation';
import { Feedback } from '../../core/feedback';
import { LocalDateProvider } from '../../core/local-date-provider';
import { STAGES } from '../../domain/crm';
import { activityCategory, isOpenOpportunity, opportunityHasLinks } from '../../domain/crm-rules';
import { formatAmount } from '../../domain/money';
import { openScopedDialog, recordDialog } from '../../shared/record-form';
import { SalesRecordActions } from '../sales-records/sales-record-actions';
import { salesRecordPeople } from '../../shared/sales-record-list';
import { CrmStore } from '../../state/crm-store';
import { injectActivityActions } from '../activities/activity-actions';
import { injectCommunicationActions } from '../inbox/communication-actions';
import { injectOpportunityMove } from './opportunity-actions';

// Default Material autofocus can reset focus when the opening animation ends.
export const opportunityDetailDialogConfig = { ...recordDialog, autoFocus: false };

@Component({
  imports: [DatePipe, MatButton, MatDialogClose, MatDialogContent, MatDialogTitle],
  templateUrl: './opportunity-detail-dialog.html',
  styleUrls: ['../../shared/record-dialog.scss', '../../shared/sales-record-detail.scss'],
})
export class OpportunityDetailDialog {
  private readonly id = inject<string>(MAT_DIALOG_DATA);
  protected readonly store = inject(CrmStore);
  private readonly dates = inject(LocalDateProvider);
  private readonly scope = inject(DestroyRef);
  private readonly ref = inject(MatDialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly closeControl = viewChild<ElementRef<HTMLButtonElement>>('closeControl');
  private readonly salesRecords = inject(SalesRecordActions);
  private readonly confirmation = inject(Confirmation);
  private readonly feedback = inject(Feedback);
  protected readonly stages = STAGES;
  protected readonly move = injectOpportunityMove();
  protected readonly activityActions = injectActivityActions();
  protected readonly communications = injectCommunicationActions();

  constructor() {
    afterNextRender(() => {
      const host = this.host.nativeElement;
      if (!host.contains(host.ownerDocument.activeElement)) {
        this.closeControl()?.nativeElement.focus();
      }
    });
  }

  protected readonly details = computed(() => {
    const data = this.store.data();
    const record = data?.opportunities.find(({ id }) => id === this.id);
    if (!data || !record) return null;
    const today = this.dates.today();
    return {
      record,
      ...salesRecordPeople(data, record),
      amount: formatAmount(record.valueMinor, data.currency),
      overdue: isOpenOpportunity(record) && record.expectedCloseDate < today,
      linked: opportunityHasLinks(data, this.id),
      tasks: data.activities
        .filter(({ opportunityId }) => opportunityId === this.id)
        .map((activity) => ({ ...activity, category: activityCategory(activity, today) })),
      messages: data.communications
        .filter(({ opportunityId }) => opportunityId === this.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    };
  });

  protected edit() {
    const record = this.details()?.record;
    if (!record) return;
    openScopedDialog(this.scope, this.salesRecords.open({ kind: 'opportunity', record }));
  }

  protected remove() {
    const details = this.details();
    if (!details || this.store.deleteOpportunity(this.id, false) !== 'confirmation-required')
      return;
    this.confirmation
      .confirm({
        title: 'Delete opportunity?',
        message: `Permanently remove ${details.record.title}?`,
        confirmLabel: 'Delete',
      })
      .pipe(takeUntilDestroyed(this.scope))
      .subscribe((confirmed) => {
        if (!confirmed) return;
        if (this.store.deleteOpportunity(this.id, true) === 'saved') {
          this.ref.close();
          this.feedback.success('Opportunity deleted.');
        } else {
          this.feedback.error('This opportunity can no longer be deleted.');
        }
      });
  }
}
