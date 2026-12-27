import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
import { MatOption, MatSelect } from '@angular/material/select';
import { Router } from '@angular/router';
import { Feedback } from '../core/feedback';
import { LocalDateProvider } from '../core/local-date-provider';
import {
  PRIORITIES,
  SOURCES,
  STAGES,
  type Lead,
  type LeadStatus,
  type Opportunity,
  type Stage,
} from '../domain/crm';
import { isOpenOpportunity, STAGE_PROBABILITIES } from '../domain/crm-rules';
import { addCalendarDays, isLocalDate } from '../domain/local-date';
import { amountDecimal, parseAmountMinor } from '../domain/money';
import { isProbability } from '../domain/validation';
import type { PipelineEntry } from '../features/pipeline/pipeline-navigation';
import { reportOpportunitySave } from '../features/pipeline/opportunity-feedback';
import { CrmStore } from '../state/crm-store';
import { injectDraftGuard, textValidator } from './record-form';

export type SalesRecordFormData =
  | { kind: 'lead'; record?: Lead; contactId?: string }
  | { kind: 'opportunity'; record?: Opportunity; contactId?: string; stage?: Stage }
  | { kind: 'conversion'; record: Lead };

@Component({
  imports: [
    ReactiveFormsModule,
    MatButton,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatFormField,
    MatLabel,
    MatError,
    MatInput,
    MatSelect,
    MatOption,
  ],
  templateUrl: './sales-record-form.html',
  styleUrl: './record-dialog.scss',
})
export class SalesRecordForm {
  protected readonly store = inject(CrmStore);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly feedback = inject(Feedback);
  private readonly ref = inject<MatDialogRef<SalesRecordForm>>(MatDialogRef);
  private readonly router = inject(Router);
  private readonly dates = inject(LocalDateProvider);
  private readonly input = inject<SalesRecordFormData>(MAT_DIALOG_DATA);
  protected readonly kind = this.input.kind;
  private readonly record = this.input.record;
  private readonly opportunity = this.input.kind === 'opportunity' ? this.input.record : undefined;
  private readonly initialStage =
    this.input.kind === 'opportunity'
      ? (this.input.record?.stage ?? this.input.stage ?? 'New')
      : 'New';
  protected readonly title =
    this.kind === 'conversion'
      ? 'Convert to opportunity'
      : this.kind === 'lead'
        ? this.record
          ? 'Edit lead'
          : 'New lead'
        : this.record
          ? 'Edit opportunity'
          : 'New opportunity';
  protected readonly stages = STAGES;
  protected readonly statuses =
    this.input.kind === 'lead' && this.input.record?.status === 'Archived'
      ? (['Archived'] as const)
      : (['New', 'Contacted', 'Qualified'] as const);
  protected readonly sources = SOURCES;
  protected readonly priorities = PRIORITIES;
  protected readonly form = this.fb.group({
    title: this.fb.control(this.record?.title ?? '', textValidator('Title', 'name', true)),
    contactId: this.fb.control(
      this.record?.contactId ?? ('contactId' in this.input ? (this.input.contactId ?? '') : ''),
      Validators.required,
    ),
    ownerId: this.fb.control(this.record?.ownerId ?? ''),
    amount: this.fb.control(amountDecimal(this.record?.valueMinor ?? 0), ({ value }) =>
      parseAmountMinor(value) === null
        ? { message: 'Enter an amount from 0.00 to 999,999,999.99 with at most two decimals.' }
        : null,
    ),
    expectedCloseDate: this.fb.control(
      this.opportunity?.expectedCloseDate ?? addCalendarDays(this.dates.today(), 30),
      ({ value }) => (isLocalDate(value) ? null : { message: 'Enter an expected close date.' }),
    ),
    probability: this.fb.control<number | null>(
      this.opportunity?.probability ?? STAGE_PROBABILITIES[this.initialStage],
      ({ value }) =>
        isProbability(value) ? null : { message: 'Enter a whole number from 0 to 100.' },
    ),
    stage: this.fb.control<Stage>(this.initialStage),
    status: this.fb.control<LeadStatus>(
      this.input.kind === 'lead' ? (this.input.record?.status ?? 'New') : 'New',
    ),
    source: this.fb.control(this.record?.source ?? 'Manual'),
    priority: this.fb.control(this.record?.priority ?? 'Medium'),
    notes: this.fb.control(this.record?.notes ?? '', textValidator('Notes', 'message')),
    lossReason: this.fb.control(
      this.opportunity?.lossReason ?? '',
      textValidator('Reason for loss', 'message', true),
    ),
  });
  protected readonly cancel = injectDraftGuard(this.form);
  private editableProbability = this.form.controls.probability.value;

  constructor() {
    this.updateStage(this.initialStage);
    this.form.controls.probability.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      this.editableProbability = value;
    });
    this.form.controls.stage.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((stage) => this.updateStage(stage));
  }

  private updateStage(stage: Stage) {
    const { probability, lossReason } = this.form.controls;
    const closing = !isOpenOpportunity({ stage });
    const mustDefault =
      closing ||
      (this.opportunity &&
        stage !== this.opportunity.stage &&
        (!isOpenOpportunity(this.opportunity) || this.store.data()?.preferences.autoProbability));
    if (mustDefault) {
      probability.setValue(STAGE_PROBABILITIES[stage], { emitEvent: false });
      probability.disable({ emitEvent: false });
    } else {
      if (!this.opportunity && this.store.data()?.preferences.autoProbability) {
        probability.setValue(STAGE_PROBABILITIES[stage], { emitEvent: false });
      } else if (probability.disabled) {
        probability.setValue(this.editableProbability, { emitEvent: false });
      }
      probability.enable({ emitEvent: false });
    }
    if (stage === 'Lost') lossReason.enable();
    else lossReason.disable();
  }

  protected save() {
    if (this.ref.getState() !== MatDialogState.OPEN) return;
    const {
      title,
      contactId,
      ownerId,
      amount,
      status,
      source,
      priority,
      notes,
      stage,
      probability,
      expectedCloseDate,
      lossReason,
    } = this.form.getRawValue();
    const valueMinor = parseAmountMinor(amount);
    if (this.form.invalid || valueMinor === null || probability === null) {
      this.form.markAllAsTouched();
      return;
    }
    const id =
      this.kind === 'conversion' ? crypto.randomUUID() : (this.record?.id ?? crypto.randomUUID());
    const fields = { title, ownerId: ownerId || null, valueMinor };
    const record = { ...fields, id, contactId, source, priority, notes };
    const result =
      this.input.kind === 'conversion'
        ? this.store.convertLead(this.input.record.id, id, { ...fields, expectedCloseDate })
        : this.kind === 'lead'
          ? this.store.saveLead({ ...record, status })
          : this.store.saveOpportunity({
              ...record,
              stage,
              probability,
              expectedCloseDate,
              lossReason,
            });
    if (result !== 'saved') {
      this.feedback.error(
        this.kind === 'conversion'
          ? 'This lead can no longer be converted.'
          : 'Unable to save this record.',
      );
      return;
    }

    this.ref.close();
    if (this.kind === 'conversion') {
      this.feedback.success('Lead converted to opportunity.');
      const info: PipelineEntry = { kind: 'conversion', opportunityId: id };
      void this.router.navigate(['/pipeline'], { info });
    } else if (this.kind === 'opportunity') {
      reportOpportunitySave(
        this.store,
        this.feedback,
        id,
        this.opportunity?.stage,
        this.opportunity ? 'Opportunity updated.' : 'Opportunity created.',
      );
    } else {
      this.feedback.success(this.record ? 'Lead updated.' : 'Lead created.');
    }
  }
}
