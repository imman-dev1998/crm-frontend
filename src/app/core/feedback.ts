import { Service, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

@Service()
export class Feedback {
  private readonly snackBar = inject(MatSnackBar);

  success(message: string): void {
    this.snackBar.open(message, '', {
      panelClass: 'crm-feedback-success',
      politeness: 'polite',
      duration: 5000,
    });
  }

  error(message: string): void {
    this.snackBar.open(message, 'Dismiss', {
      panelClass: 'crm-feedback-error',
      politeness: 'assertive',
      duration: 0,
    });
  }
}
