import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogTitle,
} from '@angular/material/dialog';

export interface ConfirmationOptions {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
}

export interface ConfirmationDialogData extends ConfirmationOptions {
  readonly descriptionId: string;
}

@Component({
  selector: 'app-confirmation-dialog',
  imports: [MatButton, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content [id]="data.descriptionId">{{ data.message }}</mat-dialog-content>
    <mat-dialog-actions>
      <button matButton type="button" class="crm-confirmation-cancel" [mat-dialog-close]="false">
        Cancel
      </button>
      <button matButton="filled" type="button" class="crm-button-danger" [mat-dialog-close]="true">
        {{ data.confirmLabel }}
      </button>
    </mat-dialog-actions>
  `,
})
export class ConfirmationDialog {
  protected readonly data = inject<ConfirmationDialogData>(MAT_DIALOG_DATA);
}
