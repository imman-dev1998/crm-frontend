import type { Activity, AssistantMessage, CrmData, Opportunity } from '../../domain/crm';
import {
  activityCategory,
  isActiveLead,
  isOpenOpportunity,
  leadScore,
} from '../../domain/crm-rules';
import { formatAmount } from '../../domain/money';

export const ASSISTANT_ACTIONS = {
  attention: 'Follow-up priorities',
  forecast: 'Pipeline forecast',
  guided: 'Guided tasks',
  leads: 'Top leads',
  newLead: 'Create a lead',
  newContact: 'Create contact',
  schedule: 'Schedule activity',
  draft: 'Draft follow-up',
  handoff: 'Human handoff',
  pipeline: 'Open Pipeline',
  activities: 'View activities',
  inbox: 'Open Inbox',
} as const;

export type AssistantAction = keyof typeof ASSISTANT_ACTIONS;
export type OpportunityIntent = 'details' | 'draft';
type AssistantRequest =
  | { action: AssistantAction }
  | { opportunity: OpportunityIntent; matches: readonly Opportunity[]; specific: boolean };

export function isAssistantAction(value: string): value is AssistantAction {
  return Object.hasOwn(ASSISTANT_ACTIONS, value);
}

export function reply(text: string, ...actions: AssistantAction[]): AssistantMessage {
  return { role: 'bot', text, actions };
}

export function matchRequest(text: string, data: CrmData): AssistantRequest | null {
  const query = normalize(text);
  const contains = (name: string) => name !== '' && ` ${query} `.includes(` ${name} `);
  const companies = new Set<string>();
  const contactIds = new Set<string>();
  for (const contact of data.contacts) {
    const company = normalize(contact.company);
    if (contains(company)) {
      companies.add(company);
      contactIds.add(contact.id);
    }
  }
  const titleMatches = data.opportunities.filter(({ title }) => contains(normalize(title)));

  if (
    requestsHandoff(query, [...companies, ...titleMatches.map(({ title }) => normalize(title))])
  ) {
    return { action: 'handoff' } as const;
  }
  if (/\b(create|add|new|capture)\b/.test(query)) {
    if (/\b(contact|customer)\b/.test(query)) return { action: 'newContact' } as const;
    if (/\blead\b/.test(query)) return { action: 'newLead' } as const;
  }
  if (/\b(schedule|book|create activity|new activity)\b/.test(query)) {
    return { action: 'schedule' } as const;
  }

  const draft = /\b(draft|compose)\b|\bwrite\b.*\bemail\b/.test(query);
  // A title identical to a company name is not enough to pick one of its deals.
  const explicitTitles = titleMatches.filter(({ title }) => !companies.has(normalize(title)));
  const matches = explicitTitles.length
    ? explicitTitles
    : data.opportunities.filter(
        (record) => contactIds.has(record.contactId) || titleMatches.includes(record),
      );
  if (draft || matches.length) {
    return {
      opportunity: draft ? 'draft' : 'details',
      matches,
      specific: matches.length > 0 || /\b(for|about)\s+\S|\bemail to (?!follow up)\S/.test(query),
    } as const;
  }
  if (/\b(overdue|follow ?up|attention|due|priorit\w*)\b/.test(query)) {
    return { action: 'attention' } as const;
  }
  if (/\b(forecast|revenue|pipeline|sales|performance|summary)\b/.test(query)) {
    return { action: 'forecast' } as const;
  }
  if (/\b(leads?|score|qualif\w*)\b/.test(query)) return { action: 'leads' } as const;
  return null;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function requestsHandoff(query: string, recordNames: string[]): boolean {
  const keyword = /\b(human|person|agent|handoff|hand off|escalate)\b/;
  if (!keyword.test(query)) return false;

  const namesWithKeywords = [...new Set(recordNames.filter((name) => keyword.test(name)))];
  if (!namesWithKeywords.length) return true;
  namesWithKeywords.sort((first, second) => second.length - first.length);
  // Names are normalized to letters, numbers and spaces before becoming pattern alternatives.
  const names = new RegExp(`(?<= )(?:${namesWithKeywords.join('|')})(?= )`, 'g');
  const paddedQuery = ` ${query} `;

  const explicitRequest = paddedQuery
    .replace(names, (name, offset: number) => {
      if (/^(human|person|agent)$/.test(name)) return name;
      // “Can I” outside a title makes “Speak to an Agent …” a request, not a lookup.
      const prefix = paddedQuery.slice(0, offset).trim();
      if (/^((can|could|may) i|i would like to)$/.test(prefix) && /^(speak|talk) /.test(name)) {
        return name;
      }
      return '#';
    })
    .trimStart();
  return (
    /^(can|could|would) (a|an) (human|person|agent) help\b/.test(explicitRequest) ||
    /\b(speak|talk) (to|with) (a|an) (human|person|agent)\b/.test(explicitRequest) ||
    keyword.test(paddedQuery.replace(names, '#'))
  );
}

export function genericFollowUp(
  opportunities: readonly Opportunity[],
  due: readonly Activity[],
): Opportunity | undefined {
  const open = opportunities.filter(isOpenOpportunity);
  const byId = new Map(open.map((record) => [record.id, record]));
  for (const { opportunityId } of due) {
    const record = opportunityId === null ? undefined : byId.get(opportunityId);
    if (record) return record;
  }
  return open.sort((first, second) => second.valueMinor - first.valueMinor)[0];
}

export function dueReply(data: CrmData, due: readonly Activity[], today: string): AssistantMessage {
  if (!due.length) {
    return reply('No overdue or due-today activities.', 'activities', 'draft', 'schedule');
  }
  const rows = due.slice(0, 8).map((activity) => {
    const opportunity = data.opportunities.find(({ id }) => id === activity.opportunityId);
    const owner = data.salespeople.find(({ id }) => id === activity.ownerId)?.name ?? 'Unassigned';
    return `• ${opportunity ? opportunity.title + ' — ' : ''}${activity.title} (${activityCategory(activity, today)}, ${owner})`;
  });
  return reply(
    [
      `${due.length} pending ${due.length === 1 ? 'activity needs' : 'activities need'} attention.`,
      '',
      ...rows,
    ].join('\n'),
    'activities',
    'draft',
    'schedule',
  );
}

export function leadsReply(data: CrmData): AssistantMessage {
  const contacts = new Map(data.contacts.map((record) => [record.id, record]));
  const rows = data.leads.filter(isActiveLead).flatMap((lead) => {
    const contact = contacts.get(lead.contactId);
    return contact ? [{ lead, score: leadScore(lead, contact) }] : [];
  });
  const ranked = rows.sort((first, second) => second.score - first.score).slice(0, 5);
  if (!ranked.length) return reply('No active leads.', 'newLead', 'guided');
  return reply(
    [
      'Top active leads (rule-based score):',
      ...ranked.map(
        ({ lead, score }) =>
          `• ${lead.title} — ${score}/100, ${lead.status}, ${formatAmount(lead.valueMinor, data.currency)}`,
      ),
      '',
      'Scores use contact completeness, value, priority and lead status.',
    ].join('\n'),
    'newLead',
    'guided',
  );
}

export function opportunityReply(data: CrmData, record: Opportunity): AssistantMessage {
  const owner = data.salespeople.find(({ id }) => id === record.ownerId)?.name ?? 'Unassigned';
  const pending = data.activities
    .filter(({ opportunityId, status }) => opportunityId === record.id && status === 'Pending')
    .map(({ title }) => title);
  return reply(
    [
      record.title,
      `Stage: ${record.stage}`,
      `Value: ${formatAmount(record.valueMinor, data.currency)}`,
      `Probability: ${record.probability}%`,
      `Owner: ${owner}`,
      `Expected close: ${record.expectedCloseDate}`,
      `Next activities: ${pending.join(', ') || 'None'}`,
    ].join('\n'),
    'pipeline',
  );
}
