import { DestroyRef, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Feedback } from '../../core/feedback';
import type { Activity } from '../../domain/crm';
import { openScopedDialog, recordDialog } from '../../shared/record-form';
import { CrmStore } from '../../state/crm-store';
import type { ActivityFormData } from './activity-form-dialog';

export function injectActivityActions() {
  const scope = inject(DestroyRef);
  const dialog = inject(MatDialog);
  const store = inject(CrmStore);
  const feedback = inject(Feedback);

  return {
    async edit(data: ActivityFormData) {
      const persona = store.session.id();
      const { ActivityFormDialog } = await import('./activity-form-dialog');
      if (scope.destroyed || persona !== store.session.id() || store.session.administrator())
        return;
      const visible = store.data();
      if (data.record && !visible?.activities.some(({ id }) => id === data.record?.id)) return;
      if (data.opportunityId && !visible?.opportunities.some(({ id }) => id === data.opportunityId))
        return;
      return openScopedDialog(
        scope,
        dialog.open(ActivityFormDialog, {
          ...recordDialog,
          autoFocus: 'input',
          data,
        }),
      );
    },
    toggle(activity: Activity) {
      const completing = activity.status === 'Pending';
      const result = store.setActivityStatus(activity.id, completing ? 'Done' : 'Pending');
      if (result === 'saved') {
        feedback.success(completing ? 'Activity completed.' : 'Activity reopened.');
      } else if (result !== 'unchanged') {
        feedback.error('Unable to update activity.');
      }
    },
  };
}
