import { STAGES, type Lead, type LocalDate, type Opportunity } from './crm';
import { isOpenOpportunity, STAGE_PROBABILITIES } from './crm-rules';
import { validOpportunity } from './validation';

type SystemFields = 'createdDate' | 'closedDate' | 'history';
export type OpportunityDraft = Omit<Opportunity, SystemFields>;
export type LeadDraft = Omit<Lead, 'createdDate' | 'convertedOpportunityId'>;
export type ConversionDraft = Pick<
  Opportunity,
  'title' | 'ownerId' | 'valueMinor' | 'expectedCloseDate'
>;

/** Resolve every stage change against the saved record, not the form defaults. */
export function buildOpportunity(
  draft: OpportunityDraft,
  previous: Opportunity | undefined,
  today: LocalDate,
  autoProbability: boolean,
  creation = 'Opportunity created',
): Opportunity | null {
  const { stage } = draft;
  if (!STAGES.includes(stage)) return null;
  const changed = !!previous && stage !== previous.stage;
  const open = isOpenOpportunity(draft);
  // Reopening always restores the destination stage default, even in manual mode.
  const resetProbability = !open || (changed && (autoProbability || !isOpenOpportunity(previous)));
  const lossReason = stage === 'Lost' ? (draft.lossReason?.trim() ?? null) : null;
  const event = previous ? `Stage changed: ${previous.stage} → ${stage}` : `${creation}: ${stage}`;
  const opportunity: Opportunity = {
    id: draft.id,
    contactId: draft.contactId,
    ownerId: draft.ownerId,
    source: draft.source,
    priority: draft.priority,
    valueMinor: draft.valueMinor,
    expectedCloseDate: draft.expectedCloseDate,
    stage,
    title: draft.title.trim(),
    notes: draft.notes.trim(),
    probability: resetProbability ? STAGE_PROBABILITIES[stage] : draft.probability,
    createdDate: previous?.createdDate ?? today,
    closedDate: open ? null : changed ? today : (previous?.closedDate ?? today),
    lossReason,
    history:
      !previous || changed
        ? [
            { date: today, text: lossReason ? `${event} · ${lossReason}` : event },
            ...(previous?.history ?? []),
          ]
        : previous.history,
  };
  return validOpportunity(opportunity) ? opportunity : null;
}
