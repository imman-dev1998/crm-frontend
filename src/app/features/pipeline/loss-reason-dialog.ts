import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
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
import type { Opportunity } from '../../domain/crm';
import { injectDraftGuard, textValidator } from '../../shared/record-form';
import { reportOpportunitySave } from './opportunity-feedback';
import { CrmStore } from '../../state/crm-store';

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
  ],
  styleUrl: '../../shared/record-dialog.scss',
  template: `
    <h2 mat-dialog-title>
      Mark opportunity lost<small>{{ opportunity.title }}</small>
    </h2>
    <button class="close" type="button" aria-label="Close" (click)="cancel()">×</button>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content>
        <div class="grid">
          <mat-form-field class="wide" appearance="outline">
            <mat-label>Reason for loss</mat-label>
            <textarea matInput required rows="3" formControlName="reason"></textarea>
            <mat-error>{{ reason.getError('message') }}</mat-error>
          </mat-form-field>
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton type="button" (click)="cancel()">Cancel</button>
        <button matButton="filled" type="submit">Mark lost</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class LossReasonDialog {
  private readonly store = inject(CrmStore);
  private readonly feedback = inject(Feedback);
  private readonly ref = inject(MatDialogRef);
  protected readonly opportunity = inject<Opportunity>(MAT_DIALOG_DATA);
  protected readonly reason = new FormControl('', {
    nonNullable: true,
    validators: textValidator('Reason for loss', 'message', true),
  });
  protected readonly form = new FormGroup({ reason: this.reason });
  protected readonly cancel = injectDraftGuard(this.form);

  protected save() {
    if (this.ref.getState() !== MatDialogState.OPEN) return;
    if (this.reason.invalid) {
      this.reason.markAsTouched();
      return;
    }
    if (this.store.moveOpportunity(this.opportunity.id, 'Lost', this.reason.value) !== 'saved') {
      this.feedback.error('Unable to move this opportunity.');
      return;
    }
    this.ref.close();
    reportOpportunitySave(
      this.store,
      this.feedback,
      this.opportunity.id,
      this.opportunity.stage,
      'Opportunity marked Lost.',
    );
  }
}
