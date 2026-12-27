import { Service, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { type Observable, map } from 'rxjs';
import {
  ConfirmationDialog,
  type ConfirmationDialogData,
  type ConfirmationOptions,
} from '../shared/confirmation-dialog';

@Service()
export class Confirmation {
  private readonly dialog = inject(MatDialog);
  private nextDescriptionId = 0;

  /** Only an explicit confirmation emits true; every dismissal emits false. */
  confirm(options: ConfirmationOptions): Observable<boolean> {
    const descriptionId = `crm-confirmation-description-${this.nextDescriptionId++}`;

    return this.dialog
      .open<ConfirmationDialog, ConfirmationDialogData, boolean>(ConfirmationDialog, {
        data: { ...options, descriptionId },
        panelClass: 'crm-confirmation-dialog',
        role: 'alertdialog',
        ariaModal: true,
        ariaDescribedBy: descriptionId,
        autoFocus: '.crm-confirmation-cancel',
        restoreFocus: true,
      })
      .afterClosed()
      .pipe(map((confirmed) => confirmed === true));
  }
}
