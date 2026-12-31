import { Component, computed, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogClose,
  MatDialogContent,
  MatDialogTitle,
} from '@angular/material/dialog';
import { Confirmation } from '../../core/confirmation';
import { Feedback } from '../../core/feedback';
import { isActiveLead, leadScore } from '../../domain/crm-rules';
import { formatAmount } from '../../domain/money';
import { openScopedDialog } from '../../shared/record-form';
import { SalesRecordActions } from '../sales-records/sales-record-actions';
import { salesRecordPeople } from '../../shared/sales-record-list';
import { CrmStore } from '../../state/crm-store';
import {
  OpportunityDetailDialog,
  opportunityDetailDialogConfig,
} from '../pipeline/opportunity-detail-dialog';

@Component({
  imports: [MatButton, MatDialogClose, MatDialogContent, MatDialogTitle],
  templateUrl: './lead-detail-dialog.html',
  styleUrls: ['../../shared/record-dialog.scss', '../../shared/sales-record-detail.scss'],
})
export class LeadDetailDialog {
  private readonly id = inject<string>(MAT_DIALOG_DATA);
  protected readonly store = inject(CrmStore);
  private readonly scope = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);
  private readonly salesRecords = inject(SalesRecordActions);
  private readonly confirmation = inject(Confirmation);
  private readonly feedback = inject(Feedback);
  protected readonly details = computed(() => {
    const data = this.store.data();
    const record = data?.leads.find(({ id }) => id === this.id);
    const contact = data?.contacts.find(({ id }) => id === record?.contactId);
    if (!data || !record || !contact) return null;
    return {
      record,
      ...salesRecordPeople(data, record),
      active: isActiveLead(record),
      score: leadScore(record, contact),
      amount: formatAmount(record.valueMinor, data.currency),
      converted: data.opportunities.find(({ id }) => id === record.convertedOpportunityId),
    };
  });

  protected openForm(kind: 'lead' | 'conversion') {
    const record = this.details()?.record;
    if (!record) return;
    openScopedDialog(this.scope, this.salesRecords.open({ kind, record }));
  }

  protected openOpportunity(id: string) {
    openScopedDialog(
      this.scope,
      this.dialog.open(OpportunityDetailDialog, { ...opportunityDetailDialogConfig, data: id }),
    );
  }

  protected update(action: 'qualify' | 'restore', focus: HTMLElement) {
    if (this.store.changeLeadStatus(this.id, action) === 'saved') {
      focus.focus();
      this.feedback.success(action === 'qualify' ? 'Lead qualified.' : 'Lead restored.');
    }
  }

  protected archive(focus: HTMLElement) {
    const detail = this.details();
    if (!detail?.active) return;
    this.confirmation
      .confirm({
        title: 'Archive lead?',
        message: `Archive ${detail.record.title}? You can restore it later.`,
        confirmLabel: 'Archive',
      })
      .pipe(takeUntilDestroyed(this.scope))
      .subscribe((confirmed) => {
        if (!confirmed) return;
        if (this.store.changeLeadStatus(this.id, 'archive', true) === 'saved') {
          focus.focus();
          this.feedback.success('Lead archived.');
        }
      });
  }
}
