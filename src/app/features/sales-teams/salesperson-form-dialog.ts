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

import { type Salesperson, SALES_ROLES, type SalesRole } from '../../domain/crm';
import { DEMO_TEAM } from '../../domain/demo-persona';
import { CrmStore } from '../../state/crm-store';
import { emailValidator, injectDraftGuard, textValidator } from '../../shared/record-form';

@Component({
  selector: 'app-salesperson-form-dialog',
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
  templateUrl: './salesperson-form-dialog.html',
  styleUrl: '../../shared/record-dialog.scss',
})
export class SalespersonFormDialog {
  private readonly store = inject(CrmStore);
  private readonly feedback = inject(Feedback);
  private readonly ref = inject(MatDialogRef);
  protected readonly fixedTeam = this.store.session.id() === 'team-lead' ? DEMO_TEAM : null;
  protected readonly roles = SALES_ROLES;
  protected readonly record = inject<Salesperson | null>(MAT_DIALOG_DATA);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    name: this.fb.control(this.record?.name ?? '', textValidator('Full name', 'name', true)),
    email: this.fb.control(
      this.record?.email ?? '',
      emailValidator(this.record?.id ?? '', () => this.store.data()?.salespeople ?? [], true),
    ),
    team: this.fb.control(this.fixedTeam ?? this.record?.team ?? '', (control) =>
      control.value.trim() ? null : { message: 'Team is required.' },
    ),
    role: this.fb.control<SalesRole>(this.record?.role ?? 'Sales Representative'),
  });
  protected readonly cancel = injectDraftGuard(this.form);
  protected save() {
    if (this.ref.getState() !== MatDialogState.OPEN) return;
    this.form.controls.email.updateValueAndValidity();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const result = this.store.saveSalesperson({
      ...this.form.getRawValue(),
      id: this.record?.id ?? crypto.randomUUID(),
    });
    if (result !== 'saved') {
      this.feedback.error('Unable to save salesperson.');
      return;
    }
    this.ref.close();
    this.feedback.success(this.record ? 'Salesperson updated.' : 'Salesperson added.');
  }
}
