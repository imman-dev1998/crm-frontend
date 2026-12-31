import { afterNextRender, DestroyRef, inject, Injector } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import type { Communication } from '../../domain/crm';
import { openScopedDialog, recordDialog } from '../../shared/record-form';
import { CrmStore } from '../../state/crm-store';
import type { CommunicationDefaults } from './communication-form-dialog';

export function injectCommunicationActions() {
  const scope = inject(DestroyRef);
  const injector = inject(Injector);
  const dialog = inject(MatDialog);
  const store = inject(CrmStore);

  return {
    async log(opportunityId: string | null = null, defaults?: CommunicationDefaults) {
      const persona = store.session.id();
      const { CommunicationFormDialog } = await import('./communication-form-dialog');
      if (
        scope.destroyed ||
        persona !== store.session.id() ||
        store.session.administrator() ||
        (opportunityId && !store.data()?.opportunities.some(({ id }) => id === opportunityId))
      )
        return;
      openScopedDialog(
        scope,
        dialog.open(CommunicationFormDialog, {
          ...recordDialog,
          data: defaults ? { ...defaults, opportunityId } : opportunityId,
          autoFocus: 'input',
        }),
      );
    },
    async open(message: Communication, row: HTMLElement, fallback: { focus(): void }) {
      const { CommunicationDetailDialog } = await import('./communication-detail-dialog');
      if (scope.destroyed || !store.data()?.communications.some(({ id }) => id === message.id))
        return;
      const ref = openScopedDialog(
        scope,
        dialog.open(CommunicationDetailDialog, {
          ...recordDialog,
          data: message.id,
        }),
      );
      if (message.status === 'Unread') store.markInquiryRead(message.id);
      ref
        .afterClosed()
        .pipe(takeUntilDestroyed(scope))
        .subscribe(() => {
          // With reduced motion the dialog can close before Angular removes the opener row.
          afterNextRender(
            {
              write: () => {
                if (!row.isConnected) fallback.focus();
              },
            },
            { injector },
          );
        });
    },
  };
}
