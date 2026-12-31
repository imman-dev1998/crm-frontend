import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogRef,
  MatDialogState,
  MatDialogTitle,
  MatDialogActions,
  MatDialogContent,
} from '@angular/material/dialog';
import { MatFormField, MatLabel, MatError } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Feedback } from '../../core/feedback';
import { LocalDateProvider } from '../../core/local-date-provider';
import { type Contact } from '../../domain/crm';
import { CrmStore } from '../../state/crm-store';
import { emailValidator, injectDraftGuard, textValidator } from '../../shared/record-form';

@Component({
  selector: 'app-contact-form-dialog',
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
  templateUrl: './contact-form-dialog.html',
  styleUrl: '../../shared/record-dialog.scss',
})
export class ContactFormDialog {
  protected readonly store = inject(CrmStore);
  private readonly feedback = inject(Feedback);
  private readonly ref = inject(MatDialogRef);
  private readonly dates = inject(LocalDateProvider);
  protected readonly record = inject<Contact | null>(MAT_DIALOG_DATA);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    company: this.fb.control(this.record?.company ?? '', textValidator('Company', 'name', true)),
    name: this.fb.control(this.record?.name ?? '', textValidator('Contact name', 'name', true)),
    email: this.fb.control(
      this.record?.email ?? '',
      emailValidator(this.record?.id ?? '', () => this.store.data()?.contacts ?? [], false),
    ),
    phone: this.fb.control(this.record?.phone ?? '', textValidator('Phone', 'phone', false)),
    industry: this.fb.control(this.record?.industry ?? ''),
    notes: this.fb.control(this.record?.notes ?? '', textValidator('Notes', 'message', false)),
  });
  protected readonly cancel = injectDraftGuard(this.form);
  protected save() {
    if (this.ref.getState() !== MatDialogState.OPEN) return;
    this.form.controls.email.updateValueAndValidity();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const result = this.store.saveContact({
      ...this.form.getRawValue(),
      id: this.record?.id ?? crypto.randomUUID(),
      createdDate: this.record?.createdDate ?? this.dates.today(),
    });
    if (result !== 'saved') {
      this.feedback.error('Unable to save contact.');
      return;
    }
    this.ref.close();
    this.feedback.success(
      this.record
        ? 'Contact updated.'
        : this.store.session.restrictedCrm()
          ? 'Contact saved. An unlinked contact is visible in this preview until you switch personas, sign out, or refresh. You can still find it signed out.'
          : 'Contact created.',
    );
  }
}
