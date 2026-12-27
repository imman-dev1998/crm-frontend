import { OverlayContainer } from '@angular/cdk/overlay';
import { Service, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { reserveWorkspaceErrorSpace, WORKSPACE_ERROR_CLASS } from '../layout/workspace-focus';

@Service()
export class Feedback {
  private readonly snackBar = inject(MatSnackBar);
  private readonly overlays = inject(OverlayContainer);

  success(message: string): void {
    this.snackBar.open(message, '', {
      panelClass: 'crm-feedback-success',
      politeness: 'polite',
      duration: 5000,
    });
  }

  warning(message: string): void {
    this.snackBar.open(message, 'Dismiss', { politeness: 'polite' });
  }

  error(
    message: string,
    options?: { avoidWorkspaceOverlap: true; restoreFocusTo: HTMLElement },
  ): void {
    const ref = this.snackBar.open(message, 'Dismiss', {
      panelClass: options ? ['crm-feedback-error', WORKSPACE_ERROR_CLASS] : 'crm-feedback-error',
      politeness: 'assertive',
      duration: 0,
    });
    if (!options) return;

    const { restoreFocusTo } = options;
    const document = restoreFocusTo.ownerDocument;
    const snackbarSelector = '.' + WORKSPACE_ERROR_CLASS;
    let releaseWorkspaceSpace: (() => void) | undefined;
    let restoreFocus = false;

    ref.afterOpened().subscribe(() => {
      const snackbar = this.overlays
        .getContainerElement()
        .querySelector<HTMLElement>(snackbarSelector);
      if (snackbar) releaseWorkspaceSpace = reserveWorkspaceErrorSpace(snackbar);
    });
    ref.onAction().subscribe(() => {
      restoreFocus = !!document.activeElement?.closest(snackbarSelector);
    });
    ref.afterDismissed().subscribe(() => {
      releaseWorkspaceSpace?.();
      // The removed action leaves focus on the body unless the user has moved elsewhere.
      if (restoreFocus && document.activeElement === document.body && restoreFocusTo.isConnected) {
        restoreFocusTo.focus();
      }
    });
  }
}
