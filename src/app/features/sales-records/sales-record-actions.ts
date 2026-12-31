import { computed, inject, Service } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { Feedback } from '../../core/feedback';
import { recordDialog } from '../../shared/record-form';
import {
  SalesRecordForm,
  type SalesRecordDraft,
  type SalesRecordFormData,
  type SalesRecordFormInput,
} from '../../shared/sales-record-form';
import { CrmStore } from '../../state/crm-store';
import { reportOpportunitySave } from '../pipeline/opportunity-feedback';
import type { PipelineEntry } from '../pipeline/pipeline-navigation';

@Service()
export class SalesRecordActions {
  private readonly store = inject(CrmStore);
  private readonly dialog = inject(MatDialog);
  private readonly feedback = inject(Feedback);
  private readonly router = inject(Router);
  private readonly contacts = computed(() => this.store.data()?.contacts ?? []);
  private readonly salespeople = computed(() => this.store.data()?.salespeople ?? []);
  private readonly autoProbability = computed(() => this.store.data()?.preferences.autoProbability);

  open(record: SalesRecordFormData) {
    const data: SalesRecordFormInput = {
      record,
      requiredOwner: this.store.session.requiresScopedAssignee(),
      defaultOwner:
        this.store.session.id() === 'representative' ? this.salespeople()[0]?.id : undefined,
      contacts: this.contacts,
      salespeople: this.salespeople,
      currency: this.store.currency,
      autoProbability: this.autoProbability,
      save: (draft, close) => this.save(record, draft, close),
    };
    return this.dialog.open(SalesRecordForm, { ...recordDialog, autoFocus: 'input', data });
  }

  private save(input: SalesRecordFormData, draft: SalesRecordDraft, close: () => void) {
    const { expectedCloseDate, status, stage, probability, lossReason, ...fields } = draft;
    const { title, ownerId, valueMinor } = fields;
    const id =
      input.kind === 'conversion' ? crypto.randomUUID() : (input.record?.id ?? crypto.randomUUID());
    const result =
      input.kind === 'conversion'
        ? this.store.convertLead(input.record.id, id, {
            title,
            ownerId,
            valueMinor,
            expectedCloseDate,
          })
        : input.kind === 'lead'
          ? this.store.saveLead({ ...fields, id, status })
          : this.store.saveOpportunity({
              ...fields,
              id,
              expectedCloseDate,
              stage,
              probability,
              lossReason,
            });
    if (result !== 'saved') {
      this.feedback.error(
        input.kind === 'conversion'
          ? 'This lead can no longer be converted.'
          : 'Unable to save this record.',
      );
      return;
    }

    close();
    if (input.kind === 'conversion') {
      this.feedback.success('Lead converted to opportunity.');
      const info: PipelineEntry = { kind: 'conversion', opportunityId: id };
      void this.router.navigate(['/pipeline'], { info });
    } else if (input.kind === 'opportunity') {
      reportOpportunitySave(
        this.store,
        this.feedback,
        id,
        input.record?.stage,
        input.record ? 'Opportunity updated.' : 'Opportunity created.',
      );
    } else {
      this.feedback.success(input.record ? 'Lead updated.' : 'Lead created.');
    }
  }
}
