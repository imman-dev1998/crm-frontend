import { Component, inject, type Signal } from '@angular/core';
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
import { LocalDateProvider } from '../core/local-date-provider';
import {
  PRIORITIES,
  SOURCES,
  STAGES,
  type Contact,
  type Currency,
  type Lead,
  type LeadStatus,
  type Opportunity,
  type Salesperson,
  type Stage,
} from '../domain/crm';
import { isOpenOpportunity, STAGE_PROBABILITIES } from '../domain/crm-rules';
import { addCalendarDays, isLocalDate } from '../domain/local-date';
import { amountDecimal, parseAmountMinor } from '../domain/money';
import type { OpportunityDraft } from '../domain/sales-record-rules';
import { isProbability } from '../domain/validation';
import { injectDraftGuard, textValidator } from './record-form';

export type SalesRecordFormData =
  | { kind: 'lead'; record?: Lead; contactId?: string }
  | { kind: 'opportunity'; record?: Opportunity; contactId?: string; stage?: Stage }
  | { kind: 'conversion'; record: Lead };

export type SalesRecordDraft = Omit<OpportunityDraft, 'id'> & { status: LeadStatus };

export interface SalesRecordFormInput {
  readonly requiredOwner?: boolean;
  readonly defaultOwner?: string;
  record: SalesRecordFormData;
  contacts: Signal<readonly Contact[]>;
  salespeople: Signal<readonly Salesperson[]>;
  currency: Signal<Currency | null>;
  autoProbability: Signal<boolean | undefined>;
  save: (draft: SalesRecordDraft, close: () => void) => void;
}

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
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly ref = inject<MatDialogRef<SalesRecordForm>>(MatDialogRef);
  private readonly dates = inject(LocalDateProvider);
  protected readonly options = inject<SalesRecordFormInput>(MAT_DIALOG_DATA);
  private readonly input = this.options.record;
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
    ownerId: this.fb.control(
      this.record?.ownerId ?? this.options.defaultOwner ?? '',
      this.options.requiredOwner ? Validators.required : [],
    ),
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
        (!isOpenOpportunity(this.opportunity) || this.options.autoProbability()));
    if (mustDefault) {
      probability.setValue(STAGE_PROBABILITIES[stage], { emitEvent: false });
      probability.disable({ emitEvent: false });
    } else {
      if (!this.opportunity && this.options.autoProbability()) {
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
    this.options.save(
      {
        title,
        contactId,
        ownerId: ownerId || null,
        valueMinor,
        status,
        source,
        priority,
        notes,
        stage,
        probability,
        expectedCloseDate,
        lossReason,
      },
      () => this.ref.close(),
    );
  }
}
