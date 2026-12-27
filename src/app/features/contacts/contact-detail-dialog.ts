import { Component, computed, inject } from '@angular/core';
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
import { recordDialog } from '../../shared/record-form';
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
  private readonly store = inject(CrmStore);
  private readonly dialog = inject(MatDialog);
  protected readonly contact = computed(() =>
    this.store.data()?.contacts.find((c) => c.id === this.id),
  );
  protected readonly related = computed(() => {
    const data = this.store.data();
    if (!data) return [];
    return [
      ...data.opportunities
        .filter((o) => o.contactId === this.id)
        .map((o) => ({ id: 'opportunity-' + o.id, title: o.title, status: o.stage })),
      ...data.leads
        .filter((l) => l.contactId === this.id)
        .map((l) => ({ id: 'lead-' + l.id, title: l.title, status: l.status })),
    ];
  });
  protected edit() {
    this.dialog.open(ContactFormDialog, {
      ...recordDialog,
      autoFocus: 'input',
      data: this.contact(),
    });
  }
}
