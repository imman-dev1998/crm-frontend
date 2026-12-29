import { DatePipe, DOCUMENT } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { Confirmation } from '../../core/confirmation';
import { Feedback } from '../../core/feedback';
import { CrmStore } from '../../state/crm-store';

@Component({
  imports: [DatePipe, MatButton],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
})
export class SettingsPage {
  protected readonly store = inject(CrmStore);
  private readonly confirmation = inject(Confirmation);
  private readonly feedback = inject(Feedback);
  private readonly document = inject(DOCUMENT);
  private readonly scope = inject(DestroyRef);

  protected setAutoProbability(enabled: boolean): void {
    this.store.setAutoProbability(enabled);
  }

  protected exportBackup(): void {
    const backup = this.store.exportBackup();
    if (backup === null) return;

    const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
    const link = this.document.createElement('a');
    link.href = url;
    link.download = 'relay-crm-backup.json';
    this.document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  protected requestReset(): void {
    this.confirmation
      .confirm({
        title: 'Reset sample data?',
        message:
          'This replaces local records, preferences, audit history and assistant history with the fictional starting data. This cannot be undone.',
        confirmLabel: 'Reset data',
      })
      .pipe(takeUntilDestroyed(this.scope))
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.store.reset(true);
        // Confirmation permits the reset; the resulting status determines what actually persisted.
        switch (this.store.status()) {
          case 'stored':
            this.feedback.success('Sample data reset.');
            break;
          case 'session-only':
            this.feedback.warning('Sample data reset for this session only.');
            break;
          case 'invalid-data':
            this.feedback.error(
              'Unable to reset stored CRM data. The existing data was not changed.',
            );
            break;
        }
      });
  }
}
