import { Service, inject } from '@angular/core';
import { MatDialog, type MatDialogConfig } from '@angular/material/dialog';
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
  confirm(
    options: ConfirmationOptions,
    navigation?: Pick<MatDialogConfig, 'closeOnNavigation'>,
  ): Observable<boolean> {
    const descriptionId = `crm-confirmation-description-${this.nextDescriptionId++}`;

    return this.dialog
      .open<ConfirmationDialog, ConfirmationDialogData, boolean>(ConfirmationDialog, {
        ...navigation,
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
