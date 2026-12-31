import { DestroyRef, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Feedback } from '../../core/feedback';
import type { Opportunity, Stage } from '../../domain/crm';
import { recordDialog, openScopedDialog } from '../../shared/record-form';
import { CrmStore } from '../../state/crm-store';
import { reportOpportunitySave } from './opportunity-feedback';

export function injectOpportunityMove() {
  const store = inject(CrmStore);
  const feedback = inject(Feedback);
  const dialog = inject(MatDialog);
  const scope = inject(DestroyRef);
  return async (opportunity: Opportunity, target: Stage) => {
    if (target === opportunity.stage) return;
    if (target === 'Lost') {
      const persona = store.session.id();
      const { LossReasonDialog } = await import('./loss-reason-dialog');
      if (
        scope.destroyed ||
        persona !== store.session.id() ||
        !store.session.canEditSales() ||
        !store.data()?.opportunities.some(({ id }) => id === opportunity.id)
      )
        return;
      openScopedDialog(
        scope,
        dialog.open(LossReasonDialog, {
          ...recordDialog,
          autoFocus: 'textarea',
          data: opportunity,
        }),
      );
    } else if (store.moveOpportunity(opportunity.id, target) === 'saved') {
      reportOpportunitySave(
        store,
        feedback,
        opportunity.id,
        opportunity.stage,
        `Opportunity moved to ${target}.`,
      );
    } else {
      feedback.error('Unable to move this opportunity.');
    }
  };
}
