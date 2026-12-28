import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { Confirmation } from '../../core/confirmation';
import { Feedback } from '../../core/feedback';
import { CrmStore } from '../../state/crm-store';

@Component({
  imports: [
    DatePipe,
    MatButton,
    MatDialogActions,
    MatDialogClose,
    MatDialogContent,
    MatDialogTitle,
  ],
  templateUrl: './communication-detail-dialog.html',
  styleUrls: [
    '../../shared/record-dialog.scss',
    '../../shared/sales-record-detail.scss',
    './communication-badges.scss',
  ],
})
export class CommunicationDetailDialog {
  private readonly id = inject<string>(MAT_DIALOG_DATA);
  private readonly store = inject(CrmStore);
  private readonly ref = inject(MatDialogRef);
  private readonly confirmation = inject(Confirmation);
  private readonly feedback = inject(Feedback);
  private readonly scope = inject(DestroyRef);
  protected readonly details = computed(() => {
    const data = this.store.data();
    const message = data?.communications.find(({ id }) => id === this.id);
    if (!data || !message) return null;
    return {
      message,
      contact: data.contacts.find(({ id }) => id === message.contactId),
      opportunity: data.opportunities.find(({ id }) => id === message.opportunityId),
    };
  });

  protected resolve() {
    if (this.store.resolveHandoff(this.id) !== 'saved') {
      this.feedback.error('Unable to resolve handoff.');
      return;
    }
    this.ref.close();
    this.feedback.success('Handoff resolved.');
  }

  protected remove() {
    const message = this.details()?.message;
    if (!message) return;
    this.confirmation
      .confirm({
        title: 'Delete communication?',
        message: `Permanently remove ${message.subject}?`,
        confirmLabel: 'Delete',
      })
      .pipe(takeUntilDestroyed(this.scope))
      .subscribe((confirmed) => {
        if (!confirmed) return;
        if (this.store.deleteCommunication(this.id, true) !== 'saved') {
          this.feedback.error('Unable to delete communication.');
          return;
        }
        this.ref.close();
        this.feedback.success('Communication deleted.');
      });
  }
}
