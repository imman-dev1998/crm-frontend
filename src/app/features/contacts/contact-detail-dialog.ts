import { Component, computed, DestroyRef, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogTitle,
  MatDialogContent,
  MatDialogClose,
} from '@angular/material/dialog';
import { CrmStore } from '../../state/crm-store';
import { openScopedDialog, recordDialog } from '../../shared/record-form';
import { SalesRecordActions } from '../sales-records/sales-record-actions';
import { LeadDetailDialog } from '../leads/lead-detail-dialog';
import {
  OpportunityDetailDialog,
  opportunityDetailDialogConfig,
} from '../pipeline/opportunity-detail-dialog';
import { ContactFormDialog } from './contact-form-dialog';

@Component({
  selector: 'app-contact-detail-dialog',
  imports: [MatButton, MatDialogTitle, MatDialogContent, MatDialogClose, DatePipe],
  templateUrl: './contact-detail-dialog.html',
  styleUrl: '../../shared/record-dialog.scss',
  styles: `
    h3 {
      margin: 18px 0 6px;
    }
    p {
      white-space: pre-wrap;
    }
    .related {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-top: 1px solid var(--crm-border);
      padding: 10px 0;
    }
    .related-actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--crm-gap-controls);
      margin-bottom: 8px;
    }
    .related button {
      min-width: 0;
      height: auto;
      min-height: 35px;
      text-align: start;
      white-space: normal;
    }
    span {
      background: var(--crm-badge-neutral-bg);
      color: var(--crm-badge-neutral-text);
      border-radius: var(--crm-radius-badge);
      font-size: 12px;
      padding: 3px 8px;
    }
  `,
})
export class ContactDetailDialog {
  private readonly id = inject<string>(MAT_DIALOG_DATA);
  protected readonly store = inject(CrmStore);
  private readonly dialog = inject(MatDialog);
  private readonly salesRecords = inject(SalesRecordActions);
  private readonly scope = inject(DestroyRef);
  protected readonly contact = computed(() =>
    this.store.data()?.contacts.find((c) => c.id === this.id),
  );
  protected readonly related = computed(() => {
    const data = this.store.data();
    if (!data) return [];
    return [
      ...data.opportunities
        .filter((o) => o.contactId === this.id)
        .map((o) => ({ id: o.id, kind: 'opportunity' as const, title: o.title, status: o.stage })),
      ...data.leads
        .filter((l) => l.contactId === this.id)
        .map((l) => ({ id: l.id, kind: 'lead' as const, title: l.title, status: l.status })),
    ];
  });
  protected edit() {
    this.dialog.open(ContactFormDialog, {
      ...recordDialog,
      autoFocus: 'input',
      data: this.contact(),
    });
  }

  protected createRelated(kind: 'lead' | 'opportunity') {
    openScopedDialog(this.scope, this.salesRecords.open({ kind, contactId: this.id }));
  }

  protected openRelated(kind: 'lead' | 'opportunity', id: string) {
    const component = kind === 'lead' ? LeadDetailDialog : OpportunityDetailDialog;
    openScopedDialog(
      this.scope,
      this.dialog.open<LeadDetailDialog | OpportunityDetailDialog>(component, {
        ...(kind === 'lead' ? recordDialog : opportunityDetailDialogConfig),
        data: id,
      }),
    );
  }
}
