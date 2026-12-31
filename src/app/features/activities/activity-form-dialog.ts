import { Component, inject } from '@angular/core';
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
import { REPRESENTATIVE_OWNER_ID } from '../../domain/demo-persona';
import { LocalDateProvider } from '../../core/local-date-provider';
import { ACTIVITY_TYPES, type Activity, type ActivityType } from '../../domain/crm';
import { addCalendarDays, isLocalDate } from '../../domain/local-date';
import { injectDraftGuard, textValidator } from '../../shared/record-form';
import { CrmStore } from '../../state/crm-store';

export interface ActivityFormData {
  record?: Activity;
  opportunityId?: string;
}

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
  templateUrl: './activity-form-dialog.html',
  styleUrl: '../../shared/record-dialog.scss',
})
export class ActivityFormDialog {
  private readonly feedback = inject(Feedback);
  private readonly ref = inject(MatDialogRef);
  private readonly dates = inject(LocalDateProvider);
  private readonly data = inject<ActivityFormData>(MAT_DIALOG_DATA);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly store = inject(CrmStore);
  protected readonly record = this.data.record;
  protected readonly types = ACTIVITY_TYPES;
  protected readonly form = this.fb.group({
    title: this.fb.control(this.record?.title ?? '', textValidator('Activity title', 'name', true)),
    type: this.fb.control<ActivityType>(this.record?.type ?? 'Call'),
    opportunityId: this.fb.control(
      this.record?.opportunityId ?? this.data.opportunityId ?? '',
      ({ value }) =>
        this.store.session.requiresActivityLink() && !value ? { required: true } : null,
    ),
    ownerId: this.fb.control(
      this.record ? (this.record.ownerId ?? '') : this.defaultOwner(),
      ({ value }) =>
        this.store.session.requiresScopedAssignee() &&
        !value &&
        !(this.record?.opportunityId && this.record.ownerId === null)
          ? { required: true }
          : null,
    ),
    dueDate: this.fb.control(
      this.record?.dueDate ?? addCalendarDays(this.dates.today(), 1),
      ({ value }) => (isLocalDate(value) ? null : { date: true }),
    ),
    notes: this.fb.control(this.record?.notes ?? '', textValidator('Notes', 'message')),
  });
  protected readonly cancel = injectDraftGuard(this.form);

  protected save() {
    if (this.ref.getState() !== MatDialogState.OPEN) return;
    const { dueDate, ownerId, opportunityId, ...fields } = this.form.getRawValue();
    if (this.form.invalid || !isLocalDate(dueDate)) {
      this.form.markAllAsTouched();
      return;
    }
    const result = this.store.saveActivity(
      { ...fields, dueDate, ownerId: ownerId || null, opportunityId: opportunityId || null },
      this.record?.id ?? null,
    );
    if (result !== 'saved') {
      this.feedback.error(
        this.store.session.requiresActivityLink()
          ? 'Select a visible opportunity for this activity.'
          : this.store.session.requiresScopedAssignee()
            ? 'Check the opportunity and choose an in-scope salesperson.'
            : 'Unable to save activity.',
      );
      return;
    }
    this.ref.close();
    this.feedback.success(this.record ? 'Activity updated.' : 'Activity scheduled.');
  }

  protected hasOutsideAssignee(id: string): boolean {
    return !this.store.data()?.salespeople.some((person) => person.id === id);
  }

  private defaultOwner() {
    const data = this.store.data();
    const ownerId = data?.opportunities.find(({ id }) => id === this.data.opportunityId)?.ownerId;
    if (data?.salespeople.some(({ id }) => id === ownerId)) return ownerId ?? '';
    return data?.salespeople.find(({ id }) => id === REPRESENTATIVE_OWNER_ID)?.id ?? '';
  }
}
