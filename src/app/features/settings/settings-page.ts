import { DatePipe, DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { Confirmation } from '../../core/confirmation';
import { Feedback } from '../../core/feedback';
import { DEFAULT_PREFERENCES } from '../../domain/crm';
import { RETURN_FROM_ROLE_GRANTS, ROLE_GRANTS_PATH } from '../../layout/workspace-navigation';
import { CrmStore } from '../../state/crm-store';

@Component({
  imports: [DatePipe, MatButton, ReactiveFormsModule, RouterLink],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
})
export class SettingsPage {
  protected readonly store = inject(CrmStore);
  private readonly confirmation = inject(Confirmation);
  private readonly feedback = inject(Feedback);
  private readonly document = inject(DOCUMENT);
  private readonly scope = inject(DestroyRef);
  private readonly grantsLink = viewChild<unknown, ElementRef<HTMLAnchorElement>>('grantsLink', {
    read: ElementRef,
  });
  protected readonly grantsPath = ROLE_GRANTS_PATH;
  protected readonly preferences = inject(NonNullableFormBuilder).group(DEFAULT_PREFERENCES);

  constructor() {
    effect(() => {
      const saved = this.store.preferences();
      const editable = this.store.session.canManageSettings();
      this.preferences.reset(saved ?? DEFAULT_PREFERENCES);
      if (editable && saved) this.preferences.enable();
      else this.preferences.disable();
    });
    if (inject(Router).currentNavigation()?.extras.info === RETURN_FROM_ROLE_GRANTS) {
      afterNextRender(() => this.grantsLink()?.nativeElement.focus());
    }
  }

  protected savePreferences(): void {
    const result = this.store.savePreferences(this.preferences.getRawValue());
    if (result !== 'saved') return;
    if (this.store.status() === 'stored') this.feedback.success('Preferences saved.');
    else this.feedback.warning('Preferences updated for this session only.');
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
          'This replaces local records, preferences, demo grants, audit history and assistant history with the fictional starting data. This cannot be undone.',
        confirmLabel: 'Reset data',
      })
      .pipe(takeUntilDestroyed(this.scope))
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.store.reset(true);
        this.preferences.reset(this.store.preferences() ?? DEFAULT_PREFERENCES);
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
