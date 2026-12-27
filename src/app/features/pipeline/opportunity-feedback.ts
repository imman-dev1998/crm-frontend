import type { Feedback } from '../../core/feedback';
import type { Stage } from '../../domain/crm';
import { isOpenOpportunity } from '../../domain/crm-rules';
import type { CrmStore } from '../../state/crm-store';

export function reportOpportunitySave(
  store: CrmStore,
  feedback: Feedback,
  id: string,
  previous: Stage | undefined,
  message: string,
) {
  const data = store.data();
  const opportunity = data?.opportunities.find((record) => record.id === id);
  const hasPendingWork =
    opportunity &&
    opportunity.stage !== previous &&
    !isOpenOpportunity(opportunity) &&
    data?.activities.some(
      (activity) => activity.opportunityId === id && activity.status === 'Pending',
    );
  if (hasPendingWork) feedback.warning(message + ' Linked activities remain pending.');
  else feedback.success(message);
}
