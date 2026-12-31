import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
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
import { LOGGABLE_TYPES } from '../../domain/crm';
import { injectDraftGuard, textValidator } from '../../shared/record-form';
import { CrmStore, type CommunicationDraft } from '../../state/crm-store';

export type CommunicationDefaults = Pick<CommunicationDraft, 'subject' | 'type' | 'body'>;
type CommunicationFormData =
  string | null | (CommunicationDefaults & Pick<CommunicationDraft, 'opportunityId'>);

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
  templateUrl: './communication-form-dialog.html',
  styleUrl: '../../shared/record-dialog.scss',
})
export class CommunicationFormDialog {
  private readonly ref = inject(MatDialogRef);
  private readonly feedback = inject(Feedback);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly data = inject<CommunicationFormData>(MAT_DIALOG_DATA);
  private readonly defaults = typeof this.data === 'string' ? null : this.data;
  protected readonly store = inject(CrmStore);
  protected readonly types = LOGGABLE_TYPES;
  protected readonly form = this.fb.group({
    subject: this.fb.control(
      this.defaults?.subject ?? '',
      textValidator('Subject', 'subject', true),
    ),
    type: this.fb.control<CommunicationDraft['type']>(this.defaults?.type ?? 'Note'),
    opportunityId: this.fb.control(
      typeof this.data === 'string' ? this.data : (this.data?.opportunityId ?? ''),
    ),
    contactId: this.fb.control(''),
    body: this.fb.control(this.defaults?.body ?? '', textValidator('Message', 'message', true)),
  });
  protected readonly cancel = injectDraftGuard(this.form);
  private readonly opportunityId = toSignal(this.form.controls.opportunityId.valueChanges, {
    initialValue: this.form.controls.opportunityId.value,
  });
  protected readonly linkedContact = computed(() => {
    const data = this.store.data();
    const opportunity = data?.opportunities.find(({ id }) => id === this.opportunityId());
    return data?.contacts.find(({ id }) => id === opportunity?.contactId);
  });

  protected save() {
    if (this.ref.getState() !== MatDialogState.OPEN) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { contactId, opportunityId, ...fields } = this.form.getRawValue();
    if (this.store.session.restrictedCrm() && !contactId && !opportunityId) {
      this.feedback.error(
        'Select a visible opportunity or contact before logging a communication.',
      );
      return;
    }
    const result = this.store.logCommunication({
      ...fields,
      contactId: contactId || null,
      opportunityId: opportunityId || null,
    });
    if (result !== 'saved') {
      this.feedback.error('Unable to log communication. Check the selected records.');
      return;
    }
    this.ref.close();
    this.feedback.success('Communication logged locally.');
  }
}
