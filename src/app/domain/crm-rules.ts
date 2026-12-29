import type { Activity, Contact, CrmData, Lead, LocalDate, Opportunity, Stage } from './crm';

export const STAGE_PROBABILITIES: Readonly<Record<Stage, number>> = {
  New: 15,
  Qualified: 45,
  Proposal: 75,
  Won: 100,
  Lost: 0,
};

export function isOpenOpportunity({ stage }: Pick<Opportunity, 'stage'>): boolean {
  return stage !== 'Won' && stage !== 'Lost';
}

export function isActiveLead({ status }: Lead): boolean {
  return status !== 'Converted' && status !== 'Archived';
}

export function leadScore(lead: Lead, contact: Contact): number {
  const priority = { Low: 0, Medium: 8, High: 15 }[lead.priority];
  const status = { New: 0, Contacted: 10, Qualified: 20, Converted: 20, Archived: 0 }[lead.status];
  return Math.min(
    99,
    20 +
      (contact.email ? 15 : 0) +
      (contact.phone ? 10 : 0) +
      (lead.valueMinor > 0 ? 15 : 0) +
      priority +
      status,
  );
}

/** Round each open row half up in minor units before summing; closed rows have no weight. */
export function weightedAmountMinor(opportunity: Opportunity): bigint | null {
  if (!isOpenOpportunity(opportunity)) return null;
  const product = BigInt(opportunity.valueMinor) * BigInt(opportunity.probability);
  return (product + 50n) / 100n;
}

export function sumAmounts(records: readonly { readonly valueMinor: number }[]): bigint {
  return records.reduce((total, { valueMinor }) => total + BigInt(valueMinor), 0n);
}

export function opportunityMetrics(opportunities: readonly Opportunity[]) {
  const open = opportunities.filter(isOpenOpportunity);
  const won = opportunities.filter(({ stage }) => stage === 'Won');
  const closedCount = opportunities.length - open.length;
  return {
    openCount: open.length,
    openValueMinor: sumAmounts(open),
    forecastMinor: open.reduce((total, record) => total + (weightedAmountMinor(record) ?? 0n), 0n),
    wonValueMinor: sumAmounts(won),
    winRate: closedCount ? Math.round((won.length * 100) / closedCount) : null,
  };
}

export function activityCategory(activity: Activity, today: LocalDate) {
  if (activity.status === 'Done') return 'Done';
  if (activity.dueDate < today) return 'Overdue';
  return activity.dueDate === today ? 'Due today' : 'Upcoming';
}

export function dueActivities(activities: readonly Activity[], today: LocalDate): Activity[] {
  return activities
    .filter(({ status, dueDate }) => status === 'Pending' && dueDate <= today)
    .sort((first, second) => first.dueDate.localeCompare(second.dueDate));
}

/** Narrow the global due list to linked activities in the current Pipeline selection. */
export function pipelineDueCount(
  due: readonly Activity[],
  opportunities: readonly Opportunity[],
): number {
  const matchingIds = new Set(opportunities.map(({ id }) => id));
  return due.filter(({ opportunityId }) => opportunityId !== null && matchingIds.has(opportunityId))
    .length;
}

/** Check retained history too: archived records and communications still reference the contact. */
export function contactHasLinks(data: CrmData, id: string): boolean {
  return (
    data.leads.some(({ contactId }) => contactId === id) ||
    data.opportunities.some(({ contactId }) => contactId === id) ||
    data.communications.some(({ contactId }) => contactId === id)
  );
}

/** A converted lead's opportunity link is retained even when its opportunity closes. */
export function opportunityHasLinks(data: CrmData, id: string): boolean {
  return (
    data.activities.some(({ opportunityId }) => opportunityId === id) ||
    data.communications.some(({ opportunityId }) => opportunityId === id) ||
    data.leads.some(({ convertedOpportunityId }) => convertedOpportunityId === id)
  );
}
