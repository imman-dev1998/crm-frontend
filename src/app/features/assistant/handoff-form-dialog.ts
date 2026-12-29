import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogState,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Feedback } from '../../core/feedback';
import { injectDraftGuard, textValidator } from '../../shared/record-form';
import { CrmStore } from '../../state/crm-store';

@Component({
  imports: [
    ReactiveFormsModule,
    MatButton,
    MatDialogTitle,
    MatDialogActions,
    MatDialogContent,
    MatFormField,
    MatLabel,
    MatError,
    MatInput,
  ],
  templateUrl: './handoff-form-dialog.html',
  styleUrl: '../../shared/record-dialog.scss',
})
export class HandoffFormDialog {
  private readonly ref = inject<MatDialogRef<HandoffFormDialog, boolean>>(MatDialogRef);
  private readonly feedback = inject(Feedback);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly store = inject(CrmStore);
  protected readonly form = this.fb.group({
    subject: this.fb.control('CRM assistance request', textValidator('Subject', 'subject', true)),
    ownerId: this.fb.control(
      this.store.data()?.salespeople.find(({ id }) => id === 'u1')?.id ?? '',
      Validators.required,
    ),
    body: this.fb.control(
      inject<string>(MAT_DIALOG_DATA),
      textValidator('Request details', 'message', true),
    ),
  });
  protected readonly cancel = injectDraftGuard(this.form);

  protected save() {
    if (this.ref.getState() !== MatDialogState.OPEN) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.store.createHandoff(this.form.getRawValue()) !== 'saved') {
      this.feedback.error('Unable to create the handoff. Check the selected salesperson.');
      return;
    }
    this.ref.close(true);
  }
}
